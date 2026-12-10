/**
 * Keeps slow devices smooth. Drawing the glowing points costs by the pixel, so when the frame
 * rate stays low the scene is drawn at a lower resolution, one step at a time.
 *
 * A step that doesn't help is undone and nothing more is tried: the frame rate is then capped
 * by something else (a phone's low-power mode stops at 30 fps), and a blurry picture would
 * buy nothing. Quality never goes back up by itself, so it can't flicker between two levels.
 */
export class AdaptiveQuality {
  private level = 0;
  private slow = 0;
  private settling = 0;
  /** Frame rate before the last step, while waiting to see whether the step helped. */
  private before: number | null = null;
  private done = false;

  constructor(
    /** Called with the share of full resolution to draw at (1 = full). */
    private readonly apply: (scale: number) => void,
    readonly levels: readonly number[] = [1, 0.75, 0.55],
    /** Below this many frames a second is slow. */
    readonly minFps = 45,
    /** Slow readings in a row before a step; readings to wait after one. */
    readonly patience = 4,
    /** How much faster a step must make things to be worth keeping. */
    readonly worthIt = 1.1,
  ) {}

  get scale(): number {
    return this.levels[this.level] ?? 1;
  }

  /** Feed one frame-rate reading (twice a second). */
  sample(fps: number): void {
    if (this.done || !Number.isFinite(fps)) return;
    if (this.settling > 0) {
      this.settling--;
      return;
    }
    if (this.before !== null) {
      const helped = fps >= this.before * this.worthIt;
      this.before = null;
      if (!helped) {
        this.level--;
        this.done = true;
        this.apply(this.scale);
        return;
      }
    }
    this.slow = fps < this.minFps ? this.slow + 1 : 0;
    if (this.slow < this.patience) return;
    this.slow = 0;
    if (this.level >= this.levels.length - 1) {
      this.done = true;
      return;
    }
    this.before = fps;
    this.level++;
    this.settling = this.patience;
    this.apply(this.scale);
  }

  /** Forget slow readings, e.g. after the tab was in the background or a model was built. */
  pause(readings = 2): void {
    this.slow = 0;
    this.settling = Math.max(this.settling, readings);
  }
}
