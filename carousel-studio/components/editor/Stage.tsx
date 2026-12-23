"use client";
import type Konva from "konva";
import { useEffect, useRef, useState } from "react";
import { Ellipse, Image as KImage, Layer, Line, Rect, Stage, Text, Transformer } from "react-konva";
import { patchEl, select, useEditor } from "@/lib/editor";
import { fontsReady } from "@/lib/fonts";
import { ctxOf, describe, describeBackground, loadImages } from "@/lib/render";
import { H, W, type El } from "@/lib/types";

const NODE = { Text, Rect, Ellipse, Image: KImage } as unknown as Record<string, React.ComponentType<Record<string, unknown>>>;

export default function EditorStage({ onEdit }: { onEdit: (el: El) => void }) {
  const slides = useEditor((s) => s.project!.slides);
  const index = useEditor((s) => s.index);
  const selected = useEditor((s) => s.selected);
  const slide = slides[index], ctx = ctxOf(slides, index);
  const box = useRef<HTMLDivElement>(null);
  const tr = useRef<Konva.Transformer>(null);
  const layer = useRef<Konva.Layer>(null);
  const [scale, setScale] = useState(0.4);
  const [fonts, setFonts] = useState(false);
  const [imgs, setImgs] = useState<Record<string, HTMLImageElement>>({});
  const [guides, setGuides] = useState<{ v?: number; h?: number }>({});
  const [touch] = useState(() => matchMedia("(pointer: coarse)").matches);
  const el = slide.els.find((e) => e.id === selected);

  useEffect(() => { fontsReady().then(() => setFonts(true)); }, []);
  useEffect(() => {
    const o = new ResizeObserver(([e]) => setScale(Math.max(0.1, Math.min((e.contentRect.width - 28) / W, (e.contentRect.height - 28) / H))));
    o.observe(box.current!);
    return () => o.disconnect();
  }, []);
  useEffect(() => {
    let live = true;
    loadImages(slide).then((m) => live && setImgs((o) => (Object.keys(m).every((k) => o[k] === m[k]) ? o : { ...o, ...m })));
    return () => { live = false; };
  }, [slide]);
  useEffect(() => {
    const node = selected ? layer.current?.findOne(`#${selected}`) : null;
    tr.current?.nodes(node ? [node] : []);
  }, [selected, slide, fonts, imgs]);

  function drag(e: Konva.KonvaEventObject<DragEvent>, x: El) {
    if (x.rotation) return;
    const n = e.target, g: { v?: number; h?: number } = {};
    const snap = (pos: number, size: number, lines: number[]) => {
      for (const l of lines) for (const off of [0, size / 2, size]) if (Math.abs(pos + off - l) < 9) return { pos: l - off, line: l };
    };
    const sx = snap(n.x(), x.w, [W / 2, 90, W - 90, 0, W]), sy = snap(n.y(), x.h, [H / 2, 90, H - 90, 0, H]);
    if (sx) { n.x(sx.pos); g.v = sx.line; }
    if (sy) { n.y(sy.pos); g.h = sy.line; }
    setGuides(g);
  }

  function transformed(e: Konva.KonvaEventObject<Event>, x: El) {
    const n = e.target, sx = Math.abs(n.scaleX()), sy = Math.abs(n.scaleY());
    n.scale({ x: 1, y: 1 });
    const base = { x: n.x(), y: n.y(), rotation: Math.round(n.rotation() * 10) / 10 };
    const w = Math.max(20, x.w * sx), h = Math.max(4, x.h * sy);
    if (x.type !== "text") patchEl(x.id, { ...base, w, h });
    else if (Math.abs(sy - 1) < 0.001) patchEl(x.id, { ...base, w }); // side handle: re-wrap
    else patchEl(x.id, { ...base, w, h, size: Math.max(12, Math.round(x.size * sy)) }); // corner: scale the type
  }

  return (
    <div ref={box} className="flex-1 min-h-0 min-w-0 grid place-items-center overflow-hidden">
      {fonts && (
        <div className="shadow-slide" data-testid="stage">
          <Stage width={W * scale} height={H * scale} scaleX={scale} scaleY={scale}
            onMouseDown={(e) => { if (e.target === e.target.getStage() || e.target.name() === "bg") select(null); }}
            onTouchStart={(e) => { if (e.target.name() === "bg") select(null); }}>
            <Layer ref={layer}>
              {describeBackground(slide, slide.bg.image ? imgs[slide.bg.image] : undefined).map((d, i) => { const N = NODE[d.cls]; return <N key={`bg${i}`} name="bg" {...d.attrs} />; })}
              {slide.els.map((x) => {
                const d = describe(x, ctx, x.type === "image" && x.src ? imgs[x.src] : undefined), N = NODE[d.cls];
                return (
                  <N key={`${x.id}${d.cls}`} id={x.id} {...d.attrs} draggable
                    onMouseDown={() => select(x.id)} onTouchStart={() => select(x.id)}
                    onDblClick={() => onEdit(x)} onDblTap={() => onEdit(x)}
                    onDragMove={(e: Konva.KonvaEventObject<DragEvent>) => drag(e, x)}
                    onDragEnd={(e: Konva.KonvaEventObject<DragEvent>) => { setGuides({}); patchEl(x.id, { x: Math.round(e.target.x()), y: Math.round(e.target.y()) }); }}
                    onTransformEnd={(e: Konva.KonvaEventObject<Event>) => transformed(e, x)} />
                );
              })}
            </Layer>
            <Layer>
              {slide.els.map((x) => x.type === "image" && !x.src && (
                <Text key={x.id} listening={false} x={x.x} y={x.y + x.h / 2 - 16} width={x.w} align="center" text="Double-click to add a photo" fontFamily="Instrument Sans" fontSize={30} fill="#493A34" opacity={0.75} />
              ))}
              {guides.v !== undefined && <Line points={[guides.v, 0, guides.v, H]} stroke="#8F4F5C" strokeWidth={1 / scale} listening={false} />}
              {guides.h !== undefined && <Line points={[0, guides.h, W, guides.h]} stroke="#8F4F5C" strokeWidth={1 / scale} listening={false} />}
              <Transformer ref={tr} rotateEnabled ignoreStroke flipEnabled={false} keepRatio
                enabledAnchors={el?.type === "text" ? ["top-left", "top-right", "bottom-left", "bottom-right", "middle-left", "middle-right"] : undefined}
                rotationSnaps={[0, 90, 180, 270]} borderStroke="#8F4F5C" anchorStroke="#8F4F5C" anchorFill="#FFFDFC" anchorSize={touch ? 16 : 11} anchorCornerRadius={touch ? 8 : 6} />
            </Layer>
          </Stage>
        </div>
      )}
    </div>
  );
}
