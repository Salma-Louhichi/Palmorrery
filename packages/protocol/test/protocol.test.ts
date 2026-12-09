import { describe, expect, it } from 'vitest';
import {
  CODE_LENGTH,
  formatCode,
  hostPeerId,
  MAX_MESSAGE_BYTES,
  normalizeCode,
  parseMessage,
  PROTOCOL_VERSION,
  RateLimiter,
  roomCode,
  type StateMessage,
} from '../src';

const state: StateMessage = {
  type: 'state',
  seq: 12,
  model: 0,
  explode: 0.85,
  yaw: 0.3,
  tilt: -0.1,
  camera: [0, 60, 120],
  target: [0, 0, 0],
  selected: 'earth',
  simDays: 9839.5,
  playing: true,
  speed: 1.3,
};

describe('parseMessage', () => {
  it('reads every message type, as JSON text or as an object', () => {
    expect(parseMessage(JSON.stringify(state))).toEqual(state);
    expect(parseMessage(state)).toEqual(state);
    expect(parseMessage({ type: 'hello', v: PROTOCOL_VERSION, name: ' Salma ' })).toEqual({
      type: 'hello',
      v: 1,
      name: 'Salma',
    });
    expect(parseMessage({ type: 'welcome', v: 1, viewers: 3 })?.type).toBe('welcome');
    expect(parseMessage({ type: 'presence', viewers: 0 })?.type).toBe('presence');
    expect(parseMessage({ type: 'raise-hand', name: 'Ana' })?.type).toBe('raise-hand');
    expect(parseMessage({ type: 'bye', reason: 'ended' })?.type).toBe('bye');
    expect(parseMessage({ type: 'control', granted: true })?.type).toBe('control');
    expect(parseMessage({ type: 'pointer', x: 0.2, y: 1 })?.type).toBe('pointer');
  });

  it('keeps a state message under a few hundred bytes', () => {
    expect(JSON.stringify(state).length).toBeLessThan(300);
  });

  it.each([
    ['not JSON', '{oops'],
    ['an unknown type', { type: 'video', frame: [] }],
    ['a wrong version', { type: 'hello', v: 2, name: 'x' }],
    ['an empty name', { type: 'hello', v: 1, name: '   ' }],
    ['explode out of range', { ...state, explode: 3 }],
    ['an infinite camera', { ...state, camera: [0, Infinity, 0] }],
    ['a NaN date', { ...state, simDays: NaN }],
    ['a negative seq', { ...state, seq: -1 }],
    ['a huge text', 'x'.repeat(MAX_MESSAGE_BYTES + 1)],
    ['a huge object', { ...state, selected: 'x'.repeat(5000) }],
    ['null', null],
    ['a pointer off screen', { type: 'pointer', x: 1.5, y: 0 }],
    ['control without a flag', { type: 'control' }],
  ])('rejects %s', (_, data) => {
    expect(parseMessage(data)).toBeNull();
  });
});

describe('room codes', () => {
  it('makes readable codes with no look-alike characters', () => {
    let seed = 1;
    const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
    for (let i = 0; i < 200; i++) {
      const code = roomCode(rand);
      expect(code).toMatch(new RegExp(`^[A-Z2-9]{${CODE_LENGTH}}$`));
      expect(code).not.toMatch(/[01OIL]/);
      expect(normalizeCode(code)).toBe(code);
    }
  });

  it('accepts codes however they are typed', () => {
    expect(normalizeCode('orb-7k2-qxm')).toBe('7K2QXM');
    expect(normalizeCode(' 7K2 QXM ')).toBe('7K2QXM');
    expect(normalizeCode('7K2QX')).toBeNull();
    expect(normalizeCode('7K2QX0')).toBeNull();
  });

  it('formats codes and peer ids', () => {
    expect(formatCode('7K2QXM')).toBe('ORB-7K2-QXM');
    expect(hostPeerId('7K2QXM')).toBe('palmorrery-room-7k2qxm');
  });
});

describe('RateLimiter', () => {
  it('lets a few through per window, per key', () => {
    const r = new RateLimiter(2, 1000);
    expect(r.allow('a', 0)).toBe(true);
    expect(r.allow('a', 100)).toBe(true);
    expect(r.allow('a', 200)).toBe(false);
    expect(r.allow('b', 200)).toBe(true);
    expect(r.allow('a', 1050)).toBe(true);
    r.forget('a');
    expect(r.allow('a', 1060)).toBe(true);
  });
});
