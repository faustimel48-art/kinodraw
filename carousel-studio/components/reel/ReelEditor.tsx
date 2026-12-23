"use client";
import { ArrowDown, ArrowLeft, ArrowUp, CalendarDays, Copy, Download, Plus, Star, Trash2, Undo2 } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState, type ComponentProps } from "react";
import { LANGS, TONES } from "@/lib/options";
import { CATEGORIES, FORMATS, formatLabel, HOOK_TYPES, labelOf, LENGTHS, OVERLAY_STYLES, PARTS, REEL_AUDIENCES, REEL_GOALS, REEL_STATUSES, REWRITES } from "@/lib/reel/options";
import { download } from "@/lib/reel/pdf";
import { applyTo, editReel, flushReel, openReel, runAi, saveHooks, undoReel, useOpenReel } from "@/lib/reel/store";
import { autoMark, fitSeconds, hasScript, overlayPlain, overlayProblem, overlayText, plain, remark, scriptText, speakSeconds, total, voiceText } from "@/lib/reel/text";
import type { Format, Hook, OverlayStyle, Part, Reel, ReelBrief, ReelStatus, Scene } from "@/lib/reel/types";
import { followReel, sourceWords, strategyUrl } from "@/lib/strategy/handoff";
import { uid, type Extras, type Lang } from "@/lib/types";
import { Confirm, Modal, Select, toast } from "../ui";
import { Checklist } from "./Checklist";
import { ExportDialog } from "./ExportDialog";
import { AiButton, asOptions, Chips, copyText, DemoTag, Frame, Marked, useBusy } from "./parts";

const TABS = ["Script", "Scenes", "Voiceover", "Text overlays", "Caption", "Checklist", "Details"] as const;
type Tab = (typeof TABS)[number];
const PART_COLOR: Record<Part, string> = { hook: "bg-mocha text-white", intro: "bg-rose text-white", main: "bg-blush", value: "bg-[#dcc3ba]", cta: "bg-mocha text-white" };

const setBrief = (p: Partial<ReelBrief>, key = "") => editReel((r) => ({ ...r, brief: { ...r.brief, ...p } }), key && `brief:${key}`);
const setScene = (id: string, p: Partial<Scene>, key = "") => editReel((r) => ({ ...r, scenes: r.scenes.map((s) => (s.id === id ? { ...s, ...p } : s)) }), key && `${id}:${key}`);
const setScenes = (fn: (s: Scene[]) => Scene[]) => editReel((r) => ({ ...r, scenes: fn(r.scenes) }));
/** What the AI gets to see of the reel. Without a topic the title has to do. */
const briefOf = (r: Reel): ReelBrief => ({ ...r.brief, topic: r.brief.topic.trim().length < 3 ? `Reel: ${r.title}` : r.brief.topic, audience: r.brief.audience.length ? r.brief.audience : REEL_AUDIENCES });
const demoNote = (demo: boolean, done: string) => toast(demo ? "Demo: sample text inserted" : done);

const Area = ({ className = "", ...p }: ComponentProps<"textarea">) => <textarea rows={1} {...p} className={`field [field-sizing:content] resize-y ${className}`} />;

/** The bare text of a marked one. While it is being typed in, it keeps its own state, so spaces at the end survive. */
function PlainArea({ scene, label }: { scene: Scene; label: string }) {
  const [draft, setDraft] = useState<string | null>(null);
  return <Area className="text-[17px] !leading-relaxed" rows={2} aria-label={label} value={draft ?? plain(scene.spoken)} onBlur={() => setDraft(null)} onChange={(e) => { setDraft(e.target.value); setScene(scene.id, { spoken: remark(scene.spoken, e.target.value) }, "spoken"); }} />;
}

export function ReelEditor({ id }: { id: string }) {
  const { reel, past, saved } = useOpenReel();
  const [found, setFound] = useState<boolean | null>(null), [tab, setTab] = useState<Tab>("Script"), [exporting, setExporting] = useState(false);
  useEffect(() => {
    setFound(null);
    openReel(id).then(setFound);
    const leave = () => { flushReel(); };
    addEventListener("pagehide", leave); document.addEventListener("visibilitychange", leave);
    return () => { leave(); removeEventListener("pagehide", leave); document.removeEventListener("visibilitychange", leave); };
  }, [id]);
  if (found === false) return <p>This reel doesn’t exist on this device. <Link href="/reels/library" className="underline underline-offset-4">Back to My Reel Projects</Link></p>;
  if (!found || reel?.id !== id) return null;
  return (
    <>
      <header className="mb-6">
        <Link href="/reels/library" className="inline-flex items-center gap-1.5 text-soft hover:text-mocha mb-2"><ArrowLeft size={16} />My Reel Projects</Link>
        <div className="flex flex-wrap items-center gap-3">
          <textarea rows={1} aria-label="Title" className="flex-1 basis-72 min-w-0 bg-transparent font-serif font-semibold text-[30px] leading-tight rounded [field-sizing:content] resize-none" value={reel.title} onChange={(e) => editReel((r) => ({ ...r, title: e.target.value.replace(/\n/g, " ") }), "title")} />
          <span className="hint md:w-20 md:text-right max-md:mr-auto" aria-live="polite">{saved === "saved" ? "Saved" : saved === "saving" ? "Saving" : <strong className="text-roseink">Not saved</strong>}</span>
          <button className="btn btn-icon" aria-label="Undo" title="Undo" disabled={!past.length} onClick={undoReel}><Undo2 size={18} /></button>
          <button className="btn btn-main" onClick={() => setExporting(true)}><Download size={16} />Export</button>
        </div>
        <div className="flex flex-wrap items-center gap-3 mt-3">
          <select className="field !w-[calc(50%-6px)] md:!w-40" aria-label="Status" value={reel.status} onChange={(e) => { const status = e.target.value as ReelStatus; editReel((r) => ({ ...r, status })); followReel({ ...reel, status }); }}>{REEL_STATUSES.map((s) => <option key={s}>{s}</option>)}</select>
          <label className="flex items-center gap-2 max-md:w-[calc(50%-6px)]"><span className="hint max-md:hidden">Publish on</span><input type="date" aria-label="Publish on" className="field md:!w-40" value={reel.publishDate} onChange={(e) => { const publishDate = e.target.value; editReel((r) => ({ ...r, publishDate })); followReel({ ...reel, publishDate }); }} /></label>
          <span className="hint">{formatLabel(reel.brief.format)}, {total(reel.scenes)} s</span>
          {reel.demo && <DemoTag />}
          {reel.source && <Link href={strategyUrl(reel.source)} className="btn md:ml-auto"><CalendarDays size={16} />{sourceWords(reel.source).edit}</Link>}
        </div>
      </header>
      <div role="tablist" aria-label="Reel" className="flex gap-1 overflow-x-auto border-b border-line mb-7 max-md:-mx-5 max-md:px-5">
        {TABS.map((t) => <button key={t} role="tab" aria-selected={t === tab} onClick={() => setTab(t)} className="shrink-0 px-3.5 py-2.5 -mb-px border-b-2 border-transparent text-soft hover:text-mocha aria-selected:border-mocha aria-selected:text-mocha aria-selected:font-semibold">{t}</button>)}
      </div>
      <div role="tabpanel" aria-label={tab}>
        {tab === "Script" && <ScriptTab r={reel} />}
        {tab === "Scenes" && <ScenesTab r={reel} />}
        {tab === "Voiceover" && <VoiceTab r={reel} />}
        {tab === "Text overlays" && <OverlayTab r={reel} />}
        {tab === "Caption" && <CaptionTab r={reel} />}
        {tab === "Checklist" && <Checklist r={reel} edit={editReel} />}
        {tab === "Details" && <DetailsTab r={reel} />}
      </div>
      {exporting && <ExportDialog r={reel} onClose={() => setExporting(false)} />}
    </>
  );
}

/** Compares what is said with the time there is for it. */
function Timing({ r }: { r: Reel }) {
  const speak = Math.round(r.scenes.reduce((n, s) => n + speakSeconds(s.spoken), 0)), over = speak > r.brief.length * 1.1;
  if (!speak) return <span className="hint">No spoken text</span>;
  return <span className={over ? "text-roseink font-semibold" : "hint"}>About {speak} s spoken, {r.brief.length} s planned{over && ". Shorten it or choose a longer reel."}</span>;
}

/** Writes the whole reel again from its details. Undo brings the old one back. */
function useWriteAgain(r: Reel) {
  const { busy, run } = useBusy();
  return {
    busy,
    write: () => run("reel", async () => {
      const x = await runAi("reel", { brief: briefOf(r) });
      await applyTo(r.id, (o) => ({
        ...o, title: o.title.trim() && !o.demo && hasScript(o) ? o.title : x.title, scenes: x.scenes, hooks: x.hooks, extras: x.extras, demo: x.demo || undefined,
        status: o.status === "Idea" ? "Script Ready" : o.status, done: o.done.filter((k) => !k.startsWith("scene:")),
      }));
      demoNote(x.demo, "New script written. Undo brings the old one back.");
    }),
  };
}

function ScriptTab({ r }: { r: Reel }) {
  const { busy, write } = useWriteAgain(r);
  const [ask, setAsk] = useState(false), [rewrite, setRewrite] = useState<string | null>(null);
  return (
    <div className="grid xl:grid-cols-[1fr_360px] gap-x-12 gap-y-10">
      <div>
        <div className="flex flex-wrap items-center gap-3 mb-6">
          <AiButton name="reel" busy={busy} main={!hasScript(r)} onClick={() => (hasScript(r) ? setAsk(true) : write())}>{busy ? "Writing, up to two minutes" : hasScript(r) ? "Write it again" : "Write the script"}</AiButton>
          <button className="btn" onClick={() => copyText(scriptText(r), "Script")}><Copy size={16} />Copy</button>
          <button className="btn" onClick={() => download(r, "txt").then(() => toast("Script downloaded"), (e) => toast(e.message, true))}><Download size={16} />TXT</button>
          <Timing r={r} />
        </div>
        {PARTS.map((p) => {
          const list = r.scenes.filter((s) => s.part === p.id);
          return (
            <section key={p.id} className="grid sm:grid-cols-[130px_1fr] gap-x-6 gap-y-2 border-t border-line py-5">
              <div><h2 className="text-xl">{p.label}</h2><p className="hint">{p.hint}</p></div>
              <div className="grid gap-4">
                {!list.length && <p className="text-soft">No scene has this part. Add one under Scenes.</p>}
                {list.map((s) => (
                  <div key={s.id}>
                    <PlainArea scene={s} label={`${p.label}, scene ${r.scenes.indexOf(s) + 1}`} />
                    <div className="flex flex-wrap items-center justify-between gap-x-4 mt-1.5">
                      <span className="hint">Scene {r.scenes.indexOf(s) + 1}, {s.seconds} s{s.overlay && `. On screen: ${overlayPlain(s.overlay).replace(/\n/g, " / ")}`}</span>
                      <button className="underline underline-offset-4 text-[14px] py-1" aria-label={`Other wordings for scene ${r.scenes.indexOf(s) + 1}`} onClick={() => setRewrite(s.id)}>Other wordings</button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          );
        })}
      </div>
      <HookPanel r={r} />
      {ask && <Confirm title="Write it again?" text="The AI writes script, scenes and caption anew from the details. Your current version is replaced; Undo brings it back while the reel is open." action="Write again" onClose={() => setAsk(false)} onYes={write} />}
      {rewrite && <Rewrite r={r} id={rewrite} onClose={() => setRewrite(null)} />}
    </div>
  );
}

function HookPanel({ r }: { r: Reel }) {
  const { busy, run } = useBusy();
  const [type, setType] = useState("");
  const first = r.scenes.find((s) => s.part === "hook") ?? r.scenes[0], current = first && plain(first.spoken);
  const pick = (h: Hook) => { if (first) setScene(first.id, { ...(r.brief.format !== "broll" && { spoken: h.text }), overlay: h.overlay || first.overlay }); toast("Hook replaced"); };
  return (
    <aside aria-label="Hooks">
      <h2 className="text-2xl mb-1">Other hooks</h2>
      <p className="hint mb-4">Tap one to open the reel with it. The star saves it to your hooks.</p>
      <div className="flex gap-2 mb-3">
        <select className="field" aria-label="Hook type" value={type} onChange={(e) => setType(e.target.value)}><option value="">All types</option>{HOOK_TYPES.map((h) => <option key={h.id} value={h.id}>{h.label}</option>)}</select>
        <AiButton name="hooks" busy={busy} onClick={() => run("hooks", async () => {
          const x = await runAi("hooks", { brief: { ...briefOf(r), hook: undefined }, types: type ? [type as Hook["type"]] : [], avoid: [current, ...r.hooks.map((h) => h.text)].filter(Boolean).slice(0, 50).map((t) => t.slice(0, 390)) });
          await applyTo(r.id, (o) => ({ ...o, hooks: x.hooks }));
          demoNote(x.demo, `${x.hooks.length} new hooks`);
        })}>New hooks</AiButton>
      </div>
      <ul className="divide-y divide-line border-y border-line">
        {r.hooks.map((h, i) => (
          <li key={i} className="flex items-start gap-1">
            <button className="flex-1 text-left py-3 pr-2 group" aria-pressed={h.text === current} onClick={() => pick(h)}><span className="hint block">{labelOf(HOOK_TYPES, h.type)}{h.text === current && ", in use"}</span><span className="font-semibold group-hover:underline underline-offset-4">{h.text}</span></button>
            <button className="btn btn-icon mt-2" title="Save as favourite" aria-label={`Save hook ${h.text}`} onClick={async () => { await saveHooks([h], r.title, true, r.demo); toast("Saved to your hooks"); }}><Star size={17} /></button>
          </li>
        ))}
      </ul>
    </aside>
  );
}

function Rewrite({ r, id, onClose }: { r: Reel; id: string; onClose: () => void }) {
  const { busy, run } = useBusy(), index = r.scenes.findIndex((s) => s.id === id);
  const [options, setOptions] = useState<string[]>([]), [own, setOwn] = useState(""), [demo, setDemo] = useState(false);
  if (index < 0) return null;
  const go = (instruction: string) => run(instruction, async () => { const x = await runAi("rewrite", { brief: briefOf(r), scenes: r.scenes, index, instruction }); setOptions(x.options); setDemo(x.demo); });
  return (
    <Modal title={`Scene ${index + 1}: other wordings`} onClose={onClose}>
      <p className="mb-4 text-soft">{plain(r.scenes[index].spoken) || "No text yet."}</p>
      <div className="flex flex-wrap gap-2">{REWRITES.map((x) => <AiButton key={x} name={x} busy={busy} onClick={() => go(x)}>{x}</AiButton>)}</div>
      <form className="flex gap-2 mt-3" onSubmit={(e) => { e.preventDefault(); if (own.trim()) go(own.trim()); }}>
        <input className="field" maxLength={390} value={own} onChange={(e) => setOwn(e.target.value)} placeholder="Or say what should change" aria-label="Your instruction" /><button type="submit" className="btn" disabled={!!busy || !own.trim()}>Go</button>
      </form>
      {options.length > 0 && (
        <ul className="mt-5 grid gap-2">
          {demo && <li><DemoTag /></li>}
          {options.map((o, i) => <li key={i}><button className="w-full text-left rounded-lg border border-line p-3 hover:bg-cream hover:border-rose" aria-label={`Use wording ${i + 1}`} onClick={() => { setScene(id, { spoken: o }); toast("Wording replaced"); onClose(); }}>{plain(o)}</button></li>)}
        </ul>
      )}
    </Modal>
  );
}

function ScenesTab({ r }: { r: Reel }) {
  const { busy, run } = useBusy(), sum = total(r.scenes), end = useRef<HTMLDivElement>(null);
  const move = (i: number, by: number) => setScenes((ss) => { const c = [...ss], [s] = c.splice(i, 1); c.splice(i + by, 0, s); return c; });
  const field = (s: Scene, k: "film" | "camera" | "movement" | "spoken" | "overlay" | "material", label: string, wide = false) => (
    <label className={`block ${wide ? "sm:col-span-2" : ""}`}><span className="hint block mb-1">{label}</span><Area value={s[k]} rows={k === "film" || k === "spoken" || k === "overlay" ? 2 : 1} onChange={(e) => setScene(s.id, { [k]: e.target.value }, k)} /></label>
  );
  return (
    <>
      <div className="flex flex-wrap items-center gap-3 mb-5">
        <AiButton name="shots" busy={busy} onClick={() => run("shots", async () => {
          const ids = r.scenes.map((s) => s.id), x = await runAi("shots", { brief: briefOf(r), scenes: r.scenes });
          await applyTo(r.id, (o) => ({ ...o, scenes: o.scenes.map((s) => (ids.includes(s.id) ? { ...s, ...x.shots[ids.indexOf(s.id)] } : s)) }));
          demoNote(x.demo, "New pictures planned");
        })}>New shot ideas</AiButton>
        <button className="btn" onClick={() => setScenes((ss) => fitSeconds(ss, r.brief.length))}>Fit to {r.brief.length} s</button>
        <span className="hint">{r.scenes.length} scenes, {sum} s</span>
      </div>
      <div className="flex gap-0.5 mb-8 h-9 rounded-md overflow-hidden" aria-hidden>{r.scenes.map((s, i) => <span key={s.id} style={{ flexGrow: Math.max(0.5, s.seconds) }} className={`basis-0 grid place-items-center text-[13px] ${PART_COLOR[s.part]}`}>{i + 1}</span>)}</div>
      <ol>
        {r.scenes.map((s, i) => {
          const tight = speakSeconds(s.spoken) > s.seconds + 1;
          return (
            <li key={s.id} aria-label={`Scene ${i + 1}`} className="border-t border-line py-7 grid md:grid-cols-[150px_1fr] gap-x-8 gap-y-4">
              <div className="max-md:hidden"><Frame overlay={s.overlay} look={r.overlayStyle} width={150} n={i + 1} /></div>
              <div>
                <div className="flex flex-wrap items-center gap-2.5 mb-4">
                  <h2 className="text-2xl mr-1">Scene {i + 1}</h2>
                  <select className="field !w-36" aria-label={`Part of scene ${i + 1}`} value={s.part} onChange={(e) => setScene(s.id, { part: e.target.value as Part })}>{PARTS.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}</select>
                  <label className="flex items-center gap-1.5"><input type="number" min={1} max={180} className="field !w-[70px]" aria-label={`Seconds of scene ${i + 1}`} value={s.seconds || ""} onChange={(e) => setScene(s.id, { seconds: Math.max(0, Math.min(180, +e.target.value || 0)) }, "seconds")} />s</label>
                  {tight && <span className="text-roseink text-[13.5px]">Needs about {Math.ceil(speakSeconds(s.spoken))} s to say</span>}
                  <span className="flex ml-auto">
                    <button className="btn btn-icon" aria-label={`Move scene ${i + 1} up`} title="Move up" disabled={!i} onClick={() => move(i, -1)}><ArrowUp size={17} /></button>
                    <button className="btn btn-icon" aria-label={`Move scene ${i + 1} down`} title="Move down" disabled={i === r.scenes.length - 1} onClick={() => move(i, 1)}><ArrowDown size={17} /></button>
                    <button className="btn btn-icon" aria-label={`Duplicate scene ${i + 1}`} title="Duplicate" onClick={() => setScenes((ss) => [...ss.slice(0, i + 1), { ...s, id: uid() }, ...ss.slice(i + 1)])}><Copy size={16} /></button>
                    <button className="btn btn-icon" aria-label={`Delete scene ${i + 1}`} title="Delete" disabled={r.scenes.length < 2} onClick={() => { setScenes((ss) => ss.filter((x) => x.id !== s.id)); toast("Scene deleted. Undo brings it back."); }}><Trash2 size={16} /></button>
                  </span>
                </div>
                <div className="grid sm:grid-cols-2 gap-x-5 gap-y-3.5">
                  {field(s, "film", "What you film", true)}{field(s, "camera", "Camera")}{field(s, "movement", "Movement")}{field(s, "spoken", "What you say")}{field(s, "overlay", "Text on screen")}{field(s, "material", "What you need", true)}
                </div>
              </div>
            </li>
          );
        })}
      </ol>
      <div ref={end} className="border-t border-line pt-6">
        <button className="btn" onClick={() => { setScenes((ss) => [...ss, { id: uid(), part: "main", seconds: 4, film: "", camera: "", movement: "", spoken: "", overlay: "", material: "" }]); toast("Scene added at the end"); }}><Plus size={17} />Add scene</button>
      </div>
    </>
  );
}

function VoiceTab({ r }: { r: Reel }) {
  const [rewrite, setRewrite] = useState<string | null>(null);
  const fields = useRef(new Map<string, HTMLTextAreaElement>());
  const mark = (s: Scene, m: "*" | "|" | "||") => {
    const el = fields.current.get(s.id)!, { selectionStart: a, selectionEnd: b, value: v } = el;
    if (m === "*" && a === b) return toast("Select the words to stress first.", true);
    const pick = v.slice(a, b), inner = pick.trim(), lead = pick.length - pick.trimStart().length;
    const next = m === "*" ? `${v.slice(0, a + lead)}*${inner.replace(/\*/g, "")}*${v.slice(a + lead + inner.length)}` : `${v.slice(0, a).trimEnd()} ${m} ${v.slice(a).trimStart()}`;
    setScene(s.id, { spoken: next });
  };
  return (
    <div className="max-w-[860px]">
      <div className="flex flex-wrap items-center gap-3 mb-3">
        <button className="btn btn-main" disabled={!voiceText(r, false).trim()} onClick={() => copyText(voiceText(r, false), "Voiceover")}><Copy size={16} />Copy</button>
        <button className="btn" disabled={!voiceText(r, false).trim()} onClick={() => copyText(voiceText(r, true), "Voiceover with marks")}>Copy with marks</button>
        <button className="btn" disabled={!voiceText(r, false).trim()} onClick={() => download(r, "voice").then(() => toast("Voiceover downloaded"), (e) => toast(e.message, true))}><Download size={16} />TXT</button>
        <button className="btn" onClick={() => { setScenes((ss) => ss.map((s) => ({ ...s, spoken: autoMark(s.spoken) }))); toast("Pauses added between sentences"); }}>Add pauses</button>
      </div>
      <p className="mb-6"><Timing r={r} /></p>
      <ol>
        {r.scenes.map((s, i) => (
          <li key={s.id} className="border-t border-line py-6">
            {s.spoken.trim() && (
              <p className="font-serif text-[21px] leading-relaxed mb-3" data-testid="reading">
                {s.spoken.split(/(\|+)/).map((t, k) => (/^\|/.test(t) ? <span key={k} title={t.length > 1 ? "Long pause" : "Short pause"} className={`inline-block align-middle h-[3px] rounded bg-rose mx-1.5 ${t.length > 1 ? "w-8" : "w-3"}`} /> : <Marked key={k} text={t} className="font-semibold underline decoration-rose decoration-2 underline-offset-4" />))}
              </p>
            )}
            <Area ref={(el: HTMLTextAreaElement | null) => { if (el) fields.current.set(s.id, el); else fields.current.delete(s.id); }} rows={2} aria-label={`Voiceover scene ${i + 1}`} value={s.spoken} onChange={(e) => setScene(s.id, { spoken: e.target.value }, "spoken")} />
            <div className="flex flex-wrap items-center gap-2 mt-2">
              <span className="hint mr-auto">Scene {i + 1}, {PARTS.find((p) => p.id === s.part)!.label}</span>
              <button className="btn" aria-label={`Emphasis in scene ${i + 1}`} onClick={() => mark(s, "*")}>Emphasis</button>
              <button className="btn" aria-label={`Short pause in scene ${i + 1}`} onClick={() => mark(s, "|")}>Short pause</button>
              <button className="btn" aria-label={`Long pause in scene ${i + 1}`} onClick={() => mark(s, "||")}>Long pause</button>
              <button className="btn" aria-label={`Other wordings for scene ${i + 1}`} onClick={() => setRewrite(s.id)}>Other wordings</button>
            </div>
          </li>
        ))}
      </ol>
      {rewrite && <Rewrite r={r} id={rewrite} onClose={() => setRewrite(null)} />}
    </div>
  );
}

function OverlayTab({ r }: { r: Reel }) {
  const { busy, run } = useBusy();
  return (
    <>
      <div className="flex flex-wrap items-center gap-3 mb-4">
        <AiButton name="overlays" busy={busy} onClick={() => run("overlays", async () => {
          const ids = r.scenes.map((s) => s.id), x = await runAi("overlays", { brief: briefOf(r), scenes: r.scenes });
          await applyTo(r.id, (o) => ({ ...o, scenes: o.scenes.map((s) => (ids.includes(s.id) ? { ...s, overlay: x.overlays[ids.indexOf(s.id)] } : s)) }));
          demoNote(x.demo, "New overlays written");
        })}>New overlays</AiButton>
        <button className="btn" onClick={() => copyText(overlayText(r), "Overlays")}><Copy size={16} />Copy all</button>
        <Chips label="Overlay style" options={OVERLAY_STYLES} value={[r.overlayStyle]} onChange={(o) => editReel((x) => ({ ...x, overlayStyle: o as OverlayStyle }))} />
      </div>
      <p className="hint mb-6">Two short lines at most. Put *asterisks* around the word that should stand out.</p>
      <ol className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-x-5 gap-y-8">
        {r.scenes.map((s, i) => {
          const p = overlayProblem(s.overlay);
          return (
            <li key={s.id} className="flex flex-col items-center">
              <Frame overlay={s.overlay} look={r.overlayStyle} width={158} n={i + 1} />
              <Area className="mt-2.5 !text-[14px]" rows={2} aria-label={`Overlay of scene ${i + 1}`} value={s.overlay} onChange={(e) => setScene(s.id, { overlay: e.target.value }, "overlay")} />
              {p && <span className="text-roseink text-[13.5px] mt-1 self-start">{p}</span>}
            </li>
          );
        })}
      </ol>
    </>
  );
}

const CAPTION: { k: keyof Extras; label: string; rows: number; wide?: boolean }[] = [
  { k: "caption", label: "Caption", rows: 9, wide: true }, { k: "altCaption", label: "Alternative caption", rows: 4, wide: true }, { k: "cta", label: "Call to action", rows: 3 },
  { k: "firstComment", label: "First comment", rows: 3 }, { k: "hashtags", label: "Hashtags", rows: 4 }, { k: "keywords", label: "Keywords", rows: 4 },
];
function CaptionTab({ r }: { r: Reel }) {
  const { busy, run } = useBusy();
  return (
    <div className="max-w-[900px]">
      <div className="flex flex-wrap items-center gap-3 mb-6">
        <AiButton name="caption" busy={busy} onClick={() => run("caption", async () => {
          const x = await runAi("caption", { brief: briefOf(r), scenes: r.scenes, current: r.extras.caption.slice(0, 4000) });
          await applyTo(r.id, (o) => ({ ...o, extras: { ...x.extras, title: o.extras.title } }));
          demoNote(x.demo, "New caption written. Undo brings the old one back.");
        })}>{r.extras.caption ? "Write a new one" : "Write the caption"}</AiButton>
        <button className="btn" disabled={!r.extras.caption} onClick={() => copyText([r.extras.caption, r.extras.hashtags].filter(Boolean).join("\n\n"), "Caption and hashtags")}><Copy size={16} />Copy with hashtags</button>
      </div>
      <div className="grid md:grid-cols-2 gap-6">
        {CAPTION.map(({ k, label, rows, wide }) => (
          <div key={k} className={wide ? "md:col-span-2" : ""}>
            <div className="flex items-end justify-between mb-1.5"><label className="label !mb-0" htmlFor={`reel-${k}`}>{label}</label>
              <span className="flex items-center gap-2 hint">{/aption/.test(k) && <span className={r.extras[k].length > 2200 ? "text-roseink font-semibold" : ""}>{r.extras[k].length} / 2200</span>}
                <button className="btn btn-icon !min-h-8 !w-8" title="Copy" aria-label={`Copy ${label}`} disabled={!r.extras[k]} onClick={() => copyText(r.extras[k], label)}><Copy size={15} /></button></span></div>
            <textarea id={`reel-${k}`} className="field" rows={rows} value={r.extras[k]} onChange={(e) => editReel((x) => ({ ...x, extras: { ...x.extras, [k]: e.target.value } }), `extras:${k}`)} />
          </div>
        ))}
      </div>
    </div>
  );
}

function DetailsTab({ r }: { r: Reel }) {
  const b = r.brief, { busy, write } = useWriteAgain(r), audiences = [...new Set([...REEL_AUDIENCES, ...b.audience])];
  const area = (k: "topic" | "hook" | "notes" | "cta", label: string) => <label className="block"><span className="label">{label}</span><Area rows={k === "topic" ? 2 : 1} maxLength={k === "topic" || k === "notes" ? 1500 : 300} value={b[k] ?? ""} onChange={(e) => setBrief({ [k]: e.target.value }, k)} /></label>;
  return (
    <div className="max-w-[860px] grid gap-6">
      {area("topic", "Topic")}
      <div className="grid sm:grid-cols-3 gap-5">
        <Select label="Category" value={b.category} options={CATEGORIES} onChange={(category) => setBrief({ category })} />
        <Select label="Content goal" value={b.goal} options={REEL_GOALS} onChange={(goal) => setBrief({ goal })} />
        <Select label="Format" value={b.format} options={FORMATS} onChange={(f) => setBrief({ format: f as Format })} />
        <Select label="Length in seconds" value={String(b.length)} options={asOptions(LENGTHS)} onChange={(l) => setBrief({ length: +l })} />
        <Select label="Tone of voice" value={b.tone} options={TONES} onChange={(tone) => setBrief({ tone })} />
        <Select label="Language" value={b.language} options={LANGS} onChange={(l) => setBrief({ language: l as Lang })} />
      </div>
      <div><span className="label">Target audience</span><Chips label="Target audience" options={asOptions(audiences)} value={b.audience} onChange={(a) => setBrief({ audience: b.audience.includes(a) ? b.audience.filter((x) => x !== a) : [...b.audience, a] })} /></div>
      {area("cta", "CTA")}{area("hook", "Hook the script should start with")}{area("notes", "Notes and structure")}
      <div className="flex flex-wrap items-center gap-3 border-t border-line pt-5">
        <AiButton name="reel" busy={busy} onClick={write}>{busy ? "Writing, up to two minutes" : "Write the script with these details"}</AiButton>
        <span className="hint">Changes here don’t touch the script until you let it be written again.</span>
      </div>
    </div>
  );
}
