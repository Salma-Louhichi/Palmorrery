import { describe, expect, it } from 'vitest';
import { ViewMemory } from '../src/scene/ViewMemory';

function memoryStore(initial: Record<string, string> = {}) {
  const data = { ...initial };
  return {
    data,
    getItem: (k: string) => data[k] ?? null,
    setItem: (k: string, v: string) => void (data[k] = v),
  };
}

const view = {
  position: [1, 2, 3] as [number, number, number],
  target: [0, 0, 0] as [number, number, number],
};

describe('ViewMemory', () => {
  it('remembers a view per model and survives a reload', () => {
    const store = memoryStore();
    new ViewMemory(store).set('sun', view);
    expect(new ViewMemory(store).get('sun')).toEqual(view);
    expect(new ViewMemory(store).get('earth')).toBeNull();
  });

  it('only writes when the view really changed', () => {
    const store = memoryStore();
    const m = new ViewMemory(store);
    expect(m.set('sun', view)).toBe(true);
    expect(m.set('sun', { position: [1.001, 2, 3], target: [0, 0, 0] })).toBe(false);
    expect(m.set('sun', { position: [5, 2, 3], target: [0, 0, 0] })).toBe(true);
  });

  it('forgets a view on reset', () => {
    const store = memoryStore();
    const m = new ViewMemory(store);
    m.set('sun', view);
    m.clear('sun');
    m.clear('never-saved');
    expect(new ViewMemory(store).get('sun')).toBeNull();
  });

  it('ignores corrupt or blocked storage', () => {
    expect(new ViewMemory(memoryStore({ 'palmorrery.views': '{oops' })).get('sun')).toBeNull();
    const bad = memoryStore({
      'palmorrery.views': JSON.stringify({ sun: { position: [1, 'x', 3], target: [0, 0, 0] } }),
    });
    expect(new ViewMemory(bad).get('sun')).toBeNull();
    const blocked = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('blocked');
      },
    };
    const m = new ViewMemory(blocked);
    m.set('sun', view);
    expect(m.get('sun')).toEqual(view);
    expect(new ViewMemory(null).get('sun')).toBeNull();
  });
});
