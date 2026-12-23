"use client";
import { LoaderCircle, Sparkles } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { createProject } from "@/lib/create";
import { api, errorText, useBrand, useStatus } from "@/lib/hooks";
import { AUDIENCES, CONTENT_TYPES, CTAS, GOALS, LANGS, MAX_SLIDES, MIN_SLIDES, TONES } from "@/lib/options";
import { loadHandoff, sourceFrom, sourceWords, strategyUrl, toBrief, type Handoff } from "@/lib/strategy/handoff";
import { TEMPLATES } from "@/lib/templates";
import type { Brief, BrandKit, Extras, Lang, SlideCopy } from "@/lib/types";
import { TemplatePreview } from "./TemplatePreview";
import { Select, toast } from "./ui";

export function CreateForm() {
  const brand = useBrand(), source = sourceFrom(useSearchParams());
  const [handoff, setHandoff] = useState<Handoff | null | undefined>(source ? undefined : null);
  const type = source?.type, id = source?.id;
  useEffect(() => {
    if (!type || !id) return setHandoff(null);
    loadHandoff({ type, id }).catch(() => null).then((h) => { if (!h) toast("That idea no longer exists. You can still start from scratch.", true); setHandoff(h); });
  }, [type, id]);
  return brand && handoff !== undefined ? <Form key={id} brand={brand} handoff={handoff} /> : null;
}

function Form({ brand, handoff }: { brand: BrandKit; handoff: Handoff | null }) {
  const router = useRouter();
  const wanted = useSearchParams().get("template");
  const status = useStatus();
  const [busy, setBusy] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const given = handoff ? toBrief(handoff) : {};
  const [other, setOther] = useState((given.audience ?? []).filter((a) => !AUDIENCES.includes(a)).join(", "));
  const [templateId, setTemplate] = useState(TEMPLATES.some((t) => t.id === wanted) ? wanted! : brand.templateId);
  const [b, setB] = useState<Brief>({
    topic: "", audience: AUDIENCES, goal: GOALS[0], contentType: CONTENT_TYPES[0], tone: brand.tone, slides: 8,
    cta: brand.cta, customCta: brand.customCta, language: brand.language,
    ...given, ...(given.audience && { audience: given.audience.filter((a) => AUDIENCES.includes(a)) }),
  });
  const set = (p: Partial<Brief>) => setB((v) => ({ ...v, ...p }));
  // An unsent topic survives a reload, e.g. after switching apps on the phone.
  useEffect(() => { if (handoff) return; try { const t = localStorage.getItem("draft-topic"); if (t) setB((v) => ({ ...v, topic: v.topic || t })); } catch { /* storage blocked */ } }, [handoff]);
  useEffect(() => { if (handoff) return; try { localStorage.setItem("draft-topic", b.topic); } catch { /* storage blocked */ } }, [b.topic, handoff]);
  const audience = [...b.audience, ...other.split(",").map((s) => s.trim()).filter(Boolean)];
  const problem = b.topic.trim().length < 3 ? "Add a topic first." : !audience.length ? "Choose at least one audience." : b.cta === "Custom CTA" && !b.customCta?.trim() ? "Write your custom CTA." : "";

  useEffect(() => {
    if (!busy) return;
    const t = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [busy]);

  async function go(ai: boolean) {
    if (problem) return toast(problem, true);
    setSeconds(0);
    setBusy(true);
    const brief = { ...b, topic: b.topic.trim(), audience };
    try {
      const r = ai ? await api<{ demo: boolean; slides: SlideCopy[]; extras: Extras }>("/api/generate", brief) : null;
      const p = await createProject(brief, brand, templateId, r, handoff ? { source: handoff.source, caption: handoff.content.caption } : undefined);
      if (!handoff) try { localStorage.removeItem("draft-topic"); } catch { /* storage blocked */ }
      router.push(`/projects/${p.id}`);
    } catch (e) {
      toast(errorText(e), true);
      setBusy(false);
    }
  }

  return (
    <form onSubmit={(e) => { e.preventDefault(); go(true); }} className="max-w-[940px]">
      <h1 className={`text-4xl ${handoff ? "mb-3" : "mb-8"}`}>What is this carousel about?</h1>
      {handoff && <p className="mb-8 text-soft">Briefing taken from “{handoff.content.title}” in {sourceWords(handoff.source).place}. <Link href={strategyUrl(handoff.source)} className="underline underline-offset-4 text-mocha">{sourceWords(handoff.source).edit}</Link></p>}
      <fieldset disabled={busy} className="grid gap-8">
        <label className="block">
          <span className="label">Topic</span>
          <textarea className="field text-lg" rows={3} maxLength={1500} autoFocus value={b.topic} onChange={(e) => set({ topic: e.target.value })}
            placeholder="Warum PMU-Studios Anfragen verlieren, obwohl ihre Arbeit top ist" />
          <span className="hint">The more specific, the better the hook. Add notes or your own opinion if you like.</span>
        </label>

        {handoff && (
          <div className="grid sm:grid-cols-2 gap-5">
            <label className="block"><span className="label">Hook</span><textarea className="field" rows={2} maxLength={500} value={b.hook} onChange={(e) => set({ hook: e.target.value })} /><span className="hint">Becomes the headline of slide 1. Leave empty for a new one.</span></label>
            <label className="block"><span className="label">Key message</span><textarea className="field" rows={2} maxLength={1000} value={b.keyMessage} onChange={(e) => set({ keyMessage: e.target.value })} /></label>
          </div>
        )}

        <div role="group" aria-label="Target audience">
          <span className="label">Target audience</span>
          <div className="flex flex-wrap gap-2 items-center">
            {AUDIENCES.map((a) => (
              <button type="button" key={a} className="chip" aria-pressed={b.audience.includes(a)}
                onClick={() => set({ audience: b.audience.includes(a) ? b.audience.filter((x) => x !== a) : [...b.audience, a] })}>{a}</button>
            ))}
            <input className="field !w-52 !rounded-full" value={other} maxLength={190} onChange={(e) => setOther(e.target.value)} placeholder="Someone else" aria-label="Other audience" />
          </div>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          <Select label="Content goal" value={b.goal} options={GOALS} onChange={(goal) => set({ goal })} />
          <Select label="Content type" value={b.contentType} options={CONTENT_TYPES} onChange={(contentType) => set({ contentType })} />
          <Select label="Tone of voice" value={b.tone} options={TONES} onChange={(tone) => set({ tone })} />
          <Select label="CTA" value={b.cta} options={CTAS} onChange={(cta) => set({ cta })} />
          <Select label="Language" value={b.language} options={LANGS} onChange={(l) => set({ language: l as Lang })} />
          <label className="block">
            <span className="label">Number of slides: {b.slides}</span>
            <input type="range" min={MIN_SLIDES} max={MAX_SLIDES} value={b.slides} onChange={(e) => set({ slides: +e.target.value })} className="mt-2" />
          </label>
          {b.cta === "Custom CTA" && (
            <label className="block sm:col-span-2 lg:col-span-3">
              <span className="label">Custom CTA</span>
              <input className="field" maxLength={300} value={b.customCta} onChange={(e) => set({ customCta: e.target.value })} placeholder="Kommentier „Website“ und ich schick dir die Checkliste" />
            </label>
          )}
        </div>

        <div role="group" aria-label="Template">
          <span className="label">Template</span>
          <div className="grid grid-cols-4 md:grid-cols-8 gap-3">
            {TEMPLATES.map((t) => (
              <button type="button" key={t.id} onClick={() => setTemplate(t.id)} aria-pressed={t.id === templateId}
                className="self-start text-left text-[13px] leading-tight group">
                <span className="block mb-1.5 border border-line group-aria-pressed:outline-3 group-aria-pressed:outline-mocha group-aria-pressed:outline-offset-2">
                  <TemplatePreview id={t.id} brand={brand} width={110} />
                </span>
                {t.name}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" className="btn btn-main !min-h-12 !px-6 !text-base">
            {busy ? <LoaderCircle size={18} className="animate-spin" /> : <Sparkles size={18} />}
            {busy ? "Writing your carousel" : "Generate My Carousel"}
          </button>
          <button type="button" className="btn !min-h-12" onClick={() => go(false)}>Start without AI text</button>
          <span className="hint" aria-live="polite">
            {busy ? `${seconds} s. This can take a minute or two.` : status?.mode === "demo" ? "Demo mode: you’ll get sample texts that don’t follow your topic." : ""}
          </span>
        </div>
      </fieldset>
    </form>
  );
}
