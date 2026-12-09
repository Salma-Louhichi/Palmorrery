import { z } from 'zod';

/**
 * Classroom mode: one host (the teacher) and any number of viewers. Only the view travels,
 * never video: which model, how exploded, where the camera is, the date. Every message is
 * checked with these schemas on arrival, so a bad or hostile peer can't break the page.
 */

export const PROTOCOL_VERSION = 1;
/** Messages bigger than this are dropped unread. */
export const MAX_MESSAGE_BYTES = 4096;

const finite = z.number().finite();
const vec3 = z.tuple([finite, finite, finite]);
const name = z.string().trim().min(1).max(32);

/** The host's view, sent about 15 times a second. */
export const StateMessage = z.object({
  type: z.literal('state'),
  /** Increases with each message, so late ones can be ignored. */
  seq: z.number().int().nonnegative(),
  model: z.number().int().min(0).max(15),
  explode: z.number().min(0).max(1),
  yaw: finite,
  tilt: finite,
  camera: vec3,
  target: vec3,
  selected: z.string().max(32).nullable(),
  /** Days since J2000, and whether time runs, at what slider speed (log10 days/s). */
  simDays: finite,
  playing: z.boolean(),
  speed: z.number().min(0).max(4),
});

/** Viewer → host, first thing after connecting. */
export const HelloMessage = z.object({
  type: z.literal('hello'),
  v: z.literal(PROTOCOL_VERSION),
  name,
});

/** Host → viewer, in answer to hello. */
export const WelcomeMessage = z.object({
  type: z.literal('welcome'),
  v: z.literal(PROTOCOL_VERSION),
  viewers: z.number().int().nonnegative(),
});

/** Host → everyone, when someone joins or leaves. */
export const PresenceMessage = z.object({
  type: z.literal('presence'),
  viewers: z.number().int().nonnegative(),
});

/** Viewer → host: "I have a question". */
export const RaiseHandMessage = z.object({ type: z.literal('raise-hand'), name });

/**
 * Host → viewer: you may now drive (send `state` messages the host shows to everyone),
 * or you no longer may.
 */
export const ControlMessage = z.object({ type: z.literal('control'), granted: z.boolean() });

/**
 * A pointer on screen, as a fraction of the window (0–1). Viewer → host: where a student
 * points (the host fills in the name it knows). Host → viewers: where the teacher points.
 */
export const PointerMessage = z.object({
  type: z.literal('pointer'),
  x: z.number().min(0).max(1),
  y: z.number().min(0).max(1),
  name: z.string().max(32).optional(),
});

/** Host → viewer, when the class ends or the viewer is refused. */
export const ByeMessage = z.object({
  type: z.literal('bye'),
  reason: z.enum(['ended', 'full', 'version']),
});

export const Message = z.discriminatedUnion('type', [
  StateMessage,
  HelloMessage,
  WelcomeMessage,
  PresenceMessage,
  RaiseHandMessage,
  ControlMessage,
  PointerMessage,
  ByeMessage,
]);

export type StateMessage = z.infer<typeof StateMessage>;
export type HelloMessage = z.infer<typeof HelloMessage>;
export type Message = z.infer<typeof Message>;
export type SharedView = Omit<StateMessage, 'type' | 'seq'>;

/**
 * Reads a message from the network: a JSON string or an already-decoded object (PeerJS
 * decodes for us). Returns null for anything too big, malformed or unknown.
 */
export function parseMessage(data: unknown): Message | null {
  let value = data;
  if (typeof data === 'string') {
    if (data.length > MAX_MESSAGE_BYTES) return null;
    try {
      value = JSON.parse(data);
    } catch {
      return null;
    }
  } else if (JSON.stringify(data ?? null).length > MAX_MESSAGE_BYTES) {
    return null;
  }
  const result = Message.safeParse(value);
  return result.success ? result.data : null;
}

// ---- Rooms ---------------------------------------------------------------------------------

/** No 0/O, 1/I/L: codes are read aloud and typed from a projector. */
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const CODE_LENGTH = 6;

/** A room code such as "7K2QXM". */
export function roomCode(rand: () => number = Math.random): string {
  return Array.from(
    { length: CODE_LENGTH },
    () => ALPHABET[Math.floor(rand() * ALPHABET.length)] ?? 'A',
  ).join('');
}

/** Turns what someone typed ("orb-7k2 qxm") into a code, or null if it can't be one. */
export function normalizeCode(input: string): string | null {
  const code = input
    .toUpperCase()
    .replace(/^ORB/, '')
    .replace(/[^A-Z0-9]/g, '');
  if (code.length !== CODE_LENGTH) return null;
  return [...code].every((c) => ALPHABET.includes(c)) ? code : null;
}

/** "ORB-7K2-QXM", for showing. */
export const formatCode = (code: string): string => `ORB-${code.slice(0, 3)}-${code.slice(3)}`;

/** The id the host registers with the signalling server. */
export const hostPeerId = (code: string): string => `palmorrery-room-${code.toLowerCase()}`;

/** Lets at most `limit` events through per `windowMs`, per key (a crude flood guard). */
export class RateLimiter {
  private readonly hits = new Map<string, number[]>();

  constructor(
    readonly limit: number,
    readonly windowMs: number,
  ) {}

  allow(key: string, now: number): boolean {
    const recent = (this.hits.get(key) ?? []).filter((t) => now - t < this.windowMs);
    const ok = recent.length < this.limit;
    if (ok) recent.push(now);
    this.hits.set(key, recent);
    return ok;
  }

  forget(key: string): void {
    this.hits.delete(key);
  }
}
