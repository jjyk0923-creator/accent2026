import type { Taper } from './courses';
import { arrowHead, type Point, pathLength, smooth, widthAt } from './path';

export type Size = { width: number; height: number };

/** 선 굵기의 기준값. 사진 크기에 비례한다. */
export const baseWidth = ({ width, height }: Size) => Math.max(width, height) * 0.012;

function drawLine(ctx: CanvasRenderingContext2D, raw: Point[], color: string, width: (t: number) => number, head: number) {
  const points = smooth(raw, head / 4);
  const total = pathLength(points);
  if (total === 0) return;
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineCap = 'round';
  let done = 0;
  for (let i = 1; i < points.length; i++) {
    const [a, b] = [points[i - 1], points[i]];
    done += Math.hypot(b.x - a.x, b.y - a.y);
    ctx.lineWidth = width(done / total);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
  const tri = arrowHead(points, head);
  if (!tri) return;
  ctx.beginPath();
  ctx.moveTo(tri[0].x, tri[0].y);
  ctx.lineTo(tri[1].x, tri[1].y);
  ctx.lineTo(tri[2].x, tri[2].y);
  ctx.closePath();
  ctx.fill();
}

export function render(
  ctx: CanvasRenderingContext2D,
  image: CanvasImageSource,
  size: Size,
  stroke: Point[],
  arrows: Point[][],
  taper: Taper,
) {
  const base = baseWidth(size);
  ctx.clearRect(0, 0, size.width, size.height);
  ctx.drawImage(image, 0, 0, size.width, size.height);
  if (stroke.length > 1) {
    const endWidth = widthAt(1, taper, base);
    drawLine(ctx, stroke, '#f0142d', (t) => widthAt(t, taper, base), Math.max(base * 2.6, endWidth * 2.4));
  }
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,.6)';
  ctx.shadowBlur = base * 0.6;
  for (const arrow of arrows) drawLine(ctx, arrow, '#fff', () => base * 0.6, base * 2.2);
  ctx.restore();
}
