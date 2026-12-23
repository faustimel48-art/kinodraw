"use client";
import { AlignCenter, AlignLeft, AlignRight, ArrowDownToLine, ArrowUpToLine, Circle, Copy, LoaderCircle, Minus, Square, Trash2, Type } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { addEl, currentSlide, duplicateEl, edit, editSlide, editSlides, flush, patchEl, removeEl, reorderEl, useEditor } from "@/lib/editor";
import { FONTS, nearestWeight } from "@/lib/fonts";
import { api, errorText } from "@/lib/hooks";
import { LAYOUTS, REGEN_PRESETS } from "@/lib/options";
import { ctxOf, fitText, resolveText } from "@/lib/render";
import { addAsset, assetInUse, deleteAsset, getBrand, listAssets, type Asset } from "@/lib/storage";
import { copyOf, restyle, setCopy, TEMPLATES } from "@/lib/templates";
import { H, uid, W, type BrandKit, type El, type ImageEl, type Layout, type ShapeEl, type TextEl } from "@/lib/types";
import { TemplatePreview } from "../TemplatePreview";
import { ColorField, FileButton, Range, Select, toast } from "../ui";

const useCur = () => useEditor((s) => s.project!.slides[s.index]);
const useSwatches = () => Object.values(useEditor((s) => s.brand!.colors));
const useSelected = () => useEditor((s) => s.project!.slides[s.index].els.find((e) => e.id === s.selected));

export function ElActions({ el }: { el: El }) {
  return (
    <div className="flex justify-between border-t border-line pt-3">
      <button className="btn btn-icon" title="Bring to front" aria-label="Bring to front" onClick={() => reorderEl(el.id, "front")}><ArrowUpToLine size={17} /></button>
      <button className="btn btn-icon" title="Send to back" aria-label="Send to back" onClick={() => reorderEl(el.id, "back")}><ArrowDownToLine size={17} /></button>
      <button className="btn btn-icon" title="Duplicate element" aria-label="Duplicate element" onClick={() => duplicateEl(el.id)}><Copy size={17} /></button>
      <button className="btn btn-icon" title="Delete element" aria-label="Delete element" onClick={() => removeEl(el.id)}><Trash2 size={17} /></button>
    </div>
  );
}

export function DesignPanel() {
  const slide = useCur(), swatches = useSwatches();
  const templateId = useEditor((s) => s.project!.templateId), brand = useEditor((s) => s.brand!), index = useEditor((s) => s.index);

  function applyAll(id: string, b: BrandKit) {
    useEditor.setState({ brand: b, selected: null });
    const { project } = useEditor.getState();
    const slides = project!.slides.map((_, i) => restyle(project!.slides, i, id, b));
    // Template and slides change together, as one undo step.
    edit((p) => ({ ...p, templateId: id, slides }));
  }

  return (
    <div className="grid gap-6">
      <div>
        <span className="label">Template for all slides</span>
        <div className="grid grid-cols-3 gap-2.5">
          {TEMPLATES.map((t) => (
            <button key={t.id} onClick={() => applyAll(t.id, brand)} aria-pressed={t.id === templateId} className="self-start text-left text-xs leading-tight group">
              <span className="block mb-1 border border-line group-aria-pressed:outline-2 group-aria-pressed:outline-mocha group-aria-pressed:outline-offset-2"><TemplatePreview id={t.id} brand={brand} width={84} /></span>{t.name}
            </button>
          ))}
        </div>
        <button className="btn w-full mt-4" onClick={async () => { applyAll(templateId, await getBrand()); toast("Brand Kit applied to all slides"); }}>Apply Brand Kit</button>
        <p className="hint mt-2">Your texts, photos and added elements stay. Manual positioning of template text is reset.</p>
      </div>
      <Select label="Layout of this slide" value={slide.layout} options={LAYOUTS} onChange={(l) => { editSlides((ss) => ss.map((s, i) => (i === index ? restyle(ss, i, templateId, brand, l as Layout) : s))); }} />
      <ColorField label="Background colour" value={slide.bg.color} swatches={swatches} onChange={(color) => editSlide((s) => ({ ...s, bg: { ...s.bg, color } }), "bg")} />
      <button className="btn" onClick={() => editSlides((ss) => ss.map((s) => ({ ...s, bg: { ...s.bg, color: slide.bg.color } })))}>Use this background on all slides</button>
    </div>
  );
}

export function TextPanel({ inputRef }: { inputRef: React.RefObject<HTMLTextAreaElement | null> }) {
  const slides = useEditor((s) => s.project!.slides), index = useEditor((s) => s.index);
  const templateId = useEditor((s) => s.project!.templateId), brand = useEditor((s) => s.brand!);
  const slide = slides[index], copy = copyOf(slide), sel = useSelected(), swatches = useSwatches();
  const el = sel?.type === "text" ? sel : null;
  const write = (k: "headline" | "body", v: string) => editSlides((ss) => ss.map((s, i) => (i === index ? setCopy(ss, i, { [k]: v }, templateId, brand) : s)), `copy:${slide.id}:${k}`);
  const add = () => addEl({ id: uid(), type: "text", text: "New text", x: 190, y: 600, w: 700, h: 80, font: "Instrument Sans", size: 60, weight: 600, color: slide.bg.color.toLowerCase() === brand.colors.mocha.toLowerCase() ? brand.colors.white : brand.colors.mocha, align: "left", lineHeight: 1.2 });

  if (!el)
    return (
      <div className="grid gap-5">
        <label><span className="label">Headline</span><textarea className="field" rows={3} value={copy.headline} onChange={(e) => write("headline", e.target.value)} /></label>
        <label><span className="label">Text</span><textarea className="field" rows={6} value={copy.body} onChange={(e) => write("body", e.target.value)} /></label>
        <button className="btn" onClick={add}><Type size={17} />Add text box</button>
        <p className="hint">Click a text on the slide to change its font, size and colour.</p>
      </div>
    );

  const p = (patch: Partial<TextEl>, key?: string) => patchEl(el.id, patch, key);
  const f = FONTS.find((x) => x.name === el.font) ?? FONTS[0];
  const shown = fitText({ ...el, text: resolveText(el.text, ctxOf(slides, index)) }).size;
  const role = el.role === "headline" || el.role === "body" ? el.role : null;
  return (
    <div className="grid gap-5">
      <label><span className="label">{role === "headline" ? "Headline" : "Text"}</span>
        <textarea ref={inputRef} className="field" rows={5} value={el.text} onChange={(e) => (role ? write(role, e.target.value) : p({ text: e.target.value }, "text"))} /></label>
      {/\{(n|nn|total|step)\}/.test(el.text) && <p className="hint -mt-3">{"{n}"}, {"{total}"} and {"{step}"} are replaced by the right numbers and update when you reorder slides.</p>}
      <Select label="Font" value={el.font} options={FONTS.map((x) => x.name)} onChange={(font) => p({ font, weight: nearestWeight(font, el.weight), italic: el.italic && FONTS.find((x) => x.name === font)!.italic })} />
      <div className="flex gap-2 items-end">
        <div className="flex-1"><Select label="Weight" value={String(el.weight)} options={f.weights.map(String)} onChange={(w) => p({ weight: +w })} /></div>
        <button className="chip" aria-pressed={!!el.italic} disabled={!f.italic} onClick={() => p({ italic: !el.italic })}><em>Italic</em></button>
      </div>
      <div>
        <Range label="Size" value={el.size} min={18} max={320} suffix=" px" onChange={(size) => p({ size }, "size")} />
        {shown < el.size && <p className="hint">Shown at {shown} px so that nothing is cut off. Widen the box for larger text.</p>}
      </div>
      <Range label="Line height" value={el.lineHeight} min={0.8} max={2} step={0.02} onChange={(lineHeight) => p({ lineHeight }, "lh")} />
      <Range label="Letter spacing" value={el.tracking ?? 0} min={-8} max={20} step={0.5} suffix=" %" onChange={(tracking) => p({ tracking }, "tr")} />
      <div role="group" aria-label="Alignment" className="flex gap-2">
        {([["left", AlignLeft], ["center", AlignCenter], ["right", AlignRight]] as const).map(([a, I]) => (
          <button key={a} className="chip" aria-label={`Align ${a}`} aria-pressed={el.align === a} onClick={() => p({ align: a })}><I size={17} /></button>
        ))}
      </div>
      <ColorField label="Text colour" value={el.color} swatches={swatches} onChange={(color) => p({ color }, "color")} />
      <ElActions el={el} />
    </div>
  );
}

function FocusControls({ x, y, onChange }: { x?: number; y?: number; onChange: (p: { focusX?: number; focusY?: number }) => void }) {
  return (
    <>
      <Range label="Position left/right" value={Math.round((x ?? 0.5) * 100)} min={0} max={100} suffix=" %" onChange={(v) => onChange({ focusX: v / 100 })} />
      <Range label="Position up/down" value={Math.round((y ?? 0.5) * 100)} min={0} max={100} suffix=" %" onChange={(v) => onChange({ focusY: v / 100 })} />
    </>
  );
}

/** Puts an uploaded picture where it makes most sense: selected image, empty photo area, or a new element. */
export function placeImage(src: string) {
  const s = currentSlide()!, id = useEditor.getState().selected;
  const target = s.els.find((e) => e.id === id && e.type === "image") ?? s.els.find((e) => e.type === "image" && e.role === "photo" && !e.src);
  if (target) { patchEl(target.id, { src, focusX: 0.5, focusY: 0.5, zoom: 1 }); useEditor.setState({ selected: target.id }); }
  else addEl({ id: uid(), type: "image", src, x: 240, y: 375, w: 600, h: 600 });
}

export function ImagesPanel() {
  const slide = useCur(), sel = useSelected();
  const el = sel?.type === "image" ? sel : null;
  const [assets, setAssets] = useState<Asset[]>([]);
  const load = useCallback(() => { listAssets().then(setAssets); }, []);
  useEffect(load, [load]);
  const upload = async (f: File, use: (src: string) => void) => { try { use(await addAsset(f)); load(); } catch (e) { toast(errorText(e), true); } };
  const setBg = (image?: string) => editSlide((s) => ({ ...s, bg: { ...s.bg, image, overlay: s.bg.overlay ?? 0.5, focusX: 0.5, focusY: 0.5 } }));
  const p = (patch: Partial<ImageEl>, key?: string) => patchEl(el!.id, patch, key);
  return (
    <div className="grid gap-6">
      {el && (
        <div className="grid gap-4">
          <FileButton onFile={(f) => upload(f, (src) => p({ src }))}>{el.src ? "Replace image" : "Add photo here"}</FileButton>
          {el.src && <>
            <FocusControls x={el.focusX} y={el.focusY} onChange={(v) => p(v, "focus")} />
            <Range label="Zoom" value={el.zoom ?? 1} min={1} max={4} step={0.05} suffix="×" onChange={(zoom) => p({ zoom }, "zoom")} />
          </>}
          {!el.arch && <Range label="Rounded corners" value={Math.min(el.radius ?? 0, 540)} min={0} max={Math.round(Math.min(el.w, el.h) / 2)} suffix=" px" onChange={(radius) => p({ radius }, "radius")} />}
          <Range label="Opacity" value={Math.round((el.opacity ?? 1) * 100)} min={5} max={100} suffix=" %" onChange={(v) => p({ opacity: v / 100 }, "op")} />
          <ElActions el={el} />
        </div>
      )}
      {!el && <FileButton className="btn btn-main" onFile={(f) => upload(f, placeImage)}>Upload image</FileButton>}
      <div className="grid gap-4">
        <div className="flex gap-2">
          <FileButton className="btn flex-1" onFile={(f) => upload(f, setBg)}>{slide.bg.image ? "Replace background" : "Background image"}</FileButton>
          {slide.bg.image && <button className="btn" onClick={() => setBg(undefined)}>Remove</button>}
        </div>
        {slide.bg.image && !el && <>
          <Range label="Colour overlay" value={Math.round((slide.bg.overlay ?? 0.5) * 100)} min={0} max={95} suffix=" %" onChange={(v) => editSlide((s) => ({ ...s, bg: { ...s.bg, overlay: v / 100 } }), "ov")} />
          <FocusControls x={slide.bg.focusX} y={slide.bg.focusY} onChange={(v) => editSlide((s) => ({ ...s, bg: { ...s.bg, ...v } }), "bgfocus")} />
        </>}
      </div>
      {assets.length > 0 && (
        <div>
          <span className="label">Your uploads</span>
          <div className="grid grid-cols-3 gap-2">
            {assets.map((a) => (
              <div key={a.id} className="relative group">
                <button className="block w-full aspect-square border border-line overflow-hidden" aria-label={`Use ${a.name}`} title={a.name} onClick={() => placeImage(`asset:${a.id}`)}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={a.data} alt="" className="w-full h-full object-cover" />
                </button>
                <button className="absolute top-1 right-1 rounded bg-white p-1 opacity-0 group-hover:opacity-100 focus:opacity-100" aria-label={`Delete ${a.name}`} onClick={async () => {
                  await flush();
                  if (await assetInUse(a.id)) return toast("This image is still used in a project, so it can’t be deleted.", true);
                  await deleteAsset(a.id); load();
                }}><Trash2 size={13} /></button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export function ElementsPanel() {
  const sel = useSelected(), swatches = useSwatches(), brand = useEditor((s) => s.brand!);
  const el = sel?.type === "shape" ? sel : null;
  const add = (shape: ShapeEl["shape"], w: number, h: number, x: Partial<ShapeEl> = {}) => addEl({ id: uid(), type: "shape", shape, x: (W - w) / 2, y: (H - h) / 2, w, h, fill: brand.colors.rose, ...x });
  const p = (patch: Partial<ShapeEl>, key?: string) => patchEl(el!.id, patch, key);
  return (
    <div className="grid gap-6">
      <div className="grid grid-cols-2 gap-2">
        <button className="btn" onClick={() => add("rect", 400, 300)}><Square size={16} />Rectangle</button>
        <button className="btn" onClick={() => add("ellipse", 320, 320)}><Circle size={16} />Circle</button>
        <button className="btn" onClick={() => add("line", 600, 6)}><Minus size={16} />Line</button>
        <button className="btn" onClick={() => add("arch", 360, 480)}><span className="w-3 h-4 rounded-t-full border-2 border-current" />Arch</button>
        <button className="btn" onClick={() => add("rect", 460, 110, { radius: 55 })}><span className="w-5 h-2.5 rounded-full border-2 border-current" />Pill</button>
        <button className="btn" disabled={!brand.logo} onClick={() => addEl({ id: uid(), type: "image", src: brand.logo, x: 440, y: 575, w: 200, h: 200, radius: 100 })}>Logo</button>
      </div>
      {el ? (
        <div className="grid gap-5">
          <ColorField label="Fill" value={el.fill ?? "#ffffff"} swatches={swatches} onChange={(fill) => p({ fill }, "fill")} />
          <div className="flex gap-2">
            <button className="chip" aria-pressed={!el.fill} onClick={() => p(el.fill ? { fill: undefined, stroke: el.stroke ?? el.fill, strokeWidth: el.strokeWidth || 4 } : { fill: el.stroke ?? brand.colors.rose })}>Outline only</button>
            {el.stroke && el.fill && <button className="chip" onClick={() => p({ stroke: undefined })}>Remove outline</button>}
          </div>
          <ColorField label="Outline" value={el.stroke ?? "#493a34"} swatches={swatches} onChange={(stroke) => p({ stroke, strokeWidth: el.strokeWidth || 4 }, "stroke")} />
          {el.stroke && <Range label="Outline width" value={el.strokeWidth ?? 2} min={1} max={40} suffix=" px" onChange={(strokeWidth) => p({ strokeWidth }, "sw")} />}
          {(el.shape === "rect" || el.shape === "line") && <Range label="Rounded corners" value={el.radius ?? 0} min={0} max={Math.round(Math.min(el.w, el.h) / 2)} suffix=" px" onChange={(radius) => p({ radius }, "radius")} />}
          <Range label="Opacity" value={Math.round((el.opacity ?? 1) * 100)} min={5} max={100} suffix=" %" onChange={(v) => p({ opacity: v / 100 }, "op")} />
          <ElActions el={el} />
        </div>
      ) : <p className="hint">Click a shape on the slide to change it.</p>}
    </div>
  );
}

export function AiPanel() {
  const [busy, setBusy] = useState("");
  const [own, setOwn] = useState("");
  const index = useEditor((s) => s.index);
  async function run(instruction: string) {
    const { project } = useEditor.getState();
    const id = project!.slides[index].id;
    setBusy(instruction);
    try {
      const r = await api<{ headline: string; body: string; demo: boolean }>("/api/regenerate", { brief: project!.brief, slides: project!.slides.map(copyOf), index, instruction });
      // Applied to the current state by id, so edits made while waiting are kept.
      editSlides((ss) => {
        const i = ss.findIndex((s) => s.id === id), { project: now, brand } = useEditor.getState();
        return i < 0 ? ss : ss.map((s, j) => (j === i ? setCopy(ss, i, { headline: r.headline, body: r.body }, now!.templateId, brand!) : s));
      });
      toast(r.demo ? "Demo: sample text inserted" : `Slide ${index + 1} rewritten`);
    } catch (e) { toast(errorText(e), true); }
    setBusy("");
  }
  return (
    <div className="grid gap-5">
      <div>
        <span className="label">Rewrite slide {index + 1}</span>
        <p className="hint">Only this slide changes. Undo brings the old text back.</p>
      </div>
      <div className="grid gap-2">
        {REGEN_PRESETS.map((r) => (
          <button key={r} className="btn !justify-start" disabled={!!busy} onClick={() => run(r)}>{busy === r && <LoaderCircle size={16} className="animate-spin" />}{r}</button>
        ))}
      </div>
      <form className="grid gap-2" onSubmit={(e) => { e.preventDefault(); if (own.trim()) run(own.trim()); }}>
        <label><span className="label">Your own instruction</span><textarea className="field" rows={3} maxLength={600} value={own} onChange={(e) => setOwn(e.target.value)} placeholder="Nimm ein Beispiel aus dem Lash-Studio" /></label>
        <button className="btn btn-main" disabled={!!busy || !own.trim()}>{busy && busy === own.trim() ? <LoaderCircle size={16} className="animate-spin" /> : null}Rewrite slide</button>
      </form>
    </div>
  );
}
