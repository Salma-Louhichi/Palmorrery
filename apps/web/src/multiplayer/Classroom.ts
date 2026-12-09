import {
  hostPeerId,
  parseMessage,
  PROTOCOL_VERSION,
  RateLimiter,
  roomCode,
  type Message,
  type SharedView,
  type StateMessage,
} from '@palmorrery/protocol';

/**
 * Classroom mode over WebRTC. The teacher's browser registers a room id with a PeerJS
 * signalling server, which only introduces browsers; after that, the view travels directly
 * between them on a data channel. Nothing else goes through any server.
 */

/** The parts of a PeerJS data connection used here (so tests can pass fakes). */
export interface Conn {
  readonly peer: string;
  readonly open: boolean;
  send(data: unknown): void;
  close(): void;
  on(event: 'open' | 'close', cb: () => void): void;
  on(event: 'data', cb: (data: unknown) => void): void;
  on(event: 'error', cb: (err: unknown) => void): void;
}

/** The parts of a PeerJS peer used here. */
export interface PeerLike {
  readonly disconnected: boolean;
  readonly destroyed: boolean;
  connect(id: string, options?: { reliable?: boolean }): Conn;
  reconnect(): void;
  destroy(): void;
  on(event: 'open', cb: (id: string) => void): void;
  on(event: 'connection', cb: (conn: Conn) => void): void;
  on(event: 'disconnected' | 'close', cb: () => void): void;
  on(event: 'error', cb: (err: { type?: string }) => void): void;
}

export type PeerFactory = (id?: string) => PeerLike;

/** PeerJS, loaded only when a class starts or is joined. */
export async function loadPeerJs(): Promise<PeerFactory> {
  const { Peer } = await import('peerjs');
  const debug = new URLSearchParams(location.search).has('peerdebug') ? 3 : 0;
  return (id?: string) =>
    (id ? new Peer(id, { debug }) : new Peer({ debug })) as unknown as PeerLike;
}

const MAX_VIEWERS = 60;
const HELLO_TIMEOUT_MS = 5000;

const waitOpen = (peer: PeerLike) =>
  new Promise<void>((resolve, reject) => {
    peer.on('open', () => resolve());
    peer.on('error', (err) => reject(Object.assign(new Error(err.type ?? 'peer-error'), err)));
  });

export interface HostEvents {
  onViewers(count: number): void;
  /** `id` identifies the student, for giveControl. */
  onRaiseHand(name: string, id: string): void;
  /** The student driving now (null: the teacher). */
  onControl?(name: string | null): void;
  /** A view sent by the student who has control. */
  onControlState?(state: StateMessage): void;
  /** Where a student points. */
  onPointer?(id: string, name: string, x: number, y: number): void;
  /** A student left (their pointer can go). */
  onLeave?(id: string): void;
}

export class ClassroomHost {
  private readonly viewers = new Map<Conn, string>();
  private seq = 0;
  private readonly hands = new RateLimiter(3, 30_000);
  private readonly pointers = new RateLimiter(40, 1000);
  private controller: Conn | null = null;
  private controllerSeq = -1;

  private constructor(
    readonly code: string,
    private readonly peer: PeerLike,
    private readonly events: HostEvents,
  ) {
    peer.on('connection', (conn) => this.accept(conn));
    // Lost the signalling server (not the viewers): get the room id back.
    peer.on('disconnected', () => {
      if (!peer.destroyed) peer.reconnect();
    });
  }

  /** Opens a room under a fresh code; tries again if the code is taken. */
  static async open(
    makePeer: PeerFactory,
    events: HostEvents,
    rand: () => number = Math.random,
  ): Promise<ClassroomHost> {
    for (let attempt = 0; attempt < 5; attempt++) {
      const code = roomCode(rand);
      const peer = makePeer(hostPeerId(code));
      try {
        await waitOpen(peer);
        return new ClassroomHost(code, peer, events);
      } catch (err) {
        peer.destroy();
        if ((err as { type?: string }).type !== 'unavailable-id') throw err;
      }
    }
    throw new Error('Could not find a free room code');
  }

  get viewerCount(): number {
    return this.viewers.size;
  }

  private accept(conn: Conn): void {
    const timer = setTimeout(() => {
      if (!this.viewers.has(conn)) conn.close();
    }, HELLO_TIMEOUT_MS);
    conn.on('data', (data) => {
      const msg = parseMessage(data);
      if (!msg) return;
      if (msg.type === 'hello' && !this.viewers.has(conn)) {
        clearTimeout(timer);
        if (this.viewers.size >= MAX_VIEWERS) {
          conn.send({ type: 'bye', reason: 'full' } satisfies Message);
          setTimeout(() => conn.close(), 200);
          return;
        }
        this.viewers.set(conn, msg.name);
        conn.send({
          type: 'welcome',
          v: PROTOCOL_VERSION,
          viewers: this.viewers.size,
        } satisfies Message);
        this.presence();
      } else if (msg.type === 'raise-hand' && this.viewers.has(conn)) {
        if (this.hands.allow(conn.peer, Date.now())) {
          this.events.onRaiseHand(this.viewers.get(conn) ?? msg.name, conn.peer);
        }
      } else if (msg.type === 'state' && conn === this.controller) {
        // Only the student who was given control may drive, and never backwards.
        if (msg.seq <= this.controllerSeq) return;
        this.controllerSeq = msg.seq;
        this.events.onControlState?.(msg);
      } else if (msg.type === 'pointer' && this.viewers.has(conn)) {
        if (this.pointers.allow(conn.peer, Date.now())) {
          this.events.onPointer?.(conn.peer, this.viewers.get(conn) ?? '', msg.x, msg.y);
        }
      }
    });
    conn.on('close', () => {
      clearTimeout(timer);
      this.hands.forget(conn.peer);
      this.pointers.forget(conn.peer);
      if (conn === this.controller) {
        this.controller = null;
        this.events.onControl?.(null);
      }
      if (this.viewers.delete(conn)) {
        this.events.onLeave?.(conn.peer);
        this.presence();
      }
    });
    conn.on('error', () => conn.close());
  }

  private presence(): void {
    this.events.onViewers(this.viewers.size);
    this.send({ type: 'presence', viewers: this.viewers.size });
  }

  private send(msg: Message): void {
    for (const conn of this.viewers.keys()) if (conn.open) conn.send(msg);
  }

  /** Sends the current view to every viewer (except a student who is driving it). */
  broadcast(view: SharedView): void {
    if (this.viewers.size === 0) return;
    const msg: StateMessage = { type: 'state', seq: ++this.seq, ...view };
    for (const conn of this.viewers.keys())
      if (conn.open && conn !== this.controller) conn.send(msg);
  }

  /** Shows the teacher's pointer on every student's screen (x, y: 0–1 of the window). */
  pointer(x: number, y: number): void {
    this.send({ type: 'pointer', x, y, name: 'Teacher' });
  }

  /** Lets a student drive everyone's view; any other student loses control. */
  giveControl(id: string): boolean {
    const conn = [...this.viewers.keys()].find((c) => c.peer === id);
    if (!conn) return false;
    if (this.controller && this.controller !== conn) {
      this.controller.send({ type: 'control', granted: false } satisfies Message);
    }
    this.controller = conn;
    this.controllerSeq = -1;
    conn.send({ type: 'control', granted: true } satisfies Message);
    this.events.onControl?.(this.viewers.get(conn) ?? null);
    return true;
  }

  /** The teacher drives again. */
  takeControl(): void {
    this.controller?.send({ type: 'control', granted: false } satisfies Message);
    this.controller = null;
    this.events.onControl?.(null);
  }

  close(): void {
    this.send({ type: 'bye', reason: 'ended' });
    const peer = this.peer;
    setTimeout(() => peer.destroy(), 300);
  }
}

export type ViewerStatus = 'connecting' | 'connected' | 'waiting' | 'reconnecting' | 'ended';

export interface ViewerEvents {
  onState(state: StateMessage): void;
  onStatus(status: ViewerStatus, viewers: number): void;
  /** The teacher gave (true) or took back (false) control. */
  onControl?(granted: boolean): void;
  /** Where the teacher points. */
  onPointer?(name: string, x: number, y: number): void;
}

/** Delay before reconnect attempt `n` (0-based): 1, 2, 4, 8 then 15 s, with a little jitter. */
export const backoffMs = (n: number, rand: () => number = Math.random): number =>
  Math.min(15_000, 1000 * 2 ** n) * (0.85 + 0.3 * rand());

export class ClassroomViewer {
  private conn: Conn | null = null;
  private lastSeq = -1;
  private attempts = 0;
  private viewers = 0;
  private ended = false;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private seq = 0;
  /** True while the teacher has handed this student control. */
  driving = false;

  private constructor(
    readonly code: string,
    private readonly name: string,
    private readonly peer: PeerLike,
    private readonly events: ViewerEvents,
  ) {
    peer.on('error', (err) => {
      // The room isn't there (yet, or any more): keep trying, the teacher may be reloading.
      if (err.type === 'peer-unavailable') this.retry('waiting');
    });
    peer.on('disconnected', () => {
      if (!peer.destroyed && !this.ended) peer.reconnect();
    });
  }

  static async join(
    makePeer: PeerFactory,
    code: string,
    name: string,
    events: ViewerEvents,
  ): Promise<ClassroomViewer> {
    const peer = makePeer();
    events.onStatus('connecting', 0);
    await waitOpen(peer);
    const viewer = new ClassroomViewer(code, name, peer, events);
    viewer.connect();
    return viewer;
  }

  private connect(): void {
    if (this.ended) return;
    const conn = this.peer.connect(hostPeerId(this.code), { reliable: true });
    this.conn = conn;
    conn.on('open', () =>
      conn.send({ type: 'hello', v: PROTOCOL_VERSION, name: this.name } satisfies Message),
    );
    conn.on('data', (data) => this.receive(parseMessage(data)));
    conn.on('close', () => {
      if (this.conn === conn) this.retry('reconnecting');
    });
    conn.on('error', () => conn.close());
  }

  private receive(msg: Message | null): void {
    if (!msg) return;
    switch (msg.type) {
      case 'welcome':
        this.attempts = 0;
        this.lastSeq = -1;
        this.viewers = msg.viewers;
        this.events.onStatus('connected', this.viewers);
        break;
      case 'presence':
        this.viewers = msg.viewers;
        this.events.onStatus('connected', this.viewers);
        break;
      case 'state':
        // Late or repeated messages would make the view jump back; and a driver ignores them.
        if (msg.seq <= this.lastSeq || this.driving) return;
        this.lastSeq = msg.seq;
        this.events.onState(msg);
        break;
      case 'control':
        this.driving = msg.granted;
        this.events.onControl?.(msg.granted);
        break;
      case 'pointer':
        this.events.onPointer?.(msg.name ?? 'Teacher', msg.x, msg.y);
        break;
      case 'bye':
        this.ended = true;
        this.conn?.close();
        this.events.onStatus('ended', 0);
        break;
      default:
        break;
    }
  }

  private retry(status: 'waiting' | 'reconnecting'): void {
    if (this.ended || this.timer) return;
    this.conn = null;
    if (this.driving) {
      this.driving = false;
      this.events.onControl?.(false);
    }
    this.events.onStatus(status, 0);
    this.timer = setTimeout(() => {
      this.timer = null;
      this.connect();
    }, backoffMs(this.attempts++));
  }

  /** While driving: sends this screen's view for the teacher to show everyone. */
  sendState(view: SharedView): void {
    if (this.driving && this.conn?.open) {
      this.conn.send({ type: 'state', seq: ++this.seq, ...view } satisfies StateMessage);
    }
  }

  /** Shows where this student points, on the teacher's screen. */
  pointer(x: number, y: number): void {
    if (this.conn?.open) this.conn.send({ type: 'pointer', x, y } satisfies Message);
  }

  raiseHand(): void {
    if (this.conn?.open) this.conn.send({ type: 'raise-hand', name: this.name } satisfies Message);
  }

  leave(): void {
    this.ended = true;
    if (this.timer) clearTimeout(this.timer);
    this.conn?.close();
    this.peer.destroy();
  }
}
