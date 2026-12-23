"use client";
import { useEffect, useMemo, useState } from "react";
import { TemplateStrip } from "@/components/TemplatePreview";
import { FileButton, Select, toast } from "@/components/ui";
import { FONT_PAIRS } from "@/lib/fonts";
import { errorText } from "@/lib/hooks";
import { CTAS, DEFAULT_BRAND, LANGS, LAYOUTS, TONES } from "@/lib/options";
import { addAsset, getBrand, loadImage, saveBrand } from "@/lib/storage";
import { TEMPLATES } from "@/lib/templates";
import type { BrandKit, Lang, Layout } from "@/lib/types";

const COLOR_NAMES: Record<keyof BrandKit["colors"], string> = { blush: "Soft Blush", rose: "Dusty Rose", mocha: "Deep Mocha", white: "White", cream: "Cream" };

export default function Page() {
  const [saved, setSaved] = useState<BrandKit | null>(null);
  const [b, setB] = useState<BrandKit | null>(null);
  const [logo, setLogo] = useState("");
  useEffect(() => { getBrand().then((x) => { setSaved(x); setB(x); }); }, []);
  const src = b?.logo;
  useEffect(() => { if (src) loadImage(src).then((i) => setLogo(i?.src ?? "")); }, [src]);
  const dirty = useMemo(() => JSON.stringify(saved) !== JSON.stringify(b), [saved, b]);
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    addEventListener("beforeunload", warn);
    return () => removeEventListener("beforeunload", warn);
  }, [dirty]);
  if (!b) return null;
  const set = (p: Partial<BrandKit>) => setB({ ...b, ...p });
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4 mb-9">
        <div>
          <h1 className="text-4xl mb-2">Brand Kit</h1>
          <p className="text-soft max-w-[62ch]">Every new carousel starts with these settings. Finished carousels keep their look until you press “Apply Brand Kit” in the editor.</p>
        </div>
        <div className="flex gap-2">
          <button className="btn" onClick={() => setB(DEFAULT_BRAND)}>Restore defaults</button>
          <button className="btn btn-main" disabled={!dirty} onClick={async () => { await saveBrand(b); setSaved(b); toast("Brand Kit saved"); }}>Save Brand Kit</button>
        </div>
      </div>

      <div className="shadow-slide mb-10 w-fit max-w-full"><TemplateStrip id={b.templateId} brand={b} height={270} /></div>

      <div className="grid lg:grid-cols-2 gap-x-14 gap-y-10">
        <section>
          <h2 className="text-2xl mb-4">Colours</h2>
          <div className="grid gap-3">
            {(Object.keys(COLOR_NAMES) as (keyof BrandKit["colors"])[]).map((k) => (
              <label key={k} className="flex items-center gap-4">
                <input type="color" value={b.colors[k]} onChange={(e) => set({ colors: { ...b.colors, [k]: e.target.value } })} className="w-12 h-10 bg-transparent" />
                <span className="flex-1">{COLOR_NAMES[k]}</span><span className="text-soft uppercase">{b.colors[k]}</span>
              </label>
            ))}
          </div>
        </section>
        <section>
          <h2 className="text-2xl mb-4">Logo and handle</h2>
          <div className="flex items-center gap-5 mb-5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {logo && <img src={logo} alt="Your logo" className="w-28 h-28 object-cover rounded-full border border-line" />}
            <div className="grid gap-2 justify-items-start">
              <FileButton onFile={async (f) => { try { set({ logo: await addAsset(f) }); } catch (e) { toast(errorText(e), true); } }}>Replace logo</FileButton>
              <label className="flex items-center gap-2"><input type="checkbox" checked={b.logoOnCta} onChange={(e) => set({ logoOnCta: e.target.checked })} />Show logo on the last slide</label>
            </div>
          </div>
          <label className="block"><span className="label">Instagram handle on slides</span><input className="field" maxLength={40} value={b.handle} onChange={(e) => set({ handle: e.target.value })} /></label>
        </section>
        <section className="grid gap-4 content-start">
          <h2 className="text-2xl">Design</h2>
          <Select label="Default template" value={b.templateId} options={TEMPLATES.map((t) => ({ id: t.id, label: t.name }))} onChange={(templateId) => set({ templateId })} />
          <Select label="Font combination" value={b.fontPair} options={FONT_PAIRS} onChange={(fontPair) => set({ fontPair })} />
          <Select label="Preferred layout" value={b.layout} options={LAYOUTS} onChange={(l) => set({ layout: l as Layout })} />
        </section>
        <section className="grid gap-4 content-start">
          <h2 className="text-2xl">Voice</h2>
          <Select label="Default tone" value={b.tone} options={TONES} onChange={(tone) => set({ tone })} />
          <Select label="Default CTA" value={b.cta} options={CTAS} onChange={(cta) => set({ cta })} />
          {b.cta === "Custom CTA" && <label className="block"><span className="label">Custom CTA</span><input className="field" maxLength={300} value={b.customCta} onChange={(e) => set({ customCta: e.target.value })} /></label>}
          <label className="block"><span className="label">Brand positioning</span><textarea className="field" rows={6} maxLength={3000} value={b.positioning} onChange={(e) => set({ positioning: e.target.value })} /><span className="hint">Who you are, for whom, and what you want to be known for. The Content Strategy planner uses it for every suggestion.</span></label>
          <Select label="Default language" value={b.language} options={LANGS} onChange={(l) => set({ language: l as Lang })} />
          <label className="block"><span className="label">Your voice in your own words</span><textarea className="field" rows={4} maxLength={3000} value={b.voice} onChange={(e) => set({ voice: e.target.value })} placeholder="Words you love, words you never use, how you talk to clients" /><span className="hint">Used by Hook &amp; Ideas for ideas, hooks and the assistant.</span></label>
        </section>
      </div>
    </>
  );
}
