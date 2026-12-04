import { HAND_CONNECTIONS, type HandFrame } from '@palmorrery/gesture-engine';

/** Draws detected hand skeletons over the camera preview. The canvas is mirrored with CSS, like the video. */
export class SkeletonOverlay {
  private readonly ctx: CanvasRenderingContext2D | null;

  constructor(private readonly canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext('2d');
  }

  draw(hands: readonly HandFrame[], width: number, height: number): void {
    const { ctx, canvas } = this;
    if (!ctx) return;
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    ctx.clearRect(0, 0, width, height);
    ctx.lineWidth = Math.max(2, width / 220);
    ctx.lineCap = 'round';

    for (const hand of hands) {
      const pts = hand.landmarks;
      ctx.strokeStyle = 'rgba(244, 162, 89, 0.9)';
      ctx.beginPath();
      for (const [a, b] of HAND_CONNECTIONS) {
        const pa = pts[a];
        const pb = pts[b];
        if (!pa || !pb) continue;
        ctx.moveTo(pa.x * width, pa.y * height);
        ctx.lineTo(pb.x * width, pb.y * height);
      }
      ctx.stroke();

      ctx.fillStyle = '#fff3e0';
      for (const p of pts) {
        ctx.beginPath();
        ctx.arc(p.x * width, p.y * height, ctx.lineWidth * 1.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}
