"use client";
import { useEffect, useRef } from "react";
import { ctxOf, renderSlide } from "@/lib/render";
import type { Slide } from "@/lib/types";

/** A finished slide, drawn by the same code as the export. Fills the width of its parent. */
export function SlideThumb({ slides, index, width, className = "" }: { slides: Slide[]; index: number; width: number; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const slide = slides[index];
  const ctx = ctxOf(slides, index);
  const { total, step } = ctx;
  useEffect(() => {
    let live = true;
    const t = setTimeout(async () => {
      const src = await renderSlide(slide, { index, total, step }, Math.min(1, (width * Math.min(devicePixelRatio, 2)) / 1080));
      const c = ref.current;
      if (!live || !c) return;
      c.width = src.width;
      c.height = src.height;
      c.getContext("2d")!.drawImage(src, 0, 0);
    }, 60);
    return () => { live = false; clearTimeout(t); };
  }, [slide, index, total, step, width]);
  return <canvas ref={ref} width={1080} height={1350} role="img" aria-label={`Slide ${index + 1}`} className={`block w-full aspect-4/5 bg-cream ${className}`} />;
}

/** The carousel laid out flat, edge to edge, the way it slides past on Instagram. */
export function Strip({ slides, height, max = 99 }: { slides: Slide[]; height: number; max?: number }) {
  const w = height * 0.8;
  return (
    <div className="flex overflow-hidden">
      {slides.slice(0, max).map((s, i) => (
        <div key={s.id} style={{ width: w }} className="shrink-0"><SlideThumb slides={slides} index={i} width={w} /></div>
      ))}
    </div>
  );
}
