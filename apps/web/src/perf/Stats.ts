/**
 * Rolling percentiles over the last `size` samples (frame times, latencies). Fixed memory,
 * no allocation per sample; sorting happens only when a summary is asked for.
 */
export class RollingStats {
  private readonly samples: Float64Array;
  private count = 0;
  private next = 0;

  constructor(readonly size = 240) {
    this.samples = new Float64Array(size);
  }

  add(value: number): void {
    if (!Number.isFinite(value)) return;
    this.samples[this.next] = value;
    this.next = (this.next + 1) % this.size;
    this.count = Math.min(this.count + 1, this.size);
  }

  get length(): number {
    return this.count;
  }

  /** The p-th percentile (0–100) by nearest rank, or NaN with no samples. */
  percentile(p: number): number {
    if (this.count === 0) return NaN;
    const sorted = this.samples.slice(0, this.count).sort();
    const rank = Math.ceil((Math.min(100, Math.max(0, p)) / 100) * this.count);
    return sorted[Math.max(0, rank - 1)] ?? NaN;
  }

  summary(): { p50: number; p95: number; n: number } {
    return { p50: this.percentile(50), p95: this.percentile(95), n: this.count };
  }

  clear(): void {
    this.count = 0;
    this.next = 0;
  }
}
