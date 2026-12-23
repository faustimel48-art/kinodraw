"use client";
import { ArrowLeft, CalendarPlus, Copy, Download, Heart, LoaderCircle, RotateCw, Trash2, X } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Confirm, Modal, Select, toast } from "@/components/ui";
import { errorText } from "@/lib/hooks";
import { GOALS } from "@/lib/options";
import { download, EXPORTS, type ExportId } from "@/lib/repurpose/export";
import { FORMATS, formatOf } from "@/lib/repurpose/formats";
import { AUDIENCES, OBJECTIVES, PROJECT_STATUSES, TONES } from "@/lib/repurpose/options";
import { analyse, change, closeRepurpose, dismissError, duplicateRepurpose, flushRepurpose, generate, jobKey, openRepurpose, planner, removeRepurpose, useJobs, useRepurpose } from "@/lib/repurpose/store";
import { projectText } from "@/lib/repurpose/text";
import type { FormatId, RepurposeProject } from "@/lib/repurpose/types";
import type { Pillar } from "@/lib/strategy/types";
import { ScheduleDialog } from "./ScheduleDialog";
import { copy, day, ICON } from "./shared";
import { VariationEditor } from "./VariationEditor";

export function Workspace({ id }: { id: string }) {
  const [state, setState] = useState<"loading" | "ready" | "missing" | "error">("loading");
  const project = useRepurpose((s) => s.project);
  useEffect(() => {
    let live = true;
    openRepurpose(id).then((ok) => live && setState(ok ? "ready" : "missing"), () => live && setState("error"));
    const hide = () => { flushRepurpose(); };
    document.addEventListener("visibilitychange", hide);
    addEventListener("pagehide", hide);
    return () => { live = false; closeRepurpose(); document.removeEventListener("visibilitychange", hide); removeEventListener("pagehide", hide); };
  }, [id]);
  if (state === "missing" || state === "error")
    return <div><h1 className="text-3xl mb-3">{state === "missing" ? "This project isn’t in this browser" : "This project couldn’t be loaded"}</h1><p className="mb-5">{state === "missing" ? "It was deleted, or it was created on another device. You can restore it from a backup in Settings." : "Reload the page and try again."}</p><Link href="/repurpose" className="btn">Back to Content Repurposing</Link></div>;
  if (state === "loading" || project?.id !== id) return <p className="text-soft flex items-center gap-2"><LoaderCircle size={17} className="animate-spin" />Loading project</p>;
  return <Loaded p={project} />;
}

function Loaded({ p }: { p: RepurposeProject }) {
  const router = useRouter(), wanted = useSearchParams().get("v");
  const saved = useRepurpose((s) => s.saved), busy = useJobs((s) => s.busy), errors = useJobs((s) => s.errors);
  const [pillars, setPillars] = useState<Pillar[]>([]);
  const [active, setActive] = useState(wanted ?? "");
  const [dialog, setDialog] = useState<"export" | "calendar" | "delete" | null>(null);
  useEffect(() => { planner().then((s) => setPillars(s.pillars)); }, []);
  const up = (fn: (p: RepurposeProject) => RepurposeProject) => { change(p.id, fn); };
  const reading = !!busy[jobKey(p.id, "analyse")], readError = errors[jobKey(p.id, "analyse")];
  const writing = FORMATS.filter((f) => busy[jobKey(p.id, f.id)]), failed = FORMATS.filter((f) => errors[jobKey(p.id, f.id)]);
  const v = p.variations.find((x) => x.id === active) ?? p.variations[0];
  const open = p.formats.filter((f) => !p.variations.some((x) => x.format === f));

  return (
    <>
      <Link href="/repurpose" className="inline-flex items-center gap-2 text-soft hover:text-mocha mb-4"><ArrowLeft size={16} />Content Repurposing</Link>
      <header className="flex flex-wrap items-start gap-x-6 gap-y-3 mb-8">
        <div className="flex-1 basis-80 min-w-0">
          <textarea aria-label="Project title" rows={1} maxLength={120} value={p.title} onChange={(e) => up((x) => ({ ...x, title: e.target.value.replace(/\n/g, " ") }))}
            className="w-full resize-none field-sizing-content font-serif font-semibold text-[32px] leading-tight tracking-tight bg-transparent rounded-md hover:bg-cream -mx-2 px-2" />
          <p className="hint">Created {day(p.createdAt)}, edited {day(p.updatedAt)}. <span aria-live="polite">{saved === "saved" ? "Saved" : saved === "saving" ? "Saving" : <strong className="text-roseink">Not saved: the browser’s storage is full or blocked</strong>}</span></p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select className="field !w-36" aria-label="Project status" value={p.status} onChange={(e) => { const status = e.target.value as RepurposeProject["status"]; up((x) => ({ ...x, status })); }}>{PROJECT_STATUSES.map((s) => <option key={s}>{s}</option>)}</select>
          <button className="btn" disabled={!p.variations.length} onClick={() => setDialog("calendar")}><CalendarPlus size={17} />Add to calendar</button>
          <button className="btn" disabled={!p.variations.length} onClick={() => setDialog("export")}><Download size={17} />Export</button>
          <span className="flex">
            <button className="btn btn-icon" aria-label={p.fav ? "Remove from favorites" : "Add to favorites"} aria-pressed={p.fav} onClick={() => up((x) => ({ ...x, fav: !x.fav }))}><Heart size={17} className={p.fav ? "fill-rose text-rose" : ""} /></button>
            <button className="btn btn-icon" aria-label="Duplicate project" title="Duplicate" onClick={async () => { try { const c = await duplicateRepurpose(p); toast("Project duplicated"); router.push(`/repurpose/p/${c.id}`); } catch (e) { toast(errorText(e), true); } }}><Copy size={17} /></button>
            <button className="btn btn-icon" aria-label="Delete project" title="Delete" onClick={() => setDialog("delete")}><Trash2 size={17} /></button>
          </span>
        </div>
      </header>

      <div className="grid lg:grid-cols-[300px_minmax(0,1fr)] gap-x-12 gap-y-8">
        <Sidebar p={p} pillars={pillars} up={up} reading={reading} />
        <div className="min-w-0">
          {readError && <Problem text={readError} retry={() => (p.variations.length ? analyse(p.id) : generate(p.id, open.length ? open : p.formats))} close={() => dismissError(jobKey(p.id, "analyse"))} />}
          {failed.map((f) => <Problem key={f.id} text={`${f.label}: ${errors[jobKey(p.id, f.id)]}`} retry={() => generate(p.id, [f.id])} close={() => dismissError(jobKey(p.id, f.id))} />)}
          {(reading || writing.length > 0) && <Progress reading={reading} writing={writing.map((f) => f.label)} />}

          {v ? (
            <>
              <div role="tablist" aria-label="Variations" className="flex gap-1 border-b border-line mb-7 overflow-x-auto">
                {p.variations.map((x) => {
                  const I = ICON[x.format], on = x.id === v.id;
                  return <button key={x.id} role="tab" aria-selected={on} onClick={() => setActive(x.id)} className={`flex items-center gap-2 px-3 py-2.5 whitespace-nowrap border-b-2 -mb-px max-w-60 ${on ? "border-mocha font-semibold" : "border-transparent text-soft hover:text-mocha"}`}><I size={16} strokeWidth={1.8} className="shrink-0" /><span className="truncate">{x.title}</span></button>;
                })}
              </div>
              <VariationEditor key={v.id} p={p} v={v} pillars={pillars} onOpen={setActive} />
            </>
          ) : !reading && !writing.length && (
            <div className="border-t border-line pt-7">
              <h2 className="text-2xl mb-2">Nothing written yet</h2>
              <p className="mb-5 text-soft">Your original content is saved. Choose the formats you need.</p>
            </div>
          )}
          <MoreFormats key={p.variations.length} p={p} suggested={open} blocked={reading} />
        </div>
      </div>

      {dialog === "export" && <ExportDialog p={p} onClose={() => setDialog(null)} />}
      {dialog === "calendar" && <ScheduleDialog p={p} pillars={pillars} onClose={() => setDialog(null)} />}
      {dialog === "delete" && <Confirm title="Delete project?" action="Delete project" text="The original content and all variations will be gone for good. Anything already sent to a studio or the calendar stays there." onClose={() => setDialog(null)}
        onYes={async () => { await closeRepurpose(); await removeRepurpose(p.id); toast("Project deleted"); router.push("/repurpose"); }} />}
    </>
  );
}

function Problem({ text, retry, close }: { text: string; retry: () => void; close: () => void }) {
  return (
    <div role="alert" className="flex flex-wrap items-center gap-3 rounded-lg bg-blush/60 px-4 py-3 mb-4">
      <span className="flex-1 basis-60">{text}</span>
      <button className="btn" onClick={retry}><RotateCw size={15} />Try again</button>
      <button className="btn btn-icon" aria-label="Close message" onClick={close}><X size={17} /></button>
    </div>
  );
}
function Progress({ reading, writing }: { reading: boolean; writing: string[] }) {
  const [s, set] = useState(0);
  useEffect(() => { const t = setInterval(() => set((n) => n + 1), 1000); return () => clearInterval(t); }, []);
  return <p role="status" className="flex items-center gap-3 rounded-lg bg-cream px-4 py-3.5 mb-6"><LoaderCircle size={18} className="animate-spin shrink-0" /><span className="flex-1">{reading ? "Reading your content, so the message stays right" : `Writing: ${writing.join(", ")}`}</span><span className="hint tabular-nums">{s} s</span></p>;
}

function MoreFormats({ p, suggested, blocked }: { p: RepurposeProject; suggested: FormatId[]; blocked: boolean }) {
  const [pick, setPick] = useState<FormatId[]>(p.variations.length ? [] : suggested);
  const busy = useJobs((s) => s.busy);
  return (
    <section className={p.variations.length ? "mt-14 border-t border-line pt-7" : ""} aria-label="Create formats">
      {p.variations.length > 0 && <h2 className="text-2xl mb-4">Create another format</h2>}
      <div className="flex flex-wrap gap-2 mb-5">
        {FORMATS.map((f) => { const I = ICON[f.id]; return <button key={f.id} className="chip inline-flex items-center gap-2" disabled={!!busy[jobKey(p.id, f.id)]} aria-pressed={pick.includes(f.id)} onClick={() => setPick(pick.includes(f.id) ? pick.filter((x) => x !== f.id) : [...pick, f.id])}><I size={15} strokeWidth={1.8} />{f.label}</button>; })}
      </div>
      <button className={`btn ${p.variations.length ? "" : "btn-main"}`} disabled={!pick.length || blocked} onClick={() => { generate(p.id, pick); setPick([]); }}>Generate {pick.length > 1 ? `${pick.length} variations` : "variation"}</button>
    </section>
  );
}

function Sidebar({ p, pillars, up, reading }: { p: RepurposeProject; pillars: Pillar[]; up: (fn: (p: RepurposeProject) => RepurposeProject) => void; reading: boolean }) {
  const u = p.understanding, [ask, setAsk] = useState(false);
  const brief = (b: Partial<RepurposeProject["brief"]>) => up((x) => ({ ...x, brief: { ...x.brief, ...b } }));
  const [other, setOther] = useState("");
  const add = () => { const n = other.split(",").map((s) => s.trim()).filter(Boolean); if (n.length) brief({ audience: [...new Set([...p.brief.audience, ...n])].slice(0, 12) }); setOther(""); };
  const [wide] = useState(() => typeof matchMedia === "undefined" || matchMedia("(min-width: 1024px)").matches);
  return (
    <aside className="grid gap-4 content-start" aria-label="Project details">
      <details open={wide} className="border-t border-line pt-3">
        <summary className="cursor-pointer font-semibold">Core message</summary>
        <div className="grid gap-3 mt-3">
          {u ? (
            <>
              <textarea aria-label="Core message" className="field field-sizing-content" rows={3} maxLength={3000} value={u.message} onChange={(e) => up((x) => ({ ...x, understanding: { ...x.understanding!, message: e.target.value } }))} />
              <label className="block"><span className="label">Points, one per line</span><textarea className="field field-sizing-content" rows={5} value={u.points.join("\n")} onChange={(e) => up((x) => ({ ...x, understanding: { ...x.understanding!, points: e.target.value.split("\n").slice(0, 20).map((l) => l.slice(0, 1500)) } }))} /></label>
              {u.limits && <p className="hint"><strong>Take care:</strong> {u.limits}</p>}
              <p className="hint">Everything new is written from this. Correct it if something is off.</p>
            </>
          ) : <p className="hint">Before anything is written, your content is read and its message noted here.</p>}
          <button className="btn justify-self-start" disabled={reading} onClick={() => (u ? setAsk(true) : analyse(p.id))}>{u ? "Read content again" : "Read content now"}</button>
        </div>
      </details>
      <details open={wide && !u} className="border-t border-line pt-3">
        <summary className="cursor-pointer font-semibold">Original content</summary>
        {p.source.name && <p className="hint mt-3">From {p.source.href ? <Link className="underline underline-offset-2" href={p.source.href}>{p.source.name}</Link> : p.source.name}</p>}
        <p className="mt-3 whitespace-pre-wrap max-h-96 overflow-y-auto text-[14px]">{p.source.text}</p>
        <button className="btn mt-3" onClick={() => copy(p.source.text, "Original content")}><Copy size={15} />Copy</button>
      </details>
      <details open={wide} className="border-t border-line pt-3">
        <summary className="cursor-pointer font-semibold">Strategy</summary>
        <div className="grid gap-3 mt-3">
          <Select label="Content pillar" value={pillars.some((x) => x.id === p.pillarId) ? p.pillarId : ""} options={[{ id: "", label: "None" }, ...pillars.map((x) => ({ id: x.id, label: x.name }))]} onChange={(pillarId) => up((x) => ({ ...x, pillarId }))} />
          <Select label="Strategic goal" value={p.goal} options={[...new Set([...GOALS, p.goal])]} onChange={(goal) => up((x) => ({ ...x, goal }))} />
        </div>
      </details>
      <details className="border-y border-line py-3">
        <summary className="cursor-pointer font-semibold">Briefing</summary>
        <div className="grid gap-3 mt-3">
          <label className="block"><span className="label">Main topic</span><input className="field" maxLength={500} value={p.brief.topic} onChange={(e) => brief({ topic: e.target.value })} /></label>
          <div role="group" aria-label="Target audience"><span className="label">Target audience</span><div className="flex flex-wrap gap-1.5">
            {[...new Set([...AUDIENCES, ...p.brief.audience])].map((a) => { const on = p.brief.audience.includes(a); return <button key={a} className="chip !py-1 !px-3 !text-[13px]" aria-pressed={on} disabled={on && p.brief.audience.length === 1} onClick={() => brief({ audience: on ? p.brief.audience.filter((x) => x !== a) : [...p.brief.audience, a].slice(0, 12) })}>{a}</button>; })}
          </div>
            <input className="field mt-2" value={other} maxLength={190} placeholder="Add someone else" aria-label="Other audience" onChange={(e) => setOther(e.target.value)} onBlur={add} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); add(); } }} />
          </div>
          <Select label="Content objective" value={p.brief.objective} options={[...new Set([...OBJECTIVES, p.brief.objective])]} onChange={(objective) => brief({ objective })} />
          <Select label="Tone" value={p.brief.tone} options={[...new Set([...TONES, p.brief.tone])]} onChange={(tone) => brief({ tone })} />
          <label className="block"><span className="label">Keywords</span><input className="field" maxLength={500} value={p.brief.keywords} onChange={(e) => brief({ keywords: e.target.value })} /></label>
          <label className="block"><span className="label">Call to action</span><input className="field" maxLength={300} value={p.brief.cta} onChange={(e) => brief({ cta: e.target.value })} /></label>
          <p className="hint">Changes apply to what you generate next.</p>
        </div>
      </details>
      {ask && <Confirm title="Read the content again?" action="Read again" text="The core message and points above are replaced, including your own corrections. Your variations stay as they are." onClose={() => setAsk(false)} onYes={() => { analyse(p.id); }} />}
    </aside>
  );
}

function ExportDialog({ p, onClose }: { p: RepurposeProject; onClose: () => void }) {
  const [busy, setBusy] = useState<ExportId | null>(null);
  return (
    <Modal title="Export project" onClose={onClose}>
      <p className="hint mb-4">All {p.variations.length === 1 ? "of the variation" : `${p.variations.length} variations`} ({p.variations.map((v) => formatOf(v.format).label).filter((x, i, a) => a.indexOf(x) === i).join(", ")}) and the original content.</p>
      <ul className="border-t border-line">
        {(Object.keys(EXPORTS) as ExportId[]).map((id) => (
          <li key={id} className="flex items-center gap-4 py-3 border-b border-line">
            <span className="flex-1"><strong className="block">{EXPORTS[id].label}</strong><span className="hint">{EXPORTS[id].hint}</span></span>
            <button className="btn" disabled={!!busy} aria-label={`Download ${EXPORTS[id].label}`} onClick={async () => {
              setBusy(id);
              try { await download(p, id); toast(`${EXPORTS[id].label} downloaded`); } catch (e) { toast(errorText(e), true); }
              setBusy(null);
            }}>{busy === id ? <LoaderCircle size={16} className="animate-spin" /> : <Download size={16} />}Download</button>
          </li>
        ))}
        <li className="flex items-center gap-4 py-3">
          <span className="flex-1"><strong className="block">All text</strong><span className="hint">To paste somewhere else</span></span>
          <button className="btn" onClick={() => copy(projectText(p), "All text")}><Copy size={16} />Copy</button>
        </li>
      </ul>
    </Modal>
  );
}
