import Konva from "konva";
import { fontsReady } from "./fonts";
import { loadImage } from "./storage";
import { H, W, type El, type ImageEl, type Slide, type TextEl } from "./types";

export interface SlideCtx { index: number; total: number; step: number }

export function ctxOf(slides: Slide[], index: number): SlideCtx {
  return { index, total: slides.length, step: slides.slice(0, index + 1).filter((s) => s.kind === "value").length };
}

/** {n}, {nn}, {total} and {step} stay correct when slides are reordered. */
export function resolveText(t: string, c: SlideCtx) {
  return t
    .replaceAll("{nn}", String(c.index + 1).padStart(2, "0"))
    .replaceAll("{n}", String(c.index + 1))
    .replaceAll("{total}", String(c.total))
    .replaceAll("{step}", String(c.step));
}

type FitInput = Pick<TextEl, "text" | "font" | "weight" | "italic" | "w" | "h" | "size" | "lineHeight" | "tracking">;
const fitCache = new Map<string, { size: number; height: number }>();

const fontStyle = (e: Pick<TextEl, "weight" | "italic">) => `${e.italic ? "italic " : ""}${e.weight}`;

function measure(e: FitInput, size: number) {
  const base = { fontFamily: e.font, fontStyle: fontStyle(e), fontSize: size, letterSpacing: ((e.tracking ?? 0) * size) / 100 };
  const height = new Konva.Text({ ...base, text: e.text, width: e.w, lineHeight: e.lineHeight, wrap: "word" }).height();
  // Long German compounds must shrink instead of breaking mid-word.
  const widest = new Konva.Text({ ...base, text: e.text.split(/\s+/).join("\n"), wrap: "none" }).width();
  return { height, ok: widest <= e.w };
}

/** Largest size up to e.size at which the whole text fits its box. */
export function fitText(e: FitInput): { size: number; height: number } {
  const key = JSON.stringify([e.text, e.font, e.weight, e.italic, Math.round(e.w), Math.round(e.h), e.size, e.lineHeight, e.tracking]);
  const hit = fitCache.get(key);
  if (hit) return hit;
  let size = e.size;
  let m = measure(e, size);
  while ((m.height > e.h + 1 || !m.ok) && size > 8) {
    size = Math.max(8, Math.floor(size * 0.96));
    m = measure(e, size);
  }
  const r = { size, height: m.height };
  if (fitCache.size > 3000) fitCache.clear();
  fitCache.set(key, r);
  return r;
}

export function coverCrop(img: { width: number; height: number }, w: number, h: number, fx = 0.5, fy = 0.5, zoom = 1) {
  const r = w / h;
  const cw = Math.min(img.width, img.height * r) / zoom;
  const ch = cw / r;
  return { x: (img.width - cw) * fx, y: (img.height - ch) * fy, width: cw, height: ch };
}

const archRadius = (w: number) => [w / 2, w / 2, 0, 0];

/** One description of each element, used by the editor, the thumbnails and the export alike. */
export function describe(el: El, ctx: SlideCtx, img?: HTMLImageElement): { cls: "Text" | "Rect" | "Ellipse" | "Image"; attrs: Record<string, unknown> } {
  const base = { x: el.x, y: el.y, rotation: el.rotation ?? 0, opacity: el.opacity ?? 1 };
  if (el.type === "text") {
    const text = resolveText(el.text, ctx);
    const { size } = fitText({ ...el, text });
    return {
      cls: "Text",
      attrs: {
        ...base, text, width: el.w, height: el.h, fontFamily: el.font, fontStyle: fontStyle(el), fontSize: size,
        letterSpacing: ((el.tracking ?? 0) * size) / 100, lineHeight: el.lineHeight, align: el.align, fill: el.color, wrap: "word",
      },
    };
  }
  if (el.type === "image") {
    const cornerRadius = el.arch ? archRadius(el.w) : (el.radius ?? 0);
    const size = { width: el.w, height: el.h, cornerRadius };
    if (!img) return { cls: "Rect", attrs: { ...base, ...size, fill: el.fill ?? "#F3D8D3" } };
    return { cls: "Image", attrs: { ...base, ...size, image: img, crop: coverCrop(img, el.w, el.h, el.focusX, el.focusY, el.zoom) } };
  }
  const w = el.progress ? (el.w * (ctx.index + 1)) / ctx.total : el.w;
  const paint = { fill: el.fill, stroke: el.stroke, strokeWidth: el.stroke ? (el.strokeWidth ?? 2) : 0 };
  if (el.shape === "ellipse")
    return { cls: "Ellipse", attrs: { ...base, ...paint, radiusX: w / 2, radiusY: el.h / 2, offsetX: -w / 2, offsetY: -el.h / 2 } };
  return { cls: "Rect", attrs: { ...base, ...paint, width: w, height: el.h, cornerRadius: el.shape === "arch" ? archRadius(w) : (el.radius ?? 0) } };
}

export function describeBackground(slide: Slide, img?: HTMLImageElement) {
  const { bg } = slide;
  const full = { x: 0, y: 0, width: W, height: H };
  const out: { cls: "Rect" | "Image"; attrs: Record<string, unknown> }[] = [{ cls: "Rect", attrs: { ...full, fill: bg.color } }];
  if (img) {
    out.push({ cls: "Image", attrs: { ...full, image: img, crop: coverCrop(img, W, H, bg.focusX, bg.focusY) } });
    out.push({ cls: "Rect", attrs: { ...full, fill: bg.color, opacity: bg.overlay ?? 0.5 } });
  }
  return out;
}

export function imageSources(slide: Slide): string[] {
  const s = slide.els.filter((e): e is ImageEl => e.type === "image" && !!e.src).map((e) => e.src!);
  if (slide.bg.image) s.push(slide.bg.image);
  return s;
}

export async function loadImages(slide: Slide) {
  const map: Record<string, HTMLImageElement> = {};
  await Promise.all(
    imageSources(slide).map(async (s) => {
      const img = await loadImage(s);
      if (img) map[s] = img;
    }),
  );
  return map;
}

/** Draws a slide to a canvas. scale 1 is exactly 1080 × 1350. */
export async function renderSlide(slide: Slide, ctx: SlideCtx, scale = 1): Promise<HTMLCanvasElement> {
  const [imgs] = await Promise.all([loadImages(slide), fontsReady()]);
  const layer = new Konva.Layer({ listening: false });
  const add = (d: { cls: string; attrs: object }) => {
    const Ctor = Konva[d.cls as "Rect"] as unknown as new (a: object) => Konva.Rect;
    layer.add(new Ctor(d.attrs));
  };
  describeBackground(slide, slide.bg.image ? imgs[slide.bg.image] : undefined).forEach(add);
  slide.els.forEach((el) => add(describe(el, ctx, el.type === "image" && el.src ? imgs[el.src] : undefined)));
  const canvas = layer.toCanvas({ x: 0, y: 0, width: W, height: H, pixelRatio: scale });
  layer.destroy();
  return canvas;
}
