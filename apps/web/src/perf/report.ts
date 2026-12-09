/** Formats the live performance readout and the `?bench` report. Pure, so it is tested. */

export interface Percentiles {
  p50: number;
  p95: number;
  n: number;
}

export interface TrackingPerf {
  mode: 'worker' | 'main';
  delegate: string;
  inference: Percentiles;
  latency: Percentiles;
}

const ms = (v: number) => (Number.isFinite(v) ? `${v.toFixed(v < 100 ? 1 : 0)} ms` : '–');

/** "60 fps · frame 16.7 ms (p95 18.2 ms) · tracking 9.1 ms in a worker (GPU) · camera→scene 47.6 ms" */
export function perfLine(fps: number, frame: Percentiles, tracking: TrackingPerf | null): string {
  const parts = [`${fps.toFixed(0)} fps`, `frame ${ms(frame.p50)} (p95 ${ms(frame.p95)})`];
  if (tracking) {
    const where = tracking.mode === 'worker' ? 'in a worker' : 'on the main thread';
    parts.push(`tracking ${ms(tracking.inference.p50)} ${where} (${tracking.delegate})`);
    parts.push(`camera→scene ${ms(tracking.latency.p50)}`);
  }
  return parts.join(' · ');
}

export interface BenchReport {
  /** What ran: browser, GPU, screen. */
  userAgent: string;
  gpu: string;
  devicePixelRatio: number;
  viewport: string;
  particles: number;
  seconds: number;
  fps: number;
  frameMs: Percentiles;
  tracking: TrackingPerf | null;
}

/** A Markdown table row for docs/benchmarks.md. */
export function benchRow(r: BenchReport): string {
  const t = r.tracking;
  return [
    '',
    r.gpu,
    `${r.viewport} @${r.devicePixelRatio}x`,
    r.particles.toLocaleString('en-US'),
    r.fps.toFixed(0),
    `${ms(r.frameMs.p50)} / ${ms(r.frameMs.p95)}`,
    t ? `${t.mode}, ${t.delegate}` : 'off',
    t ? `${ms(t.inference.p50)} / ${ms(t.inference.p95)}` : '–',
    t ? `${ms(t.latency.p50)} / ${ms(t.latency.p95)}` : '–',
    '',
  ]
    .join(' | ')
    .trim();
}
