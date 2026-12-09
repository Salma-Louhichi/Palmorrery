import { hostPeerId, type SharedView, type StateMessage } from '@palmorrery/protocol';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  backoffMs,
  ClassroomHost,
  ClassroomViewer,
  type Conn,
  type PeerLike,
  type ViewerStatus,
} from '../src/multiplayer/Classroom';

/** An in-memory stand-in for the PeerJS server and the data channels. */
class FakeNet {
  peers = new Map<string, FakePeer>();
  next = 0;
  make = (id?: string): PeerLike => new FakePeer(this, id ?? `anon-${++this.next}`);
}

type Handlers = Record<string, Array<(...a: unknown[]) => void>>;
const emit = (h: Handlers, event: string, ...args: unknown[]) =>
  (h[event] ?? []).slice().forEach((cb) => cb(...args));

class FakeConn implements Conn {
  open = false;
  other: FakeConn | null = null;
  h: Handlers = {};
  sent: unknown[] = [];
  constructor(readonly peer: string) {}
  on(event: string, cb: (...a: never[]) => void) {
    (this.h[event] ??= []).push(cb as (...a: unknown[]) => void);
  }
  send(data: unknown) {
    this.sent.push(data);
    const other = this.other;
    // Like PeerJS: structured data, delivered asynchronously.
    if (other?.open) queueMicrotask(() => emit(other.h, 'data', JSON.parse(JSON.stringify(data))));
  }
  close() {
    for (const c of [this, this.other]) {
      if (c?.open) {
        c.open = false;
        queueMicrotask(() => emit(c.h, 'close'));
      }
    }
  }
}

class FakePeer implements PeerLike {
  disconnected = false;
  destroyed = false;
  h: Handlers = {};
  constructor(
    private readonly net: FakeNet,
    readonly id: string,
  ) {
    queueMicrotask(() => {
      if (net.peers.has(id)) emit(this.h, 'error', { type: 'unavailable-id' });
      else {
        net.peers.set(id, this);
        emit(this.h, 'open', id);
      }
    });
  }
  on(event: string, cb: (...a: never[]) => void) {
    (this.h[event] ??= []).push(cb as (...a: unknown[]) => void);
  }
  connect(id: string): Conn {
    const mine = new FakeConn(id);
    queueMicrotask(() => {
      const host = this.net.peers.get(id);
      if (!host || host.destroyed) {
        emit(this.h, 'error', { type: 'peer-unavailable' });
        return;
      }
      const theirs = new FakeConn(this.id);
      mine.other = theirs;
      theirs.other = mine;
      mine.open = theirs.open = true;
      emit(host.h, 'connection', theirs);
      emit(mine.h, 'open');
      emit(theirs.h, 'open');
    });
    return mine;
  }
  reconnect() {}
  destroy() {
    this.destroyed = true;
    this.net.peers.delete(this.id);
  }
}

const view: SharedView = {
  model: 1,
  explode: 0.5,
  yaw: 0,
  tilt: 0,
  camera: [0, 1, 2],
  target: [0, 0, 0],
  selected: null,
  simDays: 100,
  playing: true,
  speed: 1,
};

const flush = () => vi.advanceTimersByTimeAsync(0);

describe('classroom', () => {
  let net: FakeNet;
  beforeEach(() => {
    vi.useFakeTimers();
    net = new FakeNet();
  });
  afterEach(() => vi.useRealTimers());

  async function setup() {
    const viewersSeen: number[] = [];
    const hands: string[] = [];
    const host = await ClassroomHost.open(net.make, {
      onViewers: (n) => viewersSeen.push(n),
      onRaiseHand: (n) => hands.push(n),
    });
    const states: StateMessage[] = [];
    const statuses: ViewerStatus[] = [];
    const viewer = await ClassroomViewer.join(net.make, host.code, 'Ana', {
      onState: (s) => states.push(s),
      onStatus: (s) => statuses.push(s),
    });
    await flush();
    await flush();
    return { host, viewer, states, statuses, viewersSeen, hands };
  }

  it('connects a viewer, who then follows the host’s view', async () => {
    const { host, states, statuses, viewersSeen } = await setup();
    expect(statuses.at(-1)).toBe('connected');
    expect(viewersSeen).toEqual([1]);
    expect(host.viewerCount).toBe(1);
    host.broadcast(view);
    host.broadcast({ ...view, explode: 0.9 });
    await flush();
    expect(states.map((s) => [s.seq, s.explode])).toEqual([
      [1, 0.5],
      [2, 0.9],
    ]);
  });

  it('passes on a raised hand, but not a flood of them', async () => {
    const { viewer, hands } = await setup();
    for (let i = 0; i < 6; i++) viewer.raiseHand();
    await flush();
    expect(hands).toEqual(['Ana', 'Ana', 'Ana']);
  });

  it('tries another code when one is taken', async () => {
    let n = 0;
    const codes = [0, 0, 0, 0, 0, 0, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5];
    const rand = () => codes[n++ % codes.length]!;
    const a = await ClassroomHost.open(net.make, { onViewers() {}, onRaiseHand() {} }, rand);
    n = 0;
    const b = await ClassroomHost.open(net.make, { onViewers() {}, onRaiseHand() {} }, rand);
    expect(a.code).toBe('AAAAAA');
    expect(b.code).not.toBe(a.code);
  });

  it('ignores peers that never say hello, and bad messages', async () => {
    const { host } = await setup();
    const stranger = net.make();
    await flush();
    const conn = stranger.connect(hostPeerId(host.code));
    await flush();
    conn.send({ type: 'video', frame: 'x' });
    await flush();
    expect(host.viewerCount).toBe(1);
    await vi.advanceTimersByTimeAsync(5000);
    expect(conn.open).toBe(false);
  });

  it('waits for the host and connects when the class starts', async () => {
    const statuses: ViewerStatus[] = [];
    await ClassroomViewer.join(net.make, 'AAAAAA', 'Ana', {
      onState() {},
      onStatus: (s) => statuses.push(s),
    });
    await flush();
    expect(statuses).toEqual(['connecting', 'waiting']);
    await ClassroomHost.open(net.make, { onViewers() {}, onRaiseHand() {} }, () => 0);
    await vi.advanceTimersByTimeAsync(1200);
    await flush();
    expect(statuses.at(-1)).toBe('connected');
  });

  it('reconnects when the connection drops, and stops when the class ends', async () => {
    const { host, viewer, statuses } = await setup();
    // Drop the viewer's channel (as a network blip would).
    (viewer as unknown as { conn: Conn }).conn.close();
    await flush();
    expect(statuses.at(-1)).toBe('reconnecting');
    await vi.advanceTimersByTimeAsync(1200);
    await flush();
    expect(statuses.at(-1)).toBe('connected');

    host.close();
    await flush();
    expect(statuses.at(-1)).toBe('ended');
    await vi.advanceTimersByTimeAsync(20_000);
    expect(statuses.at(-1)).toBe('ended');
  });

  it('ignores late state messages', async () => {
    const { viewer, states } = await setup();
    const receive = (viewer as unknown as { receive(m: unknown): void }).receive.bind(viewer);
    receive({ type: 'state', seq: 5, ...view });
    receive({ type: 'state', seq: 4, ...view });
    receive({ type: 'state', seq: 6, ...view });
    expect(states.map((s) => s.seq)).toEqual([5, 6]);
  });

  it('turns away viewers past the limit', async () => {
    const { host } = await setup();
    for (let i = 0; i < 59; i++) {
      await ClassroomViewer.join(net.make, host.code, `v${i}`, { onState() {}, onStatus() {} });
      await flush();
      await flush();
    }
    expect(host.viewerCount).toBe(60);
    const statuses: ViewerStatus[] = [];
    await ClassroomViewer.join(net.make, host.code, 'late', {
      onState() {},
      onStatus: (s) => statuses.push(s),
    });
    await flush();
    await flush();
    expect(statuses.at(-1)).toBe('ended');
    expect(host.viewerCount).toBe(60);
  });
});

describe('backoffMs', () => {
  it('doubles from 1 s up to 15 s, with jitter', () => {
    expect(backoffMs(0, () => 0.5)).toBe(1000);
    expect(backoffMs(3, () => 0.5)).toBe(8000);
    expect(backoffMs(10, () => 0.5)).toBe(15000);
    expect(backoffMs(0, () => 0)).toBe(850);
  });
});
