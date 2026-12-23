"use client";
import { CheckCheck, CalendarPlus, Copy, LoaderCircle, Sparkles, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { errorText } from "@/lib/hooks";
import { AUDIENCES, CTAS, GOALS } from "@/lib/options";
import { ENTRY_STATUSES, FORMATS, IDEA_STATUSES } from "@/lib/strategy/data";
import { today } from "@/lib/strategy/dates";
import { duplicate, newEntry, newIdea, publish, remove, save, usePlanner, writeCaption } from "@/lib/strategy/store";
import type { Content, Entry, EntryStatus, Format, Idea, IdeaStatus } from "@/lib/strategy/types";
import { Modal, Select, toast } from "../ui";
import { Chips, Empty, withOwn } from "./parts";
import { plannerUrl } from "./Planner";
import { StudioActions } from "./StudioActions";

/** Creates or edits a calendar entry or a library idea. */
export function ContentDialog({ kind, id, date, onClose }: { kind: "entries" | "ideas"; id: string; date: string; onClose: () => void }) {
  const [start] = useState<Entry | Idea | undefined>(() => (id === "new" ? (kind === "entries" ? newEntry(date) : newIdea()) : usePlanner.getState()[kind].find((x) => x.id === id)));
  if (!start) return <Modal title="Not found" onClose={onClose}><Empty title="It’s gone">This was deleted, or saved in another browser.</Empty></Modal>;
  return <Form kind={kind} start={start} isNew={id === "new"} onClose={onClose} />;
}

function Form({ kind, start, isNew, onClose }: { kind: "entries" | "ideas"; start: Entry | Idea; isNew: boolean; onClose: () => void }) {
  const router = useRouter(), pillars = usePlanner((s) => s.pillars);
  const [x, setX] = useState(start), [error, setError] = useState(""), [ask, setAsk] = useState<"discard" | "delete" | null>(null), [writing, setWriting] = useState(false);
  const entry = kind === "entries" ? (x as Entry) : null, type = entry ? "entry" : "idea";
  const set = (p: Partial<Entry> | Partial<Idea>) => { setX((v) => ({ ...v, ...p }) as Entry | Idea); setError(""); setAsk(null); };
  const dirty = JSON.stringify(x) !== JSON.stringify(start);

  async function store(next = x): Promise<boolean> {
    if (!next.title.trim()) { setError("Give it a title first."); return false; }
    if ("date" in next && !/^\d{4}-\d\d-\d\d$/.test(next.date)) { setError("Choose a date."); return false; }
    try { await save(kind, { ...next, title: next.title.trim() } as Entry & Idea); return true; } catch (e) { setError(errorText(e)); return false; }
  }
  const run = async (fn: () => Promise<unknown>) => { try { await fn(); } catch (e) { setError(errorText(e)); } };
  const textField = (k: "topic" | "hook" | "keyMessage" | "purpose", label: string, rows = 2, hint = "") => (
    <label className="block"><span className="label">{label}</span><textarea className="field" rows={rows} maxLength={k === "topic" ? 1500 : k === "hook" ? 500 : 1000} value={x[k]} onChange={(e) => set({ [k]: e.target.value })} />{hint && <span className="hint">{hint}</span>}</label>
  );
  const goals = GOALS.includes(x.goal) ? GOALS : [x.goal, ...GOALS];

  return (
    <Modal wide title={isNew ? (entry ? "New calendar entry" : "New idea") : entry ? "Edit strategy entry" : "Edit idea"} onClose={() => (dirty && ask !== "discard" ? setAsk("discard") : onClose())}>
      <form className="grid gap-5" onSubmit={async (e) => { e.preventDefault(); if (await store()) { toast("Saved"); onClose(); } }}>
        {!isNew && (
          <div className="flex flex-wrap gap-2 pb-5 border-b border-line">
            <StudioActions type={type} item={x} before={() => (dirty ? store() : Promise.resolve(true))} />
            {entry && entry.status !== "Published" && <button type="button" className="btn" onClick={async () => { if (await store()) await run(async () => { await publish(entry); toast("Marked as published"); onClose(); }); }}><CheckCheck size={17} />Mark as Published</button>}
            {!entry && <button type="button" className="btn" onClick={async () => { if (await store({ ...x, status: x.status === "New" ? "Scheduled" : x.status } as Idea)) await run(async () => { const e = { ...newEntry(today(), x), projectId: x.projectId, reelId: x.reelId }; await save("entries", e); router.replace(plannerUrl("calendar", { entry: e.id })); }); }}><CalendarPlus size={17} />Add to calendar</button>}
            <button type="button" className="btn" onClick={async () => { if (!dirty || (await store())) await run(async () => { const c = duplicate(x); await save(kind, c as Entry & Idea); toast("Duplicated"); onClose(); }); }}><Copy size={16} />Duplicate</button>
            <button type="button" className="btn" onClick={() => setAsk("delete")}><Trash2 size={16} />Delete</button>
          </div>
        )}
        <label className="block"><span className="label">Title</span><input className="field text-lg" maxLength={200} autoFocus={isNew} value={x.title} onChange={(e) => set({ title: e.target.value })} /></label>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {entry && <label className="block"><span className="label">Planned date</span><input type="date" className="field" value={entry.date} onChange={(e) => set({ date: e.target.value })} /></label>}
          <Select label="Status" value={x.status} options={entry ? ENTRY_STATUSES : IDEA_STATUSES} onChange={(v) => set({ status: v as EntryStatus & IdeaStatus })} />
          <Select label="Format" value={x.format} options={FORMATS} onChange={(v) => set({ format: v as Format })} />
          <Select label="Content pillar" value={x.pillarId} options={[...(pillars.some((p) => p.id === x.pillarId) ? [] : [{ id: x.pillarId, label: "No pillar" }]), ...pillars.map((p) => ({ id: p.id, label: p.name }))]} onChange={(pillarId) => set({ pillarId })} />
          {!entry && <Select label="Strategic goal" value={x.goal} options={goals} onChange={(goal) => set({ goal })} />}
        </div>
        <div className="grid md:grid-cols-2 gap-5">
          {textField("topic", "Main topic", 3, "What the post is about. The studios use it as the briefing.")}
          {textField("hook", "Hook", 3)}
          {textField("keyMessage", "Key message")}
          {textField("purpose", "Strategic purpose")}
          <label className="block"><span className="label">CTA</span><input className="field" maxLength={300} list="cta-list" value={x.cta} onChange={(e) => set({ cta: e.target.value })} /><datalist id="cta-list">{CTAS.filter((c) => c !== "Custom CTA").map((c) => <option key={c} value={c} />)}</datalist></label>
          {entry && <Select label="Strategic goal" value={x.goal} options={goals} onChange={(goal) => set({ goal })} />}
        </div>
        <Chips label="Target audience" options={withOwn(AUDIENCES, [...start.audience, ...x.audience])} value={x.audience} onChange={(audience) => set({ audience })} />
        <div>
          <div className="flex items-end justify-between mb-1.5 gap-3">
            <label className="label !mb-0" htmlFor="caption">Caption</label>
            <button type="button" className="btn" disabled={writing || (x.topic || x.title).trim().length < 3} onClick={async () => { setWriting(true); setError(""); try { const caption = await writeCaption(x as Content); set({ caption }); } catch (e) { setError(errorText(e)); } setWriting(false); }}>
              {writing ? <LoaderCircle size={16} className="animate-spin" /> : <Sparkles size={16} />}{writing ? "Writing" : x.caption ? "Rewrite with AI" : "Write with AI"}</button>
          </div>
          <textarea id="caption" className="field" rows={6} maxLength={5000} value={x.caption} disabled={writing} onChange={(e) => set({ caption: e.target.value })} />
        </div>
        <div className="flex flex-wrap items-center justify-end gap-2" aria-live="polite">
          {error && <p className="text-roseink font-semibold mr-auto" role="alert">{error}</p>}
          {ask ? (
            <>
              <p className="mr-auto font-semibold">{ask === "delete" ? `Delete “${start.title}” for good?` : "Close without saving your changes?"}</p>
              <button key="keep" type="button" className="btn" onClick={() => setAsk(null)}>Keep editing</button>
              <button key="yes" type="button" className="btn btn-main" onClick={() => (ask === "discard" ? onClose() : run(async () => { await remove(kind, start.id); toast("Deleted"); onClose(); }))}>{ask === "delete" ? "Delete" : "Discard changes"}</button>
            </>
          ) : (
            <>
              <button key="cancel" type="button" className="btn" onClick={() => (dirty ? setAsk("discard") : onClose())}>Cancel</button>
              {/* Own keys: otherwise React turns the clicked "Keep editing" into this button, and the form is sent. */}
              <button key="save" type="submit" className="btn btn-main" disabled={writing}>Save</button>
            </>
          )}
        </div>
      </form>
    </Modal>
  );
}
