import {
  formatCode,
  normalizeCode,
  type SharedView,
  type StateMessage,
} from '@palmorrery/protocol';
import { renderSVG } from 'uqr';
import { t, type Message } from '../i18n';
import { ClassroomHost, ClassroomViewer, loadPeerJs, type ViewerStatus } from './Classroom';

const el = <K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: Partial<HTMLElementTagNameMap[K]> = {},
  ...children: Array<Node | string>
): HTMLElementTagNameMap[K] => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
};

const STATUS: Record<ViewerStatus, Message> = {
  connecting: 'Connecting…',
  connected: 'Following the teacher',
  waiting: 'Waiting for the teacher to start…',
  reconnecting: 'Connection lost, reconnecting…',
  ended: 'The class has ended',
};

/** People who gave no name are sent as these words; each screen shows them in its language. */
const who = (name: string) => (name === 'Teacher' || name === 'Student' ? t(name) : name);

/** Host updates per second: plenty for a smooth view once eased, and tiny on the wire. */
const SEND_HZ = 15;
/** Pointer updates per second, sent only when the pointer moves. */
const POINTER_HZ = 10;
/** A pointer that hasn't moved for this long fades away. */
const POINTER_IDLE_MS = 3000;

/** Other people's pointers, drawn over the scene with their names. */
class PointerLayer {
  private readonly root = el('div', { className: 'pointers' });
  private readonly dots = new Map<string, { el: HTMLElement; at: number }>();

  constructor() {
    this.root.setAttribute('aria-hidden', 'true');
    document.body.append(this.root);
  }

  show(id: string, name: string, x: number, y: number, teacher = false): void {
    let dot = this.dots.get(id);
    if (!dot) {
      dot = { el: el('span', { className: teacher ? 'pointer teacher' : 'pointer' }, name), at: 0 };
      this.dots.set(id, dot);
      this.root.append(dot.el);
    }
    dot.at = performance.now();
    dot.el.textContent = name;
    dot.el.style.transform = `translate(${(x * innerWidth).toFixed(0)}px, ${(y * innerHeight).toFixed(0)}px)`;
    dot.el.classList.remove('idle');
  }

  remove(id: string): void {
    this.dots.get(id)?.el.remove();
    this.dots.delete(id);
  }

  update(now: number): void {
    for (const d of this.dots.values()) d.el.classList.toggle('idle', now - d.at > POINTER_IDLE_MS);
  }

  destroy(): void {
    this.root.remove();
  }
}

export interface ClassroomHooks {
  /** The view to share, read when sending. */
  view(): SharedView;
  /** Shows the host's view on this screen. */
  follow(state: StateMessage): void;
  stopFollowing(): void;
  notice(text: string): void;
  /** Where this screen's pointer (mouse or hand cursor) is, as 0–1 of the window. */
  pointer(): { x: number; y: number } | null;
}

/** "Classroom": start a class (share a code) or join one, and the status while in it. */
export class ClassroomPanel {
  readonly root = el('section', { className: 'classroom', ariaLabel: t('Classroom') });
  private host: ClassroomHost | null = null;
  private viewer: ClassroomViewer | null = null;
  private lastSend = 0;
  private lastPointer = 0;
  private lastPointerAt = '';
  private readonly pointers = new PointerLayer();
  /**
   * The class at a glance while the panel is hidden: code, who is watching, raised hands,
   * and End class (or Raise hand and Leave). Tapping it opens the panel again.
   */
  private readonly pill = el('div', { className: 'classroom-pill', hidden: true });
  private readonly glance = { code: '', status: '', hands: [] as string[] };

  constructor(
    private readonly hooks: ClassroomHooks,
    private readonly onClose: () => void,
  ) {
    this.pill.setAttribute('role', 'region');
    this.pill.setAttribute('aria-label', t('Class'));
    document.body.append(this.root, this.pill);
    this.renderStart();
  }

  /** Shows the panel again (from the bar, or the Classroom button). */
  show(): void {
    this.root.hidden = false;
    this.pill.hidden = true;
    this.glance.hands = [];
  }

  /** Hides the panel; the class goes on, summed up in the small bar. */
  private hide(): void {
    this.root.hidden = true;
    this.pill.hidden = false;
    this.renderPill();
  }

  private hideButton(): HTMLButtonElement {
    const b = el('button', { type: 'button', className: 'icon-btn' }, '×');
    b.setAttribute('aria-label', t('Hide this panel (the class goes on)'));
    b.title = t('Hide (the class goes on)');
    b.addEventListener('click', () => this.hide());
    return b;
  }

  private renderPill(): void {
    if (this.pill.hidden) return;
    const { code, status, hands } = this.glance;
    const open = el('button', { type: 'button', className: 'pill-main' });
    open.setAttribute('aria-label', t('Open the class panel'));
    open.append(el('b', {}, formatCode(code)), el('span', {}, status));
    if (hands.length) {
      const names =
        hands.length > 2 ? `${hands.slice(-2).join(', ')} +${hands.length - 2}` : hands.join(', ');
      open.append(el('span', { className: 'pill-hands' }, `✋ ${names}`));
    }
    open.addEventListener('click', () => this.show());
    this.pill.classList.toggle('alert', hands.length > 0);
    const extra: HTMLElement[] = [];
    if (this.viewer) {
      const hand = el('button', { type: 'button', className: 'text-btn' }, '✋');
      hand.setAttribute('aria-label', t('Raise hand'));
      hand.addEventListener('click', () => {
        this.viewer?.raiseHand();
        this.hooks.notice(t('Hand raised'));
      });
      extra.push(hand);
    }
    this.pill.replaceChildren(
      open,
      ...extra,
      this.closeButton(this.host ? t('End class') : t('Leave')),
    );
  }

  /** Sets the bar's status line ("3 watching", "Following the teacher"). */
  private setGlance(status: string): void {
    this.glance.status = status;
    this.renderPill();
  }

  get following(): boolean {
    return this.viewer !== null;
  }

  /** In a class, as teacher or student (and not just looking at the start screen). */
  get inClass(): boolean {
    return this.host !== null || this.viewer !== null;
  }

  /**
   * Called every frame. The host (or the student it handed control to) sends the view at
   * SEND_HZ; everyone sends their pointer when it moves.
   */
  update(now: number): void {
    this.pointers.update(now);
    if (now - this.lastSend >= 1000 / SEND_HZ) {
      this.lastSend = now;
      if (this.host) this.host.broadcast(this.hooks.view());
      else if (this.viewer?.driving) this.viewer.sendState(this.hooks.view());
    }
    if (now - this.lastPointer < 1000 / POINTER_HZ) return;
    const p = this.hooks.pointer();
    const key = p ? `${p.x.toFixed(3)},${p.y.toFixed(3)}` : '';
    if (!p || key === this.lastPointerAt) return;
    this.lastPointer = now;
    this.lastPointerAt = key;
    this.host?.pointer(p.x, p.y);
    this.viewer?.pointer(p.x, p.y);
  }

  private close(): void {
    this.host?.close();
    this.viewer?.leave();
    this.host = null;
    this.viewer = null;
    this.hooks.stopFollowing();
    this.pointers.destroy();
    this.root.remove();
    this.pill.remove();
    this.onClose();
  }

  private closeButton(label = t('Close')): HTMLButtonElement {
    const b = el('button', { type: 'button', className: 'text-btn' }, label);
    b.addEventListener('click', () => this.close());
    return b;
  }

  private renderStart(error = ''): void {
    const start = el('button', { type: 'button', className: 'primary' }, t('Start a class'));
    start.addEventListener('click', () => void this.startClass());
    const code = el('input', {
      type: 'text',
      placeholder: 'ORB-7K2-QXM',
      ariaLabel: t('Class code'),
      dir: 'ltr',
      autocomplete: 'off',
      maxLength: 16,
    });
    const name = el('input', {
      type: 'text',
      placeholder: t('Your name'),
      ariaLabel: t('Your name'),
      maxLength: 32,
    });
    const join = el('button', { type: 'button', className: 'text-btn' }, t('Join'));
    const go = () => {
      const c = normalizeCode(code.value);
      if (!c)
        return this.renderStart(t('That code doesn’t look right: it has 6 letters and digits.'));
      void this.join(c, name.value.trim() || 'Student');
    };
    join.addEventListener('click', go);
    code.addEventListener('keydown', (e) => e.key === 'Enter' && go());
    this.root.replaceChildren(
      el('header', {}, el('h2', {}, t('Classroom')), this.closeButton()),
      el(
        'p',
        { className: 'muted' },
        t(
          'Show this view on everyone’s screen: students follow what you do, live. Only the view is shared, never your camera.',
        ),
      ),
      start,
      el('p', { className: 'classroom-join' }, code, name, join),
      el('p', { className: 'classroom-error', role: 'alert' }, error),
    );
  }

  private async startClass(): Promise<void> {
    this.root.replaceChildren(el('p', {}, t('Opening a room…')));
    try {
      const makePeer = await loadPeerJs();
      const count = el('span', {}, t('{n} watching', { n: 0 }));
      const hands = el('ul', { className: 'classroom-hands' });
      const driver = el('p', { className: 'classroom-driver', hidden: true });
      this.host = await ClassroomHost.open(makePeer, {
        onViewers: (n) => {
          count.textContent = t('{n} watching', { n });
          this.setGlance(t('{n} watching', { n }));
        },
        onRaiseHand: (sender, id) => {
          const name = who(sender);
          if (this.root.hidden) {
            this.glance.hands = [...this.glance.hands.filter((h) => h !== name), name];
            this.renderPill();
          }
          const give = el('button', { type: 'button', className: 'text-btn' }, t('Give control'));
          give.addEventListener('click', () => this.host?.giveControl(id));
          const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
          hands.prepend(el('li', {}, el('span', {}, `✋ ${name} · ${time}`), give));
          while (hands.children.length > 5) hands.lastElementChild?.remove();
          // With the panel hidden, the bar already shows the hand.
          if (!this.root.hidden) this.hooks.notice(t('{name} raised a hand', { name }));
        },
        onControl: (student) => {
          driver.hidden = student === null;
          if (student === null) {
            this.hooks.stopFollowing();
            return;
          }
          const name = who(student);
          const back = el('button', { type: 'button', className: 'text-btn' }, t('Take back'));
          back.addEventListener('click', () => this.host?.takeControl());
          driver.replaceChildren(
            el('span', {}, t('{name} is driving everyone’s view', { name })),
            back,
          );
          this.hooks.notice(t('{name} is now driving the view', { name }));
        },
        // The student's view is shown here, and this screen's view goes to everyone else.
        onControlState: (s) => this.hooks.follow(s),
        onPointer: (id, name, x, y) => this.pointers.show(id, who(name), x, y),
        onLeave: (id) => this.pointers.remove(id),
      });
      this.glance.code = this.host.code;
      this.glance.status = t('{n} watching', { n: 0 });
      const link = `${location.origin}${location.pathname}?join=${this.host.code}`;
      const copy = el('button', { type: 'button', className: 'text-btn' }, t('Copy link'));
      copy.addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(link);
          copy.textContent = t('Copied');
        } catch {
          copy.textContent = link;
        }
      });
      const qr = el('div', {
        className: 'classroom-qr',
        role: 'img',
        ariaLabel: t('QR code for {link}', { link }),
      });
      qr.innerHTML = renderSVG(link, { border: 1, whiteColor: '#ffffff', blackColor: '#060914' });
      this.root.replaceChildren(
        el(
          'header',
          {},
          el('h2', {}, t('Your class')),
          el(
            'span',
            { className: 'header-actions' },
            this.closeButton(t('End class')),
            this.hideButton(),
          ),
        ),
        el(
          'div',
          { className: 'classroom-share' },
          qr,
          el(
            'div',
            {},
            el('p', { className: 'classroom-code' }, formatCode(this.host.code)),
            el(
              'p',
              { className: 'muted' },
              t('Students scan the code, open the link, or press Classroom and type the code.'),
            ),
            el('p', { className: 'classroom-row' }, copy, count),
          ),
        ),
        driver,
        hands,
      );
    } catch (err) {
      console.error(err);
      this.host = null;
      this.renderStart(t('Could not open a room. Check your connection and try again.'));
    }
  }

  async join(code: string, name: string): Promise<void> {
    const status = el('p', { className: 'classroom-status' }, t(STATUS.connecting));
    const hand = el('button', { type: 'button', className: 'text-btn' }, t('✋ Raise hand'));
    hand.addEventListener('click', () => {
      this.viewer?.raiseHand();
      hand.textContent = t('Hand raised');
      setTimeout(() => (hand.textContent = t('✋ Raise hand')), 3000);
    });
    this.glance.code = code;
    this.glance.status = t(STATUS.connecting);
    this.root.replaceChildren(
      el(
        'header',
        {},
        el('h2', {}, formatCode(code)),
        el(
          'span',
          { className: 'header-actions' },
          this.closeButton(t('Leave')),
          this.hideButton(),
        ),
      ),
      status,
      el('p', { className: 'classroom-row' }, hand),
    );
    try {
      const makePeer = await loadPeerJs();
      this.viewer = await ClassroomViewer.join(makePeer, code, name, {
        onState: (s) => this.hooks.follow(s),
        onControl: (granted) => {
          status.classList.toggle('driving', granted);
          this.setGlance(granted ? t('You are driving') : t(STATUS.connected));
          if (granted) {
            this.hooks.stopFollowing();
            status.textContent = t('You are driving: everyone sees your view');
            this.hooks.notice(t('The teacher gave you control: everyone sees what you do.'));
          } else {
            status.textContent = t(STATUS.connected);
          }
        },
        onPointer: (name, x, y) => this.pointers.show('teacher', who(name), x, y, true),
        onStatus: (s, viewers) => {
          if (this.viewer?.driving && s === 'connected') return;
          status.textContent =
            s === 'connected'
              ? `${t(STATUS.connected)} · ${t('{n} watching', { n: viewers })}`
              : t(STATUS[s]);
          status.dataset.status = s;
          this.setGlance(status.textContent);
          hand.disabled = s !== 'connected';
          if (s === 'ended') this.hooks.stopFollowing();
        },
      });
    } catch (err) {
      console.error(err);
      this.viewer = null;
      this.renderStart(t('Could not reach the classroom service. Check your connection.'));
    }
  }
}
