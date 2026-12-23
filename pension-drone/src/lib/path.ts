import { type CourseId, getCourse, type Taper } from './courses';

export interface Point { x: number; y: number }

const dist = (a: Point, b: Point) => Math.hypot(b.x - a.x, b.y - a.y);

export const pathLength = (points: Point[]) =>
  points.reduce((sum, p, i) => (i ? sum + dist(points[i - 1], p) : 0), 0);

export const isTooShort = (points: Point[], min: number) => points.length < 2 || pathLength(points) < min;

/** 일정 간격으로 다시 찍은 뒤 이웃 평균으로 손떨림을 줄인다. 양 끝점은 그대로. */
export function smooth(points: Point[], step: number): Point[] {
  if (points.length < 3) return points;
  const even: Point[] = [points[0]];
  let carried = 0;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1];
    const b = points[i];
    const len = dist(a, b);
    let at = step - carried;
    for (; at <= len; at += step) {
      even.push({ x: a.x + ((b.x - a.x) * at) / len, y: a.y + ((b.y - a.y) * at) / len });
    }
    carried = len - (at - step);
  }
  even.push(points[points.length - 1]);

  let out = even;
  for (let pass = 0; pass < 4; pass++) {
    out = out.map((p, i) => {
      if (i === 0 || i === out.length - 1) return p;
      const prev = out[i - 1];
      const next = out[i + 1];
      return { x: (prev.x + 2 * p.x + next.x) / 4, y: (prev.y + 2 * p.y + next.y) / 4 };
    });
  }
  return out;
}

export function widthAt(t: number, taper: Taper, base: number): number {
  const k = taper === 'grow' ? t : 1 - t;
  return base * (0.35 + 1.25 * k);
}

/** [끝점, 날개1, 날개2]. 방향을 정할 수 없으면 null. */
export function arrowHead(points: Point[], size: number): [Point, Point, Point] | null {
  const end = points[points.length - 1];
  let from: Point | undefined;
  for (let i = points.length - 2; i >= 0; i--) {
    if (dist(points[i], end) > 0) from = points[i];
    if (dist(points[i], end) >= size) break;
  }
  if (!from) return null;
  const d = dist(from, end);
  const ux = (end.x - from.x) / d;
  const uy = (end.y - from.y) / d;
  const tip = { x: end.x + ux * size * 0.6, y: end.y + uy * size * 0.6 };
  const back = { x: tip.x - ux * size, y: tip.y - uy * size };
  const half = size * 0.55;
  return [tip, { x: back.x - uy * half, y: back.y + ux * half }, { x: back.x + uy * half, y: back.y - ux * half }];
}

export function fitSize(width: number, height: number, max = 2048) {
  const scale = Math.min(1, max / Math.max(width, height));
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}

export function toImagePoint(
  client: Point,
  rect: { left: number; top: number; width: number; height: number },
  size: { width: number; height: number },
): Point {
  const clamp = (v: number, max: number) => Math.min(max, Math.max(0, v));
  return {
    x: clamp(((client.x - rect.left) / rect.width) * size.width, size.width),
    y: clamp(((client.y - rect.top) / rect.height) * size.height, size.height),
  };
}

export const visibleArrows = <T>(courseId: CourseId, arrows: T[]): T[] =>
  getCourse(courseId).arrows ? arrows.slice(-3) : [];
