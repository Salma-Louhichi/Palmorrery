import { HAND_CONNECTIONS, LM, type HandFrame } from '@palmorrery/gesture-engine';
import type { ScreenPoint } from './coverMap';

/** Draws the hand skeleton full-screen, over the scene, aligned with the background video. */
export class HandOverlay {
  private readonly ctx: CanvasRenderingContext2D | null;

  constructor(private readonly canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext('2d');
    this.resize();
  }

  resize(): void {
    const dpr = Math.min(window.devicePixelRatio, 2);
    this.canvas.width = Math.round(innerWidth * dpr);
    this.canvas.height = Math.round(innerHeight * dpr);
    this.ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  clear(): void {
    this.ctx?.clearRect(0, 0, innerWidth, innerHeight);
  }

  draw(hands: readonly HandFrame[], toScreen: (p: { x: number; y: number }) => ScreenPoint): void {
    const { ctx } = this;
    if (!ctx) return;
    this.clear();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    for (const hand of hands) {
      const pts = hand.landmarks.map(toScreen);
      ctx.strokeStyle = 'rgba(244, 170, 80, 0.85)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      for (const [a, b] of HAND_CONNECTIONS) {
        const pa = pts[a];
        const pb = pts[b];
        if (!pa || !pb) continue;
        ctx.moveTo(pa.x, pa.y);
        ctx.lineTo(pb.x, pb.y);
      }
      ctx.stroke();

      ctx.fillStyle = '#f6b35c';
      pts.forEach((p, i) => {
        if (i === LM.INDEX_TIP || i === LM.THUMB_TIP) return;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 4.5, 0, Math.PI * 2);
        ctx.fill();
      });
    }
  }
}
