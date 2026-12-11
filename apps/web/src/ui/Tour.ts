import { isRtl } from '../i18n';
import type { Stage } from '../scene/Stage';

const STEP_SECONDS = 6;

/**
 * Guided tour: steps through every part of the current model, pulling each one out
 * while the model slowly turns.
 */
export class Tour {
  private step = -1;
  private timer = 0;

  constructor(
    private readonly stage: Stage,
    private readonly onChange: (active: boolean, step: number, total: number) => void,
  ) {}

  get active(): boolean {
    return this.step >= 0;
  }

  toggle(): void {
    if (this.active) this.stop();
    else this.start();
  }

  start(): void {
    this.stage.setExplodeTarget(this.stage.model.tourExplode);
    this.step = -1;
    this.advance();
  }

  stop(): void {
    if (!this.active) return;
    this.step = -1;
    this.stage.release();
    this.onChange(false, 0, 0);
  }

  update(dt: number): void {
    if (!this.active) return;
    this.stage.rotateBy(dt * 0.12, 0);
    this.timer += dt;
    if (this.timer >= STEP_SECONDS) this.advance();
  }

  private advance(): void {
    const parts = this.stage.model.parts;
    this.step++;
    this.timer = 0;
    const part = parts[this.step];
    if (!part) {
      this.stop();
      return;
    }
    // Pull each part out to the far side of the title (mirrored in Arabic).
    this.stage.pullOut(part.id, innerWidth * (isRtl() ? 0.38 : 0.62), innerHeight * 0.45);
    this.onChange(true, this.step, parts.length);
  }
}
