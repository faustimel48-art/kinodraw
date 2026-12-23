"use client";
import { ArrowUpRight, Copy, LoaderCircle, Plus, Send, Sparkles, Trash2, Undo2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Confirm, toast } from "@/components/ui";
import { errorText } from "@/lib/hooks";
import { blank, formatOf, kindOf, sectionLabel } from "@/lib/repurpose/formats";
import { linkAlive, linkUrl, toCarousel, toReel } from "@/lib/repurpose/handoff";
import { ACTIONS, toneInstruction, TONES, type ActionId } from "@/lib/repurpose/options";
import { change, changeVariation, dismissError, editField, flushRepurpose, jobKey, rewrite, swapBefore, useJobs } from "@/lib/repurpose/store";
import { postText, scriptOf, sectionText, variationText } from "@/lib/repurpose/text";
import type { Link as Sent, RepurposeProject, Section, Variation } from "@/lib/repurpose/types";
import type { Pillar } from "@/lib/strategy/types";
import { uid } from "@/lib/types";
import { copy } from "./shared";

const STUDIO = { carousel: { name: "Carousel Studio", send: toCarousel }, reel: { name: "Reel Studio", send: toReel } } as const;

export function VariationEditor({ p, v, pillars, onOpen }: { p: RepurposeProject; v: Variation; pillars: Pillar[]; onOpen: (id: string) => void }) {
  const router = useRouter(), f = formatOf(v.format);
  const busyAll = useJobs((s) => !!s.busy[v.id]), error = useJobs((s) => s.errors[v.id]);
  const busyPart = useJobs((s) => Object.keys(s.busy).some((k) => k.startsWith(`${v.id}:`)));
  const [ask, setAsk] = useState<{ title: string; text: string; action: string; run: () => void } | null>(null);
  const [custom, setCustom] = useState(""), [sending, setSending] = useState(false);
  const [alive, setAlive] = useState<Sent[]>([]);
  useEffect(() => { let on = true; Promise.all(v.links.map(async (l) => ((await linkAlive(l)) ? l : null))).then((x) => on && setAlive(x.filter((l): l is Sent => !!l))); return () => { on = false; }; }, [v.links]);
  const studio = v.format === "carousel" || v.format === "reel" ? STUDIO[v.format] : null;
  const link = studio && alive.findLast((l) => l.module === v.format), entries = alive.filter((l) => l.module === "calendar");
  const up = (fn: (v: Variation) => Variation) => { changeVariation(p.id, v.id, fn); };

  /** Hand-made edits are only replaced after a yes. */
  async function run(instruction: string, done: string, sid?: string) {
    const parts = sid ? v.sections.filter((s) => s.id === sid) : v.sections, edited = parts.filter((s) => s.edited);
    const go = async () => { if (await rewrite(p.id, v.id, instruction, sid)) toast(done); };
    if (!edited.length) return go();
    setAsk({
      title: "Replace your own edits?", action: "Replace",
      text: `You changed ${edited.length > 3 ? `${edited.length} parts` : edited.map((s) => sectionLabel(v, s)).join(", ")} by hand. The AI writes a new version from your text and replaces it. “Undo AI change” brings yours back.`,
      run: go,
    });
  }
  function act(a: ActionId) {
    const only = a === "hook" ? f.hook : a === "cta" ? f.cta : undefined, s = only ? v.sections.find((x) => x.kind === only) : undefined;
    if (only && !s) return toast("That part was removed from this variation.", true);
    run(ACTIONS[a].instruction, `${ACTIONS[a].label}: done`, s?.id);
  }
  async function send() {
    if (!studio || sending) return;
    setSending(true);
    try { const url = await studio.send(p, v); await flushRepurpose(); router.push(url); } catch (e) { toast(errorText(e), true); setSending(false); }
  }
  function duplicate() {
    const id = uid() + uid(), now = Date.now();
    change(p.id, (x) => { const i = x.variations.findIndex((y) => y.id === v.id); return { ...x, variations: x.variations.toSpliced(i + 1, 0, { ...structuredClone(v), id, title: `${v.title} (copy)`, links: [], before: undefined, createdAt: now, updatedAt: now }) }; });
    onOpen(id);
    toast("Variation duplicated");
  }
  const remove = () => setAsk({ title: "Delete variation?", action: "Delete variation", text: `“${v.title}” will be gone for good. Copies in a studio or the calendar stay.`, run: () => { change(p.id, (x) => ({ ...x, variations: x.variations.filter((y) => y.id !== v.id) })); toast("Variation deleted"); } });
  const post = v.format !== "stories" && v.format !== "snippets" ? postText(v) : "", script = v.format === "reel" ? scriptOf(v) : "";

  return (
    <section role="tabpanel" aria-label={v.title}>
      <div className="flex flex-wrap items-center gap-2 mb-4">
        <input aria-label="Variation title" maxLength={100} className="flex-1 basis-56 min-w-0 font-serif font-semibold text-2xl bg-transparent rounded-md hover:bg-cream -ml-2 px-2 py-1" value={v.title} onChange={(e) => up((x) => ({ ...x, title: e.target.value }))} />
        {studio && (link
          ? <><Link href={linkUrl(link)} className="btn btn-main">Open in {studio.name}<ArrowUpRight size={16} /></Link><button className="btn" disabled={sending || busyAll} onClick={() => setAsk({ title: "Send again?", action: "Send again", text: `This creates another project in ${studio.name} with the current text. The one you already have there stays as it is.`, run: send })}>Send again</button></>
          : <button className="btn btn-main" disabled={sending || busyAll} onClick={send}>{sending ? <LoaderCircle size={16} className="animate-spin" /> : <ArrowUpRight size={16} />}Open in {studio.name}</button>)}
      </div>

      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 mb-5">
        <label className="flex items-center gap-2"><span className="hint">Supports</span>
          <select className="field !w-auto max-w-52" aria-label="Pillar of this variation" value={v.pillarId ?? ""} onChange={(e) => up((x) => ({ ...x, pillarId: e.target.value || undefined }))}>
            <option value="">{pillars.find((x) => x.id === p.pillarId)?.name ?? "No pillar"} (project)</option>
            {pillars.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
          </select>
        </label>
        <span className="hint">Status: {v.status}</span>
        {entries.map((l) => <Link key={l.id} href={linkUrl(l)} className="underline underline-offset-4">In the calendar</Link>)}
        {v.demo && <span className="hint">Demo: your own sentences, not rewritten</span>}
      </div>

      <div className="rounded-xl bg-cream p-4 mb-7 grid gap-3">
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="AI actions for the whole variation">
          <Sparkles size={17} className="text-roseink" />
          {(Object.keys(ACTIONS) as ActionId[]).filter((a) => (a !== "hook" || f.hook) && (a !== "cta" || f.cta)).map((a) => <button key={a} className="chip" disabled={busyAll || busyPart} onClick={() => act(a)}>{ACTIONS[a].label}</button>)}
          <select className="field !w-auto !rounded-full !py-1.5 !text-[14px]" aria-label="Change tone" disabled={busyAll || busyPart} value="" onChange={(e) => run(toneInstruction(e.target.value), `Tone changed to ${e.target.value.toLowerCase()}`)}>
            <option value="" disabled>Change tone</option>{TONES.map((t) => <option key={t}>{t}</option>)}
          </select>
          {v.before && <button className="btn !min-h-9 sm:ml-auto" disabled={busyAll || busyPart} onClick={() => { swapBefore(p.id, v.id); toast("Switched to the other version"); }}><Undo2 size={15} />Undo AI change</button>}
        </div>
        <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (custom.trim()) { run(custom.trim(), "Rewritten"); setCustom(""); } }}>
          <input className="field" maxLength={900} disabled={busyAll || busyPart} value={custom} onChange={(e) => setCustom(e.target.value)} placeholder="Or say what should change" aria-label="Your instruction" />
          <button className="btn" type="submit" disabled={busyAll || busyPart || !custom.trim()} aria-label="Rewrite with this instruction"><Send size={16} /></button>
        </form>
        {busyAll && <p role="status" className="flex items-center gap-2"><LoaderCircle size={16} className="animate-spin" />Rewriting this variation</p>}
        {error && <p role="alert" className="flex items-center gap-3 text-roseink"><span className="flex-1">{error}</span><button className="underline" onClick={() => dismissError(v.id)}>Close</button></p>}
      </div>

      <fieldset disabled={busyAll} className="grid gap-7 disabled:opacity-60">
        {f.kinds.map((k) => {
          const list = v.sections.filter((s) => s.kind === k.key);
          return (
            <div key={k.key} className="contents">
              {list.map((s) => <Part key={s.id} p={p} v={v} s={s} run={run} />)}
              {k.min && list.length < k.max! && (
                <button className="btn justify-self-start" onClick={() => up((x) => { const at = x.sections.findLastIndex((s) => f.kinds.findIndex((y) => y.key === s.kind) <= f.kinds.indexOf(k)) + 1; return { ...x, sections: x.sections.toSpliced(at, 0, { ...blank(k), edited: true }) }; })}><Plus size={15} />Add {k.label.toLowerCase()}</button>
              )}
            </div>
          );
        })}
        {script && (
          <div>
            <div className="flex items-center justify-between mb-1.5"><h3 className="label !mb-0">Full script</h3><button className="btn btn-icon" aria-label="Copy full script" title="Copy" onClick={() => copy(script, "Script")}><Copy size={15} /></button></div>
            <p className="whitespace-pre-wrap rounded-lg border border-line px-4 py-3 text-[16px] leading-relaxed">{script}</p>
            <p className="hint mt-1.5">Follows from the voiceover of each scene. Edit it there.</p>
          </div>
        )}
      </fieldset>

      <div className="flex flex-wrap gap-2 mt-9 pt-5 border-t border-line">
        <button className="btn btn-main" onClick={async () => { up((x) => ({ ...x, status: "Draft" })); await flushRepurpose(); toast("Saved as draft"); }}>Save as draft</button>
        <button className="btn" onClick={() => { up((x) => ({ ...x, status: x.status === "Ready" ? "Draft" : "Ready" })); toast(v.status === "Ready" ? "Back to draft" : "Marked as ready"); }}>{v.status === "Ready" ? "Back to draft" : "Mark as ready"}</button>
        <button className="btn" onClick={() => copy(variationText(v), v.title)}><Copy size={16} />Copy text</button>
        {post && ["carousel", "reel", "post"].includes(v.format) && <button className="btn" onClick={() => copy(post, "Caption")}><Copy size={16} />Copy caption</button>}
        <button className="btn" onClick={duplicate}>Duplicate</button>
        <button className="btn" disabled={busyAll || busyPart} onClick={remove}><Trash2 size={16} />Delete</button>
      </div>
      {ask && <Confirm {...ask} onYes={ask.run} onClose={() => setAsk(null)} />}
    </section>
  );
}

function Part({ p, v, s, run }: { p: RepurposeProject; v: Variation; s: Section; run: (instruction: string, done: string, sid?: string) => void }) {
  const [open, setOpen] = useState(false), [custom, setCustom] = useState("");
  const key = jobKey(v.id, s.id), busy = useJobs((x) => !!x.busy[key]), error = useJobs((x) => x.errors[key]);
  const f = formatOf(v.format), k = kindOf(v.format, s.kind), label = sectionLabel(v, s), text = sectionText(v, s);
  if (!k) return null;
  const actions = (Object.keys(ACTIONS) as ActionId[]).filter((a) => (a !== "hook" || f.hook === s.kind) && (a !== "cta" || f.cta === s.kind));
  const go = (instruction: string) => run(instruction, `${label} rewritten`, s.id);
  return (
    <div role="group" aria-label={label}>
      <div className="flex items-center gap-1 mb-1.5">
        <h3 className="label !mb-0 flex-1">{label}{s.edited && <span className="hint font-normal"> edited by you</span>}</h3>
        {busy && <span role="status" className="hint flex items-center gap-1.5"><LoaderCircle size={14} className="animate-spin" />Rewriting</span>}
        <button className="btn btn-icon" aria-expanded={open} aria-label={`Rewrite ${label}`} title="Rewrite with AI" disabled={busy} onClick={() => setOpen(!open)}><Sparkles size={15} /></button>
        <button className="btn btn-icon" aria-label={`Copy ${label}`} title="Copy" disabled={!text} onClick={() => copy(text, label)}><Copy size={15} /></button>
        {k.min && <button className="btn btn-icon" aria-label={`Remove ${label}`} title="Remove" disabled={busy || v.sections.filter((x) => x.kind === s.kind).length < 2} onClick={() => { changeVariation(p.id, v.id, (x) => ({ ...x, before: x.sections, sections: x.sections.filter((y) => y.id !== s.id) })); toast(`${label} removed. “Undo AI change” brings it back.`); }}><Trash2 size={15} /></button>}
      </div>
      {open && !busy && (
        <div className="flex flex-wrap items-center gap-2 mb-3">
          {actions.map((a) => <button key={a} className="chip !py-1 !px-3" onClick={() => { setOpen(false); go(ACTIONS[a].instruction); }}>{ACTIONS[a].label}</button>)}
          <select className="field !w-auto !rounded-full !py-1 !text-[14px]" aria-label={`Change tone of ${label}`} value="" onChange={(e) => { setOpen(false); go(toneInstruction(e.target.value)); }}><option value="" disabled>Change tone</option>{TONES.map((t) => <option key={t}>{t}</option>)}</select>
          <form className="flex gap-2 flex-1 basis-56" onSubmit={(e) => { e.preventDefault(); if (custom.trim()) { setOpen(false); go(custom.trim()); setCustom(""); } }}>
            <input className="field !py-1" maxLength={900} value={custom} onChange={(e) => setCustom(e.target.value)} placeholder="Say what should change" aria-label={`Instruction for ${label}`} />
            <button className="btn btn-icon" type="submit" disabled={!custom.trim()} aria-label={`Rewrite ${label} with this instruction`}><Send size={15} /></button>
          </form>
        </div>
      )}
      {error && <p role="alert" className="flex gap-3 text-roseink mb-2"><span className="flex-1">{error}</span><button className="underline" onClick={() => dismissError(key)}>Close</button></p>}
      <div className={`grid gap-2.5 ${k.fields.length === 3 ? "sm:grid-cols-2" : ""}`}>
        {k.fields.map((x, i) => (
          <label key={x.key} className={`block ${k.fields.length === 3 && !i ? "sm:col-span-2" : ""}`}>
            <span className={k.fields.length > 1 ? "hint block mb-1" : "sr-only"}>{x.label}</span>
            <textarea className={`field field-sizing-content ${x.key === "headline" ? "font-serif font-semibold text-lg leading-snug" : ""}`} rows={x.rows} maxLength={8000} disabled={busy} value={s.fields[x.key] ?? ""} onChange={(e) => editField(p.id, v.id, s.id, x.key, e.target.value)} />
          </label>
        ))}
      </div>
    </div>
  );
}
