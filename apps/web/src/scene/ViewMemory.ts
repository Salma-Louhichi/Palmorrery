/** Camera position and orbit target, as plain numbers. */
export interface SavedView {
  position: [number, number, number];
  target: [number, number, number];
}

type Store = Pick<Storage, 'getItem' | 'setItem'>;

/**
 * Remembers where the camera was for each model (zoom, pan and angle), so a view the
 * user chose stays put when they switch models or reload. Only "reset view" forgets it.
 */
export class ViewMemory {
  private views: Record<string, SavedView>;

  constructor(
    private readonly store: Store | null,
    private readonly key = 'palmorrery.views',
  ) {
    this.views = {};
    try {
      const raw = store?.getItem(key);
      const parsed: unknown = raw ? JSON.parse(raw) : {};
      if (parsed && typeof parsed === 'object') {
        for (const [id, v] of Object.entries(parsed as Record<string, unknown>)) {
          if (isView(v)) this.views[id] = v;
        }
      }
    } catch {
      // Corrupt or blocked storage: start fresh.
    }
  }

  get(id: string): SavedView | null {
    return this.views[id] ?? null;
  }

  /** Saves a view; returns false when nothing changed (so callers can skip work). */
  set(id: string, view: SavedView): boolean {
    const rounded: SavedView = { position: round(view.position), target: round(view.target) };
    const old = this.views[id];
    if (old && JSON.stringify(old) === JSON.stringify(rounded)) return false;
    this.views[id] = rounded;
    this.persist();
    return true;
  }

  clear(id: string): void {
    if (!(id in this.views)) return;
    delete this.views[id];
    this.persist();
  }

  private persist(): void {
    try {
      this.store?.setItem(this.key, JSON.stringify(this.views));
    } catch {
      // Private mode or full storage: the view is still kept for this visit.
    }
  }
}

const round = (v: readonly number[]): [number, number, number] => [
  Math.round((v[0] ?? 0) * 100) / 100,
  Math.round((v[1] ?? 0) * 100) / 100,
  Math.round((v[2] ?? 0) * 100) / 100,
];

const isTriple = (v: unknown): v is [number, number, number] =>
  Array.isArray(v) && v.length === 3 && v.every((n) => typeof n === 'number' && Number.isFinite(n));

function isView(v: unknown): v is SavedView {
  const o = v as SavedView | null;
  return !!o && isTriple(o.position) && isTriple(o.target);
}
