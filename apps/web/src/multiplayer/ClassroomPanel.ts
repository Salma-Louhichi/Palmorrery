import {
  formatCode,
  normalizeCode,
  type SharedView,
  type StateMessage,
} from '@palmorrery/protocol';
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

const STATUS: Record<ViewerStatus, string> = {
  connecting: 'Connecting…',
  connected: 'Following the teacher',
  waiting: 'Waiting for the teacher to start…',
  reconnecting: 'Connection lost, reconnecting…',
  ended: 'The class has ended',
};

/** Host updates per second: plenty for a smooth view once eased, and tiny on the wire. */
const SEND_HZ = 15;

export interface ClassroomHooks {
  /** The view to share, read when sending. */
  view(): SharedView;
  /** Shows the host's view on this screen. */
  follow(state: StateMessage): void;
  stopFollowing(): void;
  notice(text: string): void;
}

/** "Classroom": start a class (share a code) or join one, and the status while in it. */
export class ClassroomPanel {
  readonly root = el('section', { className: 'classroom', ariaLabel: 'Classroom' });
  private host: ClassroomHost | null = null;
  private viewer: ClassroomViewer | null = null;
  private lastSend = 0;

  constructor(
    private readonly hooks: ClassroomHooks,
    private readonly onClose: () => void,
  ) {
    document.body.append(this.root);
    this.renderStart();
  }

  get following(): boolean {
    return this.viewer !== null;
  }

  /** Called every frame: the host sends its view at SEND_HZ. */
  update(now: number): void {
    if (!this.host || now - this.lastSend < 1000 / SEND_HZ) return;
    this.lastSend = now;
    this.host.broadcast(this.hooks.view());
  }

  private close(): void {
    this.host?.close();
    this.viewer?.leave();
    this.host = null;
    this.viewer = null;
    this.hooks.stopFollowing();
    this.root.remove();
    this.onClose();
  }

  private closeButton(label = 'Close'): HTMLButtonElement {
    const b = el('button', { type: 'button', className: 'text-btn' }, label);
    b.addEventListener('click', () => this.close());
    return b;
  }

  private renderStart(error = ''): void {
    const start = el('button', { type: 'button', className: 'primary' }, 'Start a class');
    start.addEventListener('click', () => void this.startClass());
    const code = el('input', {
      type: 'text',
      placeholder: 'ORB-7K2-QXM',
      ariaLabel: 'Class code',
      autocomplete: 'off',
      maxLength: 16,
    });
    const name = el('input', {
      type: 'text',
      placeholder: 'Your name',
      ariaLabel: 'Your name',
      maxLength: 32,
    });
    const join = el('button', { type: 'button', className: 'text-btn' }, 'Join');
    const go = () => {
      const c = normalizeCode(code.value);
      if (!c) return this.renderStart('That code doesn’t look right: it has 6 letters and digits.');
      void this.join(c, name.value.trim() || 'Student');
    };
    join.addEventListener('click', go);
    code.addEventListener('keydown', (e) => e.key === 'Enter' && go());
    this.root.replaceChildren(
      el('header', {}, el('h2', {}, 'Classroom'), this.closeButton()),
      el(
        'p',
        { className: 'muted' },
        'Show this view on everyone’s screen: students follow what you do, live. Only the view is shared, never your camera.',
      ),
      start,
      el('p', { className: 'classroom-join' }, code, name, join),
      el('p', { className: 'classroom-error', role: 'alert' }, error),
    );
  }

  private async startClass(): Promise<void> {
    this.root.replaceChildren(el('p', {}, 'Opening a room…'));
    try {
      const makePeer = await loadPeerJs();
      const count = el('span', {}, '0 watching');
      const hands = el('ul', { className: 'classroom-hands' });
      this.host = await ClassroomHost.open(makePeer, {
        onViewers: (n) => (count.textContent = `${n} watching`),
        onRaiseHand: (name) => {
          hands.prepend(
            el(
              'li',
              {},
              `✋ ${name} · ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`,
            ),
          );
          while (hands.children.length > 5) hands.lastElementChild?.remove();
          this.hooks.notice(`${name} raised a hand`);
        },
      });
      const link = `${location.origin}${location.pathname}?join=${this.host.code}`;
      const copy = el('button', { type: 'button', className: 'text-btn' }, 'Copy link');
      copy.addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(link);
          copy.textContent = 'Copied';
        } catch {
          copy.textContent = link;
        }
      });
      this.root.replaceChildren(
        el('header', {}, el('h2', {}, 'Your class'), this.closeButton('End class')),
        el('p', { className: 'classroom-code' }, formatCode(this.host.code)),
        el(
          'p',
          { className: 'muted' },
          'Students open the link, or press Classroom and type the code.',
        ),
        el('p', { className: 'classroom-row' }, copy, count),
        hands,
      );
    } catch (err) {
      console.error(err);
      this.host = null;
      this.renderStart('Could not open a room. Check your connection and try again.');
    }
  }

  async join(code: string, name: string): Promise<void> {
    const status = el('p', { className: 'classroom-status' }, STATUS.connecting);
    const hand = el('button', { type: 'button', className: 'text-btn' }, '✋ Raise hand');
    hand.addEventListener('click', () => {
      this.viewer?.raiseHand();
      hand.textContent = 'Hand raised';
      setTimeout(() => (hand.textContent = '✋ Raise hand'), 3000);
    });
    this.root.replaceChildren(
      el('header', {}, el('h2', {}, formatCode(code)), this.closeButton('Leave')),
      status,
      el('p', { className: 'classroom-row' }, hand),
    );
    try {
      const makePeer = await loadPeerJs();
      this.viewer = await ClassroomViewer.join(makePeer, code, name, {
        onState: (s) => this.hooks.follow(s),
        onStatus: (s, viewers) => {
          status.textContent =
            s === 'connected' ? `${STATUS.connected} · ${viewers} watching` : STATUS[s];
          status.dataset.status = s;
          hand.disabled = s !== 'connected';
          if (s === 'ended') this.hooks.stopFollowing();
        },
      });
    } catch (err) {
      console.error(err);
      this.viewer = null;
      this.renderStart('Could not reach the classroom service. Check your connection.');
    }
  }
}
