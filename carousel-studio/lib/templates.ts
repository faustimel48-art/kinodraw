import { FONT_PAIRS, nearestWeight } from "./fonts";
import { fitText, resolveText, ctxOf, type SlideCtx } from "./render";
import { H, W, uid, type Background, type BrandKit, type El, type ImageEl, type Layout, type ShapeEl, type Slide, type SlideCopy, type SlideKind, type TextEl } from "./types";

interface Ctx extends SlideCtx { copy: SlideCopy; kind: SlideKind; layout: Layout; brand: BrandKit }
interface Built { bg: Background; els: El[] }
export interface Template { id: string; name: string; note: string; build: (c: Ctx) => Built }

type Font = { font: string; weight: number; italic?: boolean };
type Style = Font & { size: number; color: string; lh: number; tracking?: number };
type VAlign = "top" | "middle" | "bottom";
interface Region { x: number; y: number; w: number; h: number }

const M = 90;

function heads(b: BrandKit, font: string, weight: number, italic = false): Font {
  const p = FONT_PAIRS.find((f) => f.id === b.fontPair);
  return p?.head ? { font: p.head, weight: p.headWeight ?? 600 } : { font, weight, italic };
}
function bodies(b: BrandKit, font: string, weight = 400): Font {
  const p = FONT_PAIRS.find((f) => f.id === b.fontPair);
  return p?.body ? { font: p.body, weight: nearestWeight(p.body, weight) } : { font, weight };
}

function text(role: string, t: string, r: Region, s: Style, align: TextEl["align"] = "left"): TextEl {
  return { id: uid(), role, type: "text", text: t, ...r, font: s.font, weight: s.weight, italic: s.italic, size: s.size, color: s.color, lineHeight: s.lh, tracking: s.tracking, align };
}
const shape = (role: string, s: ShapeEl["shape"], r: Region, p: Partial<ShapeEl>): ShapeEl => ({ id: uid(), role, type: "shape", shape: s, ...r, ...p });
const photo = (r: Region, p: Partial<ImageEl>): ImageEl => ({ id: uid(), role: "photo", type: "image", ...r, ...p });

function logo(c: Ctx, x: number, y: number, s: number): El[] {
  return c.kind === "cta" && c.brand.logoOnCta && c.brand.logo ? [{ id: uid(), role: "logo", type: "image", src: c.brand.logo, x, y, w: s, h: s, radius: s / 2 }] : [];
}

/** Headline and body, sized to fit the region and placed as one block. */
function stack(c: Ctx, r: Region, v: VAlign, head: Style, body: Style, o: { gap?: number; align?: TextEl["align"]; bodyBox?: { x: number; w: number }; headShare?: number } = {}): TextEl[] {
  const gap = o.gap ?? 44;
  const { headline, body: copy } = c.copy;
  const bx = o.bodyBox ?? r;
  const fit = (t: string, w: number, h: number, s: Style) =>
    fitText({ text: resolveText(t, c), font: s.font, weight: s.weight, italic: s.italic, w, h, size: s.size, lineHeight: s.lh, tracking: s.tracking });
  const hf = headline ? fit(headline, r.w, copy ? (r.h - gap) * (o.headShare ?? 0.62) : r.h, head) : null;
  const left = r.h - (hf ? hf.height + gap : 0);
  const bf = copy ? fit(copy, bx.w, left, body) : null;
  const total = (hf?.height ?? 0) + (hf && bf ? gap : 0) + (bf?.height ?? 0);
  let y = r.y + (v === "top" ? 0 : v === "bottom" ? r.h - total : (r.h - total) / 2);
  const out: TextEl[] = [];
  if (hf) {
    out.push(text("headline", headline, { x: r.x, y, w: r.w, h: Math.ceil(hf.height) }, { ...head, size: hf.size }, o.align));
    y += hf.height + gap;
  }
  if (bf) out.push(text("body", copy, { x: bx.x, y, w: bx.w, h: Math.ceil(bf.height) }, { ...body, size: bf.size }, o.align));
  return out;
}

const valign = (l: Layout, d: VAlign): VAlign => (l === "auto" || l === "photo" ? d : l);
const cut = (r: Region, top: number): Region => ({ ...r, y: r.y + top, h: r.h - top });

export const TEMPLATES: Template[] = [
  {
    id: "minimal", name: "Modern Minimal", note: "Crisp sans, wide margins, a progress line that grows as people swipe.",
    build(c) {
      const k = c.brand.colors, end = c.kind === "cta";
      const bg = end ? k.blush : k.white;
      const small: Style = { ...bodies(c.brand, "Instrument Sans", 600), size: 28, color: k.mocha, lh: 1.2 };
      let r: Region = { x: M, y: 220, w: W - 2 * M, h: 950 };
      const els: El[] = [
        text("handle", c.brand.handle, { x: M, y: M, w: 560, h: 36 }, small),
        text("page", "{n}/{total}", { x: W - M - 200, y: M, w: 200, h: 36 }, small, "right"),
      ];
      if (c.layout === "photo") { els.push(photo({ x: M, y: 180, w: W - 2 * M, h: 520 }, { fill: k.blush, radius: 24 })); r = cut(r, 540); }
      else els.push(...logo(c, M, 220, 170));
      if (end && c.layout !== "photo") r = cut(r, 230);
      els.push(
        ...stack(c, r, valign(c.layout, c.kind === "hook" || end ? "bottom" : "top"),
          { ...heads(c.brand, "Instrument Sans", 700), size: c.kind === "hook" ? 134 : 118, color: k.mocha, lh: 1.04, tracking: -3 },
          { ...bodies(c.brand, "Instrument Sans"), size: 50, color: k.mocha, lh: 1.4 }, { gap: 52 }),
        shape("bar", "rect", { x: 0, y: H - 16, w: W, h: 16 }, { fill: end ? k.mocha : k.rose, progress: true }),
      );
      return { bg: { color: bg }, els };
    },
  },
  {
    id: "editorial", name: "Editorial Magazine", note: "Serif headlines, a masthead rule and an offset text column.",
    build(c) {
      const k = c.brand.colors, hook = c.kind === "hook", end = c.kind === "cta";
      const small: Style = { ...bodies(c.brand, "Instrument Sans"), size: 28, color: k.mocha, lh: 1.2 };
      const els: El[] = [
        text("handle", c.brand.handle, { x: M, y: 76, w: 560, h: 36 }, small),
        text("page", "{n}", { x: W - M - 200, y: 76, w: 200, h: 36 }, small, "right"),
        shape("rule", "line", { x: M, y: 132, w: W - 2 * M, h: 3 }, { fill: k.mocha }),
      ];
      let r: Region = { x: M, y: 190, w: W - 2 * M, h: 1060 };
      if (c.layout === "photo") { els.push(photo({ x: 400, y: 190, w: 590, h: 470 }, { fill: k.rose })); r = cut(r, 520); }
      else if (c.kind === "value") {
        els.push(text("number", "{step}", { x: M - 8, y: 165, w: 500, h: 330 }, { ...heads(c.brand, "Newsreader", 400, true), italic: true, size: 320, color: k.rose, lh: 1 }));
        r = cut(r, 330);
      } else if (end) { els.push(...logo(c, M, 200, 190)); r = cut(r, 240); }
      els.push(...stack(c, r, valign(c.layout, hook || end ? "bottom" : "top"),
        { ...heads(c.brand, "Newsreader", 600), size: hook ? 150 : 120, color: k.mocha, lh: 1.02, tracking: -2.5 },
        { ...bodies(c.brand, "Instrument Sans"), size: 46, color: k.mocha, lh: 1.45 }, { bodyBox: { x: 400, w: 590 }, gap: 56 }));
      return { bg: { color: hook || end ? k.blush : k.cream }, els };
    },
  },
  {
    id: "bold", name: "Bold Typography", note: "Headlines as large as the slide allows, on full colour.",
    build(c) {
      const k = c.brand.colors;
      const [bg, fg] = ([[k.rose, k.white], [k.mocha, k.blush], [k.blush, k.mocha]] as const)[c.kind === "hook" ? 0 : c.kind === "cta" ? 1 : (c.index + 1) % 3];
      const els: El[] = [];
      let r: Region = { x: 64, y: 72, w: W - 128, h: 1110 };
      if (c.layout === "photo") { els.push(photo({ x: 0, y: 0, w: W, h: 560 }, { fill: fg })); r = cut(r, 550); }
      else if (c.kind === "cta" && c.brand.logoOnCta) { els.push(...logo(c, 64, 72, 170)); r = cut(r, 210); }
      els.push(
        ...stack(c, r, valign(c.layout, "top"),
          { ...heads(c.brand, "Archivo", 900), size: 200, color: fg, lh: 0.94, tracking: -4.5 },
          { ...bodies(c.brand, "Archivo", 700), size: 46, color: fg, lh: 1.32 }, { headShare: 0.72, gap: 56 }),
        text("handle", c.brand.handle, { x: 64, y: 1236, w: 600, h: 40 }, { ...bodies(c.brand, "Archivo", 700), size: 30, color: fg, lh: 1.2 }),
        text("page", "{n}/{total}", { x: W - 264, y: 1236, w: 200, h: 40 }, { ...bodies(c.brand, "Archivo", 700), size: 30, color: fg, lh: 1.2 }, "right"),
      );
      return { bg: { color: bg }, els };
    },
  },
  {
    id: "business", name: "Clean Business", note: "Headline in a solid block, explanation on white below it.",
    build(c) {
      const k = c.brand.colors, hook = c.kind === "hook", end = c.kind === "cta";
      const flip = c.layout === "bottom";
      const blockH = hook ? 960 : c.layout === "photo" ? 480 : 640;
      const blockY = flip ? H - blockH : c.layout === "middle" ? (H - blockH) / 2 - 60 : 0;
      const block = end ? k.rose : k.mocha;
      const h: Style = { ...heads(c.brand, "Manrope", 800), size: hook ? 128 : 102, color: k.white, lh: 1.08, tracking: -3 };
      const b: Style = { ...bodies(c.brand, "Manrope"), size: 49, color: k.mocha, lh: 1.42 };
      const els: El[] = [shape("block", "rect", { x: 0, y: blockY, w: W, h: blockH }, { fill: block })];
      const only = (p: "headline" | "body"): Ctx => ({ ...c, copy: { ...c.copy, headline: p === "headline" ? c.copy.headline : "", body: p === "body" ? c.copy.body : "" } });
      let hr: Region = { x: M, y: blockY + 90, w: W - 2 * M, h: blockH - 170 };
      if (c.kind === "value") {
        els.push(shape("chip", "rect", { x: M, y: blockY + 80, w: 96, h: 96 }, { fill: k.blush, radius: 20 }),
          text("number", "{step}", { x: M, y: blockY + 101, w: 96, h: 60 }, { ...heads(c.brand, "Manrope", 800), size: 46, color: k.mocha, lh: 1.15 }, "center"));
        hr = cut(hr, 130);
      } else if (end && c.brand.logoOnCta) { els.push(...logo(c, M, blockY + 80, 140)); hr = cut(hr, 170); }
      els.push(...stack(only("headline"), hr, "bottom", h, b));
      let br: Region = flip ? { x: M, y: 100, w: W - 2 * M, h: H - blockH - 190 } : { x: M, y: blockY + blockH + 80, w: W - 2 * M, h: H - blockY - blockH - 210 };
      if (c.layout === "photo") { els.push(photo({ x: 0, y: blockH, w: W, h: 400 }, { fill: k.blush })); br = { x: M, y: blockH + 450, w: W - 2 * M, h: H - blockH - 570 }; }
      els.push(...stack(only("body"), br, "top", h, b));
      const s: Style = { ...bodies(c.brand, "Manrope", 600), size: 27, color: flip ? k.white : k.mocha, lh: 1.2 };
      els.push(text("handle", c.brand.handle, { x: M, y: 1262, w: 560, h: 36 }, s), text("page", "{n}/{total}", { x: W - M - 200, y: 1262, w: 200, h: 36 }, s, "right"));
      return { bg: { color: k.white }, els };
    },
  },
  {
    id: "luxury", name: "Luxury Beauty", note: "A fine arch, centred Garamond, dark and blush slides.",
    build(c) {
      const k = c.brand.colors, dark = c.kind === "hook" || c.kind === "cta";
      const bg = dark ? k.mocha : c.index % 2 ? k.cream : k.blush, fg = dark ? k.blush : k.mocha;
      const h: Style = { ...heads(c.brand, "Cormorant Garamond", 600), size: c.kind === "hook" ? 142 : 124, color: fg, lh: 0.98, tracking: -1.5 };
      const b: Style = { ...bodies(c.brand, "Jost"), size: 45, color: fg, lh: 1.4 };
      const els: El[] = [];
      let r: Region = { x: 170, y: 330, w: W - 340, h: 800 };
      if (c.layout === "photo") {
        els.push(photo({ x: 290, y: 90, w: 500, h: 610 }, { fill: k.rose, arch: true }));
        r = { x: M, y: 750, w: W - 2 * M, h: 440 };
      } else {
        els.push(shape("arch", "arch", { x: 70, y: 70, w: W - 140, h: H - 140 }, { stroke: dark ? k.rose : k.mocha, strokeWidth: 3 }));
        if (c.kind === "cta" && c.brand.logoOnCta) { els.push(...logo(c, W / 2 - 95, 170, 190)); r = cut(r, 70); }
      }
      els.push(...stack(c, r, valign(c.layout, "middle"), h, b, { align: "center", gap: 48 }),
        text("handle", c.brand.handle, { x: 200, y: 1206, w: W - 400, h: 38 }, { ...bodies(c.brand, "Jost"), size: 29, color: fg, lh: 1.2 }, "center"));
      return { bg: { color: bg }, els };
    },
  },
  {
    id: "educational", name: "Educational Carousel", note: "Numbered worksheets with a progress bar. Made for step-by-step posts.",
    build(c) {
      const k = c.brand.colors, dark = c.kind === "hook" || c.kind === "cta";
      const els: El[] = [
        text("handle", c.brand.handle, { x: 100, y: 80, w: 600, h: 40 }, { ...bodies(c.brand, "Manrope", 600), size: 29, color: dark ? k.blush : k.mocha, lh: 1.2 }),
        shape("sheet", "rect", { x: 50, y: 170, w: W - 100, h: H - 220 }, { fill: dark ? k.blush : k.white, radius: 56 }),
        shape("track", "rect", { x: 120, y: 1212, w: 840, h: 14 }, { fill: dark ? k.white : k.blush, radius: 7 }),
        shape("bar", "rect", { x: 120, y: 1212, w: 840, h: 14 }, { fill: k.rose, radius: 7, progress: true }),
      ];
      let r: Region = { x: 120, y: 260, w: 840, h: 890 };
      if (c.layout === "photo") { els.push(photo({ x: 90, y: 210, w: W - 180, h: 440 }, { fill: k.rose, radius: 36 })); r = cut(r, 440); }
      if (c.kind === "value") {
        els.push(shape("badge", "ellipse", { x: 820, y: 80, w: 180, h: 180 }, { fill: k.mocha }),
          text("number", "{step}", { x: 820, y: 116, w: 180, h: 112 }, { ...heads(c.brand, "Bricolage Grotesque", 800), size: 92, color: k.blush, lh: 1.15 }, "center"));
        if (c.layout !== "photo") r = cut(r, 40);
      } else if (c.kind === "cta" && c.brand.logoOnCta && c.layout !== "photo") { els.push(...logo(c, 110, 240, 180)); r = cut(r, 210); }
      els.push(...stack(c, r, valign(c.layout, dark ? "middle" : "top"),
        { ...heads(c.brand, "Bricolage Grotesque", 800), size: c.kind === "hook" ? 128 : 108, color: k.mocha, lh: 1.02, tracking: -2.5 },
        { ...bodies(c.brand, "Manrope"), size: 49, color: k.mocha, lh: 1.42 }));
      return { bg: { color: dark ? k.mocha : k.blush }, els };
    },
  },
  {
    id: "textfocus", name: "Minimal Text Focus", note: "One thought per slide, nothing else on it.",
    build(c) {
      const k = c.brand.colors, end = c.kind === "cta";
      const bg = end ? k.mocha : c.kind === "hook" ? k.blush : k.cream, fg = end ? k.white : k.mocha;
      const els: El[] = [];
      let r: Region = { x: 120, y: 150, w: W - 240, h: 1000 };
      if (c.layout === "photo") { els.push(photo({ x: 360, y: 120, w: 360, h: 360 }, { fill: k.rose, radius: 180 })); r = cut(r, 390); }
      els.push(...stack(c, r, valign(c.layout, "middle"),
        { ...heads(c.brand, "Instrument Serif", 400), size: c.kind === "hook" ? 164 : 142, color: fg, lh: 1, tracking: -2 },
        { ...bodies(c.brand, "Instrument Sans"), size: 45, color: fg, lh: 1.42 }, { align: "center", gap: 60 }),
        text("page", "{n}", { x: W / 2 - 100, y: 1232, w: 200, h: 38 }, { ...bodies(c.brand, "Instrument Sans"), size: 28, color: fg, lh: 1.2 }, "center"));
      return { bg: { color: bg }, els };
    },
  },
  {
    id: "visual", name: "Visual Storytelling", note: "Half picture, half text, with circles that run on into the next slide.",
    build(c) {
      const k = c.brand.colors, mid = H / 2, R = 120;
      const up = c.layout === "top" || (c.layout === "auto" && c.index % 2 === 1);
      const dark = c.kind === "hook" || c.kind === "cta";
      const bg = dark ? k.mocha : k.white, fg = dark ? k.white : k.mocha;
      const els: El[] = [
        photo({ x: 0, y: up ? mid : 0, w: W, h: mid }, { fill: dark ? k.rose : k.blush }),
        // The same circle on both edges, so neighbouring slides always join up.
        shape("seamL", "ellipse", { x: -R, y: mid - R, w: 2 * R, h: 2 * R }, { fill: k.rose }),
        shape("seamR", "ellipse", { x: W - R, y: mid - R, w: 2 * R, h: 2 * R }, { fill: k.rose }),
      ];
      if (dark) for (const e of els.slice(1)) (e as ShapeEl).fill = k.blush;
      const r: Region = up ? { x: M, y: 150, w: W - 2 * M, h: 400 } : { x: M, y: mid + 140, w: W - 2 * M, h: 420 };
      els.push(...logo(c, W / 2 - 110, up ? mid + 220 : 220, 220));
      els.push(...stack(c, r, "top",
        { ...heads(c.brand, "Playfair Display", 700), size: c.kind === "hook" ? 104 : 84, color: fg, lh: 1.06, tracking: -1.5 },
        { ...bodies(c.brand, "Manrope"), size: 40, color: fg, lh: 1.42 }, { gap: 32 }),
        text("handle", c.brand.handle, { x: M, y: up ? 72 : 1270, w: 600, h: 34 }, { ...bodies(c.brand, "Manrope", 600), size: 26, color: fg, lh: 1.2 }));
      return { bg: { color: bg }, els };
    },
  },
];

export const templateById = (id: string) => TEMPLATES.find((t) => t.id === id) ?? TEMPLATES[0];

const roleText = (s: Slide, role: string) => (s.els.find((e) => e.role === role && e.type === "text") as TextEl | undefined)?.text ?? "";
export const copyOf = (s: Slide): SlideCopy => ({ kind: s.kind, headline: roleText(s, "headline"), body: roleText(s, "body") });

/** Builds a slide from its text. Needs fonts to be loaded (fontsReady). */
export function buildSlide(copy: SlideCopy, templateId: string, brand: BrandKit, ctx: SlideCtx, layout: Layout): Slide {
  return { id: uid(), kind: copy.kind, layout, ...templateById(templateId).build({ ...ctx, copy, kind: copy.kind, layout, brand }) };
}

export function buildSlides(copies: SlideCopy[], templateId: string, brand: BrandKit): Slide[] {
  let step = 0;
  return copies.map((c, index) => {
    if (c.kind === "value") step++;
    return buildSlide(c, templateId, brand, { index, total: copies.length, step }, brand.layout);
  });
}

/** Rebuilds a slide's design. Text, uploaded photos and the user's own elements are kept. */
export function restyle(slides: Slide[], i: number, templateId: string, brand: BrandKit, layout?: Layout): Slide {
  const old = slides[i];
  const src = old.els.find((e): e is ImageEl => e.role === "photo" && e.type === "image" && !!e.src);
  let lay = layout ?? old.layout;
  const make = () => buildSlide(copyOf(old), templateId, brand, ctxOf(slides, i), lay);
  let next = make();
  if (src && !layout && !next.els.some((e) => e.role === "photo")) { lay = "photo"; next = make(); }
  const els = next.els.map((e) => (e.role === "photo" && src ? { ...e, src: src.src, focusX: src.focusX, focusY: src.focusY, zoom: src.zoom } : e));
  const bg = old.bg.image ? { ...next.bg, image: old.bg.image, focusX: old.bg.focusX, focusY: old.bg.focusY, overlay: old.bg.overlay } : next.bg;
  return { ...next, id: old.id, bg, els: [...els, ...old.els.filter((e) => !e.role)] };
}

/** Writes new headline/body text into a slide and keeps the composition intact. */
export function setCopy(slides: Slide[], i: number, copy: Partial<Pick<SlideCopy, "headline" | "body">>, templateId: string, brand: BrandKit): Slide {
  const old = slides[i];
  const full = { ...copyOf(old), ...copy };
  const fresh = buildSlide(full, templateId, brand, ctxOf(slides, i), old.layout);
  const els = [...old.els];
  const grown: Record<string, number> = {};
  for (const role of ["headline", "body"] as const) {
    if (!(role in copy) && old.touched) continue;
    const at = els.findIndex((e) => e.role === role && e.type === "text");
    const f = fresh.els.find((e) => e.role === role) as TextEl | undefined;
    if (at < 0) { if (f && full[role]) els.push(f); continue; }
    const cur = els[at] as TextEl;
    if (!old.touched && f) els[at] = { ...cur, text: full[role], x: f.x, y: f.y, w: f.w, h: f.h, size: f.size };
    else {
      const next = growToFit({ ...cur, text: full[role] });
      grown[role] = next.h - cur.h;
      els[at] = next;
    }
  }
  // Hand-placed layout: a taller headline pushes the body down instead of covering it.
  if (old.touched && grown.headline) {
    const h = els.find((e) => e.role === "headline"), b = els.findIndex((e) => e.role === "body");
    if (h && b >= 0 && els[b].y > h.y) els[b] = { ...els[b], y: Math.max(h.y, Math.min(els[b].y + grown.headline, H - 60 - els[b].h)) };
  }
  return { ...old, els };
}

/** Box height follows the text until it reaches the slide's bottom margin; after that the text shrinks. */
export function growToFit(e: TextEl): TextEl {
  const room = Math.max(e.size, H - 50 - e.y);
  const need = fitText({ ...e, h: room }).height;
  return { ...e, h: Math.ceil(Math.min(room, need)) };
}
