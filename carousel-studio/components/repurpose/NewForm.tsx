"use client";
import { FileUp, LoaderCircle, Sparkles } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Select, toast } from "@/components/ui";
import { markSent } from "@/lib/hooks-ideas/store";
import { errorText, useBrand, useStatus } from "@/lib/hooks";
import { GOALS, LANGS } from "@/lib/options";
import { ACCEPT, readDocument } from "@/lib/repurpose/document";
import { FORMATS } from "@/lib/repurpose/formats";
import { AUDIENCES, MAX_SOURCE, OBJECTIVES, SOURCES, TONES } from "@/lib/repurpose/options";
import { listSources, loadSource } from "@/lib/repurpose/sources";
import { createRepurpose, generate, planner } from "@/lib/repurpose/store";
import type { FormatId, RepurposeBrief, Source, SourceKind } from "@/lib/repurpose/types";
import type { Pillar } from "@/lib/strategy/types";
import type { BrandKit, Lang } from "@/lib/types";
import { ICON } from "./shared";

const DRAFT = "draft-repurpose";
const toggle = <T,>(l: T[], x: T) => (l.includes(x) ? l.filter((y) => y !== x) : [...l, x]);

export function NewForm() {
  const brand = useBrand();
  return brand ? <Form brand={brand} /> : null;
}

function Form({ brand }: { brand: BrandKit }) {
  const router = useRouter(), from = useSearchParams().get("from"), status = useStatus();
  const [busy, setBusy] = useState(false), [reading, setReading] = useState(false);
  const [source, setSource] = useState<Source>({ kind: "text", text: "" });
  const [ref, setRef] = useState("");
  const [title, setTitle] = useState(""), [other, setOther] = useState("");
  const [b, setB] = useState<RepurposeBrief>({ topic: "", audience: AUDIENCES, objective: OBJECTIVES[0], tone: TONES.includes(brand.tone) ? brand.tone : TONES[0], keywords: "", cta: "", language: brand.language });
  const [formats, setFormats] = useState<FormatId[]>(["carousel", "reel"]);
  const [pillars, setPillars] = useState<Pillar[]>([]), [pillarId, setPillar] = useState(""), [goal, setGoal] = useState("");
  const [choices, setChoices] = useState<Awaited<ReturnType<typeof listSources>> | null>(null);
  const file = useRef<HTMLInputElement>(null);
  const set = (p: Partial<RepurposeBrief>) => setB((v) => ({ ...v, ...p }));
  const kind = SOURCES.find((s) => s.id === source.kind)!;
  const audience = [...b.audience, ...other.split(",").map((s) => s.trim()).filter(Boolean)].slice(0, 12);

  async function load(r: string) {
    setRef(r);
    if (!r) return;
    const x = await loadSource(r).catch(() => null);
    if (!x) return toast("That content isn’t there any more.", true);
    setSource({ ...x.source, text: x.source.text.slice(0, MAX_SOURCE) });
    setTitle(r.startsWith("repurpose:") ? "" : x.title);
    set(x.brief);
    if (x.pillarId) setPillar(x.pillarId);
    if (x.goal) setGoal(x.goal);
  }
  useEffect(() => {
    planner().then((s) => setPillars(s.pillars));
    listSources().then(setChoices, () => setChoices({ projects: [], themes: [] }));
    if (from) load(from);
    // An unsent text survives a reload, e.g. after switching apps on the phone.
    else try { const t = localStorage.getItem(DRAFT); if (t) setSource((s) => ({ ...s, text: s.text || t })); } catch { /* storage blocked */ }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [from]);
  useEffect(() => { if (!from) try { localStorage.setItem(DRAFT, source.text); } catch { /* storage blocked */ } }, [source.text, from]);

  async function upload(f: File) {
    setReading(true);
    try {
      const text = await readDocument(f);
      setSource({ kind: "file", name: f.name, text: text.slice(0, MAX_SOURCE) });
      if (text.length > MAX_SOURCE) toast(`The document is long. The first ${MAX_SOURCE.toLocaleString("en-GB")} characters are used.`);
    } catch (e) { toast(errorText(e), true); }
    setReading(false);
  }

  const problem = source.text.trim().length < 3 ? "Add your original content first." : !audience.length ? "Choose at least one audience." : "";
  async function go(write: boolean) {
    if (problem) return toast(problem, true);
    if (write && !formats.length) return toast("Choose at least one format.", true);
    setBusy(true);
    try {
      const p = await createRepurpose({ title, source: { ...source, text: source.text.trim() }, brief: { ...b, audience }, formats, pillarId, goal: goal || (GOALS.includes(b.objective) ? b.objective : GOALS[0]) });
      if (ref.startsWith("idea:")) await markSent(ref.slice(5), "repurpose");
      try { localStorage.removeItem(DRAFT); } catch { /* storage blocked */ }
      if (write) generate(p.id, formats);
      router.push(`/repurpose/p/${p.id}`);
    } catch (e) { toast(errorText(e), true); setBusy(false); }
  }

  const picks = source.kind === "theme" ? choices?.themes.length ? [{ group: "Strategies and weeks", items: choices.themes }] : [] : choices?.projects ?? [];
  return (
    <form onSubmit={(e) => { e.preventDefault(); go(true); }} className="max-w-[940px]">
      <h1 className="text-4xl mb-9">What do you want to reuse?</h1>
      <fieldset disabled={busy} className="grid gap-11">
        <section className="grid gap-4">
          <h2 className="text-2xl">Original content</h2>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Where it comes from">
            {SOURCES.map((s) => <button type="button" key={s.id} className="chip" aria-pressed={s.id === source.kind} onClick={() => { setRef(""); setSource({ kind: s.id as SourceKind, text: source.text }); }}>{s.label}</button>)}
          </div>
          {source.kind === "file" && (
            <div className="flex flex-wrap items-center gap-3">
              <button type="button" className="btn" disabled={reading} onClick={() => file.current!.click()}>{reading ? <LoaderCircle size={17} className="animate-spin" /> : <FileUp size={17} />}{source.name ? "Choose another document" : "Choose a document"}</button>
              <span className="hint">{source.name ?? "Word (.docx), Markdown or TXT"}</span>
              <input ref={file} type="file" accept={ACCEPT} hidden aria-label="Document" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) upload(f); }} />
            </div>
          )}
          {(source.kind === "project" || source.kind === "theme") && choices && (picks.length ? (
            <label className="block max-w-xl">
              <span className="label">{source.kind === "theme" ? "Strategy or week" : "Project"}</span>
              <select className="field" value={ref} onChange={(e) => load(e.target.value)}>
                <option value="">Choose one</option>
                {picks.map((g) => <optgroup key={g.group} label={g.group}>{g.items.map((c) => <option key={c.ref} value={c.ref}>{c.label}</option>)}</optgroup>)}
              </select>
            </label>
          ) : <p className="text-soft">{source.kind === "theme" ? "There is no strategy yet. Create one in Content Strategy, or write your theme below." : "There are no carousels, reels or calendar entries yet. Paste your text below instead."}</p>)}
          <label className="block">
            <span className="label">{kind.field}</span>
            <textarea className="field text-[16px]" rows={source.kind === "idea" ? 3 : 10} maxLength={MAX_SOURCE} value={source.text} onChange={(e) => setSource({ ...source, text: e.target.value })} placeholder={kind.placeholder} />
            <span className="hint">Your meaning stays as it is. Facts that aren’t in this text won’t be added.</span>
          </label>
          <div className="grid sm:grid-cols-2 gap-5">
            <label className="block"><span className="label">Main topic</span><input className="field" maxLength={500} value={b.topic} onChange={(e) => set({ topic: e.target.value })} placeholder="Taken from the text if empty" /></label>
            <label className="block"><span className="label">Project title</span><input className="field" maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Taken from the topic if empty" /></label>
          </div>
        </section>

        <section className="grid gap-5">
          <h2 className="text-2xl">Who it’s for and what it should do</h2>
          <div role="group" aria-label="Target audience">
            <span className="label">Target audience</span>
            <div className="flex flex-wrap gap-2 items-center">
              {[...new Set([...AUDIENCES, ...b.audience])].map((a) => <button type="button" key={a} className="chip" aria-pressed={b.audience.includes(a)} onClick={() => set({ audience: toggle(b.audience, a) })}>{a}</button>)}
              <input className="field !w-52 !rounded-full" value={other} maxLength={190} onChange={(e) => setOther(e.target.value)} placeholder="Someone else" aria-label="Other audience" />
            </div>
          </div>
          <div className="grid sm:grid-cols-3 gap-5">
            <Select label="Content objective" value={b.objective} options={OBJECTIVES} onChange={(objective) => set({ objective })} />
            <Select label="Tone" value={b.tone} options={[...new Set([...TONES, b.tone])]} onChange={(tone) => set({ tone })} />
            <Select label="Language" value={b.language} options={LANGS} onChange={(l) => set({ language: l as Lang })} />
            <Select label="Content pillar" value={pillarId} options={[{ id: "", label: "Suggest one" }, ...pillars.map((p) => ({ id: p.id, label: p.name }))]} onChange={setPillar} />
            <Select label="Strategic goal" value={goal} options={[{ id: "", label: "Same as objective" }, ...[...new Set([...GOALS, ...(goal ? [goal] : [])])].map((g) => ({ id: g, label: g }))]} onChange={setGoal} />
          </div>
          <div className="grid sm:grid-cols-2 gap-5">
            <label className="block"><span className="label">Keywords (optional)</span><input className="field" maxLength={500} value={b.keywords} onChange={(e) => set({ keywords: e.target.value })} placeholder="PMU Website, Online-Termin" /></label>
            <label className="block"><span className="label">Call to action (optional)</span><input className="field" maxLength={300} value={b.cta} onChange={(e) => set({ cta: e.target.value })} placeholder="Schreib mir „Website“ per DM" /></label>
          </div>
        </section>

        <section>
          <h2 className="text-2xl mb-4">Formats</h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {FORMATS.map((f) => {
              const I = ICON[f.id];
              return (
                <button type="button" key={f.id} aria-pressed={formats.includes(f.id)} onClick={() => setFormats(toggle(formats, f.id))}
                  className="flex items-start gap-3 text-left rounded-lg border border-[#d9c8c1] px-4 py-3.5 hover:bg-cream aria-pressed:bg-blush/60 aria-pressed:border-rose">
                  <I size={20} strokeWidth={1.7} className="text-roseink mt-0.5 shrink-0" />
                  <span><strong className="block">{f.label}</strong><span className="hint !text-mocha/80">{f.hint}</span></span>
                </button>
              );
            })}
          </div>
        </section>

        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" className="btn btn-main !min-h-12 !px-6 !text-base">{busy ? <LoaderCircle size={18} className="animate-spin" /> : <Sparkles size={18} />}Generate variations</button>
          <button type="button" className="btn !min-h-12" onClick={() => go(false)}>Save for later</button>
          {status?.mode === "demo" && <span className="hint max-w-[44ch]">Demo mode: your own sentences are arranged in each format. Connect the AI to have them rewritten.</span>}
        </div>
      </fieldset>
    </form>
  );
}
