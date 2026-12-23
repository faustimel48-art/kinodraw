"use client";
import { LoaderCircle, Sparkles } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Select, toast } from "@/components/ui";
import { errorText, useBrand } from "@/lib/hooks";
import { AUDIENCES, COUNTS, EMOTIONS, FORMATS, GOALS, HOOK_CATEGORIES } from "@/lib/hooks-ideas/options";
import { getRun, runTask, saveItem, saveRun, useLibrary, usePillars } from "@/lib/hooks-ideas/store";
import type { Run, RunKind } from "@/lib/hooks-ideas/types";
import { LANGS, TONES } from "@/lib/options";
import type { BrandKit, Lang } from "@/lib/types";
import { any, Audience, Frame, Loading, LoadError, Progress } from "./Frame";
import { ItemList } from "./ItemCard";

const TEXT: Record<RunKind, { title: string; text: string; button: string; busy: string; path: string; result: string }> = {
  ideas: { title: "What could you post next?", text: "Leave the topic empty and you’ll get ideas on what matters most to beauty studios.", button: "Generate Ideas", busy: "Collecting ideas", path: "/ideas/generate", result: "ideas" },
  hooks: { title: "Find the first line", text: "Give it a topic and a feeling. Every hook is one your content can really deliver on.", button: "Generate Hooks", busy: "Writing hooks", path: "/ideas/hooks", result: "hooks" },
  angles: { title: "One topic, ten pieces of content", text: "The same topic seen from ten sides, each with its own point, format and hook.", button: "Find angles", busy: "Turning the topic around", path: "/ideas/angles", result: "pieces of content" },
};

export function Generate({ kind }: { kind: RunKind }) {
  const brand = useBrand(), t = TEXT[kind];
  return <Frame title={t.title} text={t.text}>{brand ? <Form kind={kind} brand={brand} /> : <Loading />}</Frame>;
}

function Form({ kind, brand }: { kind: RunKind; brand: BrandKit }) {
  const t = TEXT[kind], router = useRouter(), params = useSearchParams(), pillars = usePillars();
  const runId = params.get("run"), wanted = params.get("topic");
  const { data: lib, error: libError, reload } = useLibrary();
  const [f, setF] = useState({ topic: wanted ?? "", audience: AUDIENCES, pillar: "", goal: "", format: kind === "hooks" ? "Reel" : "", emotion: "", category: "", count: 8, tone: brand.tone, language: brand.language as string });
  const set = (p: Partial<typeof f>) => setF((v) => ({ ...v, ...p }));
  const [run, setRun] = useState<Run | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const results = useRef<HTMLDivElement>(null);
  useEffect(() => { if (wanted !== null) setF((v) => ({ ...v, topic: wanted })); }, [wanted]);
  useEffect(() => {
    let live = true;
    if (!runId) setRun(null);
    else getRun(runId).then((r) => { if (!live) return; setRun(r ?? null); if (r) setF((v) => ({ ...v, topic: r.topic })); else setError("These results are no longer stored. Generate new ones."); });
    return () => { live = false; };
  }, [runId]);

  async function go() {
    const topic = f.topic.trim();
    if (kind !== "ideas" && topic.length < 3) return setError("Add a topic first.");
    if (!f.audience.length) return setError("Choose at least one audience.");
    setBusy(true); setError("");
    try {
      const { audience, pillar, goal, format, emotion, category, count } = f;
      const r = await runTask(kind === "ideas" ? { task: "ideas", topic, audience, pillar, goal, format, count } : kind === "hooks" ? { task: "hooks", topic, audience, emotion, format, category, count } : { task: "angles", topic, audience },
        { tone: f.tone, language: f.language as Lang });
      const saved = await saveRun(kind, topic, r);
      router.replace(`${t.path}?run=${saved.id}`);
      setTimeout(() => results.current?.scrollIntoView({ behavior: "smooth" }), 250);
    } catch (e) { setError(errorText(e)); }
    setBusy(false);
  }
  const formats = run?.kind === "angles" ? Object.entries(run.items.reduce<Record<string, number>>((m, i) => ({ ...m, [i.format]: (m[i.format] ?? 0) + 1 }), {})) : [];
  return (
    <>
      <form onSubmit={(e) => { e.preventDefault(); go(); }} className="max-w-[940px]">
        <fieldset disabled={busy} className="grid gap-7">
          <label className="block">
            <span className="label">{kind === "ideas" ? "Topic or keyword (optional)" : "Topic"}</span>
            <textarea className="field text-lg" rows={2} maxLength={1500} value={f.topic} onChange={(e) => { set({ topic: e.target.value }); setError(""); }} placeholder="Online-Terminbuchung für Brow-Studios" />
          </label>
          <Audience value={f.audience} onChange={(audience) => set({ audience })} />
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {kind === "ideas" && <>
              <Select label="Content pillar" value={f.pillar} options={any(pillars, "Best fit")} onChange={(pillar) => set({ pillar })} />
              <Select label="Content goal" value={f.goal} options={any(GOALS, "Best fit")} onChange={(goal) => set({ goal })} />
              <Select label="Preferred format" value={f.format} options={any(FORMATS, "Best fit")} onChange={(format) => set({ format })} />
            </>}
            {kind === "hooks" && <>
              <Select label="Hook category" value={f.category} options={[{ id: "", label: "Mix of all" }, ...HOOK_CATEGORIES]} onChange={(category) => set({ category })} />
              <Select label="Desired emotion" value={f.emotion} options={any(EMOTIONS, "Whatever suits the topic")} onChange={(emotion) => set({ emotion })} />
              <Select label="Content format" value={f.format} options={FORMATS} onChange={(format) => set({ format })} />
            </>}
            <Select label="Tone of voice" value={f.tone} options={[...new Set([...TONES, f.tone])]} onChange={(tone) => set({ tone })} />
            <Select label="Language" value={f.language} options={LANGS} onChange={(language) => set({ language })} />
            {kind !== "angles" && <Select label={`Number of ${kind}`} value={String(f.count)} options={COUNTS.map(String)} onChange={(c) => set({ count: +c })} />}
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <button type="submit" className="btn btn-main !min-h-12 !px-6 !text-base">{busy ? <LoaderCircle size={18} className="animate-spin" /> : <Sparkles size={18} />}{busy ? t.busy : t.button}</button>
            <Progress busy={busy} error={error} />
          </div>
        </fieldset>
      </form>
      <div ref={results} className="scroll-mt-6">
        {run && (libError ? <div className="mt-14"><LoadError retry={reload} /></div> : lib && (
          <section className="mt-14" aria-label="Results">
            <div className="flex flex-wrap items-end justify-between gap-4 mb-5">
              <div>
                <h2 className="text-2xl">{run.items.length} {run.items.length === 1 ? t.result.replace(/^(idea|hook)s$/, "$1") : t.result}{run.topic && <span className="font-normal text-soft"> on {run.topic.length > 80 ? `${run.topic.slice(0, 80)}…` : run.topic}</span>}</h2>
                {formats.length > 0 && <p className="mt-1.5">{formats.map(([n, c]) => `${c} × ${n}`).join(", ")}</p>}
              </div>
              {run.items.some((i) => !lib.items.some((x) => x.id === i.id)) && <button className="btn" onClick={() => saveAll()}>Save all</button>}
            </div>
            <ItemList items={run.items} lib={lib} reload={reload} />
          </section>
        ))}
      </div>
    </>
  );
  async function saveAll() {
    try { for (const i of run!.items) if (!lib!.items.some((x) => x.id === i.id)) await saveItem(i); toast("Saved to your library"); } catch (e) { toast(errorText(e), true); }
    reload();
  }
}
