'use client';
import { type PointerEvent, type RefObject, useEffect, useRef, useState } from 'react';
import type { Taper } from '@/lib/courses';
import { fitSize, isTooShort, type Point, toImagePoint } from '@/lib/path';
import { baseWidth, render } from '@/lib/render';

export type Mode = 'path' | 'arrow';

interface Props {
  image: HTMLImageElement;
  taper: Taper;
  stroke: Point[];
  arrows: Point[][];
  mode: Mode;
  onStroke: (points: Point[]) => void;
  onArrow: (points: Point[]) => void;
  canvasRef: RefObject<HTMLCanvasElement | null>;
}

export function DrawCanvas({ image, taper, stroke, arrows, mode, onStroke, onArrow, canvasRef }: Props) {
  const [draft, setDraft] = useState<Point[] | null>(null);
  // 처음 닿은 손가락 하나만 따라간다.
  const active = useRef<{ id: number; points: Point[] } | null>(null);
  const size = fitSize(image.naturalWidth, image.naturalHeight);

  useEffect(() => {
    active.current = null;
    setDraft(null);
  }, [image, mode]);

  useEffect(() => {
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    const shownStroke = draft && mode === 'path' ? draft : stroke;
    const shownArrows = draft && mode === 'arrow' ? [...arrows, draft] : arrows;
    render(ctx, image, size, shownStroke, shownArrows, taper);
  }, [image, size.width, size.height, stroke, arrows, draft, mode, taper, canvasRef]);

  const point = (e: PointerEvent<HTMLCanvasElement>) =>
    toImagePoint({ x: e.clientX, y: e.clientY }, e.currentTarget.getBoundingClientRect(), size);

  return (
    <canvas
      ref={canvasRef}
      width={size.width}
      height={size.height}
      className="photo"
      aria-label="사진 위에 비행 경로 긋기"
      onPointerDown={(e) => {
        if (active.current || e.button !== 0) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        active.current = { id: e.pointerId, points: [point(e)] };
      }}
      onPointerMove={(e) => {
        if (active.current?.id !== e.pointerId) return;
        active.current.points.push(point(e));
        setDraft([...active.current.points]);
      }}
      onPointerUp={(e) => {
        if (active.current?.id !== e.pointerId) return;
        const { points } = active.current;
        active.current = null;
        setDraft(null);
        if (isTooShort(points, baseWidth(size) * 5)) return;
        (mode === 'path' ? onStroke : onArrow)(points);
      }}
      onPointerCancel={(e) => {
        if (active.current?.id !== e.pointerId) return;
        active.current = null;
        setDraft(null);
      }}
    />
  );
}
