import { describe, expect, it } from 'vitest';
import { formatRate } from '../src/ui/Hud';

describe('formatRate', () => {
  it('picks days, months or years and shows the direction', () => {
    expect(formatRate(3)).toBe('▶▶ 3.0 days/s');
    expect(formatRate(-12)).toBe('◀◀ 12 days/s');
    expect(formatRate(61)).toBe('▶▶ 2.0 months/s');
    expect(formatRate(-3652.5)).toBe('◀◀ 10 years/s');
    expect(formatRate(900)).toBe('▶▶ 2.5 years/s');
  });
});
