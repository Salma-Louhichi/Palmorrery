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

describe('classroom control and pointers', () => {
  let net: FakeNet;
  beforeEach(() => {
    vi.useFakeTimers();
    net = new FakeNet();
  });
  afterEach(() => vi.useRealTimers());

  async function room() {
    const log = {
      hands: [] as Array<[string, string]>,
      control: [] as Array<string | null>,
      driven: [] as StateMessage[],
      pointers: [] as string[],
      left: [] as string[],
    };
    const host = await ClassroomHost.open(net.make, {
      onViewers() {},
      onRaiseHand: (name, id) => log.hands.push([name, id]),
      onControl: (name) => log.control.push(name),
      onControlState: (st) => log.driven.push(st),
      onPointer: (_, name, x, y) => log.pointers.push(`${name}@${x},${y}`),
      onLeave: (id) => log.left.push(id),
    });
    const join = async (name: string) => {
      const seen = {
        states: [] as StateMessage[],
        control: [] as boolean[],
        pointers: [] as string[],
      };
      const v = await ClassroomViewer.join(net.make, host.code, name, {
        onState: (st) => seen.states.push(st),
        onStatus() {},
        onControl: (g) => seen.control.push(g),
        onPointer: (who, x, y) => seen.pointers.push(`${who}@${x},${y}`),
      });
      await flush();
      await flush();
      return { v, seen };
    };
    const ana = await join('Ana');
    const ben = await join('Ben');
    return { host, ana, ben, log };
  }

  it('hands control to a student who raised a hand, and takes it back', async () => {
    const { host, ana, ben, log } = await room();
    ana.v.raiseHand();
    await flush();
    const [name, id] = log.hands[0]!;
    expect(name).toBe('Ana');
    expect(host.giveControl(id)).toBe(true);
    await flush();
    expect(ana.v.driving).toBe(true);
    expect(ana.seen.control).toEqual([true]);
    expect(log.control).toEqual(['Ana']);

    // Ana's view reaches the host; the host's view goes to Ben but not back to Ana.
    ana.v.sendState({ ...view, explode: 0.2 });
    await flush();
    expect(log.driven.map((x) => x.explode)).toEqual([0.2]);
    host.broadcast({ ...view, explode: 0.2 });
    await flush();
    expect(ben.seen.states.length).toBe(1);
    expect(ana.seen.states.length).toBe(0);

    host.takeControl();
    await flush();
    expect(ana.v.driving).toBe(false);
    expect(log.control).toEqual(['Ana', null]);
    ana.v.sendState(view);
    await flush();
    expect(log.driven.length).toBe(1);
  });

  it('ignores views from students without control', async () => {
    const { ben, log } = await room();
    ben.v.sendState(view);
    const conn = (ben.v as unknown as { conn: Conn }).conn;
    conn.send({ type: 'state', seq: 99, ...view });
    await flush();
    expect(log.driven).toEqual([]);
  });

  it('moves control from one student to another', async () => {
    const { host, ana, ben, log } = await room();
    ana.v.raiseHand();
    ben.v.raiseHand();
    await flush();
    host.giveControl(log.hands[0]![1]);
    host.giveControl(log.hands[1]![1]);
    await flush();
    expect(ana.seen.control).toEqual([true, false]);
    expect(ben.seen.control).toEqual([true]);
    expect(host.giveControl('nobody')).toBe(false);
  });

  it('gives control back to the teacher when the driving student leaves', async () => {
    const { host, ana, log } = await room();
    ana.v.raiseHand();
    await flush();
    host.giveControl(log.hands[0]![1]);
    ana.v.leave();
    await flush();
    expect(log.control).toEqual(['Ana', null]);
    expect(log.left.length).toBe(1);
  });

  it('shares pointers both ways, with the names the host knows', async () => {
    const { host, ana, ben, log } = await room();
    ana.v.pointer(0.25, 0.5);
    await flush();
    expect(log.pointers).toEqual(['Ana@0.25,0.5']);
    host.pointer(0.1, 0.9);
    await flush();
    expect(ana.seen.pointers).toEqual(['Teacher@0.1,0.9']);
    expect(ben.seen.pointers).toEqual(['Teacher@0.1,0.9']);
  });

  it('rate-limits a flood of pointer messages', async () => {
    const { ana, log } = await room();
    for (let i = 0; i < 100; i++) ana.v.pointer(0.5, 0.5);
    await flush();
    expect(log.pointers.length).toBe(40);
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
