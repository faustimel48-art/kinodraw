"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { useBrand, useStatus } from "@/lib/hooks";
import { CTAS, LANGS, TONES } from "@/lib/options";
import { store } from "@/lib/platform";
import { CATEGORIES, FORMATS, LENGTHS, REEL_AUDIENCES, REEL_GOALS, REEL_TEMPLATES } from "@/lib/reel/options";
import { createReel, runAi } from "@/lib/reel/store";
import type { Format, Idea, ReelBrief, SavedHook } from "@/lib/reel/types";
import { loadHandoff, sourceFrom, sourceWords, strategyUrl, toReelBrief, type Handoff } from "@/lib/strategy/handoff";
import type { BrandKit, Lang } from "@/lib/types";
import { Select, toast } from "../ui";
import { AiButton, asOptions, Chips, useBusy } from "./parts";

const CUSTOM = "Custom CTA";
export const brandCta = (b: BrandKit) => (b.cta === CUSTOM && b.customCta ? b.customCta : b.cta);
export const ideaBrief = (i: Idea, brand: BrandKit): ReelBrief => ({
  topic: i.title, hook: i.hook, notes: `Problem: ${i.problem}\nTakeaway: ${i.value}`, category: i.category, goal: i.goal, audience: [i.audience], tone: brand.tone,
  format: i.format, length: i.length, cta: i.cta, language: brand.language,
});

export function CreateReel() {
  const brand = useBrand(), q = useSearchParams();
  const [from, setFrom] = useState<Partial<ReelBrief> | null>(null);
  const [handoff, setHandoff] = useState<Handoff | null>(null);
  const source = sourceFrom(q), type = source?.type, id = source?.id;
  const idea = q.get("idea"), hook = q.get("hook"), template = q.get("template");
  useEffect(() => {
    if (!brand) return;
    (async () => {
      if (type && id) {
        const h = await loadHandoff({ type, id }).catch(() => null);
        if (!h) toast("That idea no longer exists. You can still start from scratch.", true);
        setHandoff(h);
        return h ? toReelBrief(h) : {};
      }
      if (idea) { const i = await store.get<Idea>("ideas", idea); return i ? ideaBrief(i, brand) : {}; }
      if (hook) { const h = await store.get<SavedHook>("hooks", hook); return h ? { topic: h.topic || h.text, hook: h.text } : {}; }
      const t = REEL_TEMPLATES.find((x) => x.id === template);
      return t ? { category: t.category, goal: t.goal, format: t.format, length: t.length, notes: t.structure } : {};
    })().then(setFrom);
  }, [brand, idea, hook, template, type, id]);
  return brand && from ? <Form brand={brand} from={from} handoff={handoff} example={REEL_TEMPLATES.find((x) => x.id === template)?.example} /> : null;
}

function Form({ brand, from, handoff, example }: { brand: BrandKit; from: Partial<ReelBrief>; handoff: Handoff | null; example?: string }) {
  const router = useRouter(), status = useStatus(), { busy, run } = useBusy();
  const [seconds, setSeconds] = useState(0);
  const [b, setB] = useState<ReelBrief>({
    topic: "", category: CATEGORIES[0], goal: REEL_GOALS[0], audience: REEL_AUDIENCES, tone: brand.tone, format: "talking", length: 30, cta: brandCta(brand), language: brand.language, hook: "", notes: "", ...from,
  });
  const [custom, setCustom] = useState(!CTAS.includes(b.cta));
  const set = (p: Partial<ReelBrief>) => setB((v) => ({ ...v, ...p }));
  // An unsent topic survives a reload, e.g. after switching apps on the phone.
  useEffect(() => { if (from.topic) return; try { const t = localStorage.getItem("draft-reel"); if (t) setB((v) => ({ ...v, topic: v.topic || t })); } catch { /* storage blocked */ } }, [from.topic]);
  useEffect(() => { if (from.topic) return; try { localStorage.setItem("draft-reel", b.topic); } catch { /* storage blocked */ } }, [b.topic, from.topic]);
  useEffect(() => {
    if (!busy) return;
    setSeconds(0);
    const t = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [busy]);

  const audiences = [...new Set([...REEL_AUDIENCES, ...(from.audience ?? [])])];
  const problem = b.topic.trim().length < 3 ? "Add a topic first." : !b.audience.length ? "Choose at least one audience." : !b.cta.trim() ? "Write your call to action." : "";
  const go = (ai: boolean) => {
    if (problem) return toast(problem, true);
    run(ai ? "ai" : "empty", async () => {
      const brief: ReelBrief = { ...b, topic: b.topic.trim(), hook: b.hook?.trim() || undefined, notes: b.notes?.trim() || undefined };
      const r = await createReel(brief, ai ? await runAi("reel", { brief }) : null, handoff ? { source: handoff.source, caption: handoff.content.caption, date: handoff.date } : undefined);
      if (!from.topic) try { localStorage.removeItem("draft-reel"); } catch { /* storage blocked */ }
      router.push(`/reels/p/${r.id}`);
    });
  };

  return (
    <form onSubmit={(e) => { e.preventDefault(); go(true); }} className="max-w-[940px]">
      <h1 className={`text-4xl ${handoff ? "mb-3" : "mb-8"}`}>What is this reel about?</h1>
      {handoff && <p className="mb-8 text-soft">Briefing taken from “{handoff.content.title}” in {sourceWords(handoff.source).place}. <Link href={strategyUrl(handoff.source)} className="underline underline-offset-4 text-mocha">{sourceWords(handoff.source).edit}</Link></p>}
      <fieldset disabled={!!busy} className="grid gap-8">
        <label className="block">
          <span className="label">Topic</span>
          <textarea className="field text-lg" rows={3} maxLength={1500} value={b.topic} onChange={(e) => set({ topic: e.target.value })} placeholder={example ?? "Warum Preise auf die Website gehören"} />
          <span className="hint">One thought is enough. Add your own opinion and the script sounds more like you.</span>
        </label>

        <div role="radiogroup" aria-label="Format">
          <span className="label">Format</span>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
            {FORMATS.map((f) => (
              <button type="button" role="radio" key={f.id} aria-checked={b.format === f.id} aria-label={f.label} onClick={() => set({ format: f.id as Format })}
                className="group text-left rounded-lg border border-line p-3 hover:bg-cream aria-checked:bg-mocha aria-checked:text-white aria-checked:border-mocha">
                <span className="font-semibold block">{f.label}</span><span className="text-[13.5px] leading-snug block text-soft group-aria-checked:text-blush">{f.hint}</span>
              </button>
            ))}
          </div>
        </div>

        <div><span className="label">Length in seconds</span><Chips label="Length in seconds" options={asOptions(LENGTHS)} value={[String(b.length)]} onChange={(v) => set({ length: +v })} /></div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          <Select label="Category" value={b.category} options={CATEGORIES} onChange={(category) => set({ category })} />
          <Select label="Content goal" value={b.goal} options={[...new Set([...REEL_GOALS, b.goal])]} onChange={(goal) => set({ goal })} />
          <Select label="Tone of voice" value={b.tone} options={TONES} onChange={(tone) => set({ tone })} />
          <Select label="CTA" value={custom ? CUSTOM : b.cta} options={CTAS} onChange={(c) => { setCustom(c === CUSTOM); set({ cta: c === CUSTOM ? "" : c }); }} />
          <Select label="Language" value={b.language} options={LANGS} onChange={(l) => set({ language: l as Lang })} />
          {custom && <label className="block sm:col-span-2 lg:col-span-3"><span className="label">Your CTA</span><input className="field" maxLength={300} value={b.cta} onChange={(e) => set({ cta: e.target.value })} placeholder="Schreib mir „Website“ per DM" /></label>}
        </div>

        <div><span className="label">Target audience</span><Chips label="Target audience" options={asOptions(audiences)} value={b.audience} onChange={(a) => set({ audience: b.audience.includes(a) ? b.audience.filter((x) => x !== a) : [...b.audience, a] })} /></div>

        <details open={!!(b.hook || b.notes)}>
          <summary className="cursor-pointer font-semibold text-sm">Hook and notes, optional</summary>
          <div className="grid gap-4 mt-3">
            <label className="block"><span className="label">Hook to start with</span><input className="field" maxLength={300} value={b.hook} onChange={(e) => set({ hook: e.target.value })} /></label>
            <label className="block"><span className="label">Notes and structure</span><textarea className="field" rows={3} maxLength={2000} value={b.notes} onChange={(e) => set({ notes: e.target.value })} /></label>
          </div>
        </details>

        <div className="flex flex-wrap items-center gap-3">
          <AiButton name="ai" busy={busy} main onClick={() => go(true)}>{busy === "ai" ? "Writing your reel" : "Generate My Reel"}</AiButton>
          <button type="button" className="btn" onClick={() => go(false)}>Start without AI text</button>
          <span className="hint" aria-live="polite">{busy ? `${seconds} s. This can take a minute or two.` : status?.mode === "demo" ? "Demo mode: you’ll get sample texts that don’t follow your topic." : ""}</span>
        </div>
      </fieldset>
    </form>
  );
}
