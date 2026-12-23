"use client";
import { ArrowDown, ArrowUp, Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { AUDIENCES } from "@/lib/options";
import { DEFAULT_PILLARS, FORMATS, PILLAR_COLORS } from "@/lib/strategy/data";
import { newPillar, remove, save, usePlanner } from "@/lib/strategy/store";
import type { Pillar } from "@/lib/strategy/types";
import { ColorField, Confirm, Modal, toast } from "../ui";
import { asOptions, attempt, Chips, Empty, withOwn } from "./parts";

export function Pillars() {
  const { pillars, entries, ideas } = usePlanner();
  const [edit, setEdit] = useState<Pillar | null>(null), [del, setDel] = useState<Pillar | null>(null), [drag, setDrag] = useState<number | null>(null);
  function move(from: number, to: number) {
    if (to < 0 || to >= pillars.length || from === to) return;
    const l = [...pillars];
    l.splice(to, 0, ...l.splice(from, 1));
    attempt(() => save("pillars", ...l.map((p, order) => ({ ...p, order }))));
  }
  const used = del ? entries.filter((e) => e.pillarId === del.id).length + ideas.filter((i) => i.pillarId === del.id).length : 0;
  const add = () => setEdit(newPillar(PILLAR_COLORS.find((c) => !pillars.some((p) => p.color === c)) ?? PILLAR_COLORS[0]));
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <p className="text-soft max-w-[60ch]">The themes your content keeps coming back to. The AI spreads every plan across them.</p>
        <button className="btn btn-main" onClick={add}><Plus size={17} />New pillar</button>
      </div>
      {!pillars.length && <Empty title="No pillars left"><p className="mb-5">Create your own, or bring back the six suggestions.</p><button className="btn btn-main" onClick={() => attempt(() => save("pillars", ...DEFAULT_PILLARS), "Suggested pillars restored")}>Restore suggestions</button></Empty>}
      <ol className="grid gap-4">
        {pillars.map((p, i) => (
          <li key={p.id} draggable onDragStart={(e) => { setDrag(i); e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", p.name); }} onDragOver={(e) => drag !== null && e.preventDefault()}
            onDrop={(e) => { e.preventDefault(); if (drag !== null) move(drag, i); setDrag(null); }} onDragEnd={() => setDrag(null)}
            className={`rounded-2xl border border-line p-5 md:p-6 flex flex-wrap md:flex-nowrap gap-x-6 gap-y-3 ${drag === i ? "opacity-40" : ""}`}>
            <i className="w-10 h-10 rounded-full shrink-0" style={{ background: p.color }} />
            <div className="min-w-0 flex-1 basis-60">
              <h2 className="text-xl mb-1">{p.name}</h2>
              <p>{p.description}</p>
              {p.purpose && <p className="text-soft mt-2">{p.purpose}</p>}
              <p className="hint mt-2">{p.formats.join(", ") || "Any format"}. For {p.audience.length === AUDIENCES.length ? "all audiences" : p.audience.join(", ") || "everyone"}.</p>
            </div>
            <div className="flex items-start">
              <button className="btn btn-icon" aria-label={`Move ${p.name} up`} title="Move up" disabled={i === 0} onClick={() => move(i, i - 1)}><ArrowUp size={17} /></button>
              <button className="btn btn-icon" aria-label={`Move ${p.name} down`} title="Move down" disabled={i === pillars.length - 1} onClick={() => move(i, i + 1)}><ArrowDown size={17} /></button>
              <button className="btn btn-icon" aria-label={`Edit ${p.name}`} title="Edit" onClick={() => setEdit(p)}><Pencil size={16} /></button>
              <button className="btn btn-icon" aria-label={`Delete ${p.name}`} title="Delete" onClick={() => setDel(p)}><Trash2 size={16} /></button>
            </div>
          </li>
        ))}
      </ol>
      {edit && <PillarForm start={edit} onClose={() => setEdit(null)} />}
      {del && <Confirm title="Delete pillar?" text={used ? `${used} ${used === 1 ? "entry or idea uses" : "entries and ideas use"} “${del.name}”. They stay, without a pillar.` : `“${del.name}” will be gone for good.`} action="Delete pillar" onClose={() => setDel(null)} onYes={() => attempt(() => remove("pillars", del.id), "Pillar deleted")} />}
    </>
  );
}

function PillarForm({ start, onClose }: { start: Pillar; onClose: () => void }) {
  const [p, setP] = useState(start), [error, setError] = useState("");
  const set = (x: Partial<Pillar>) => { setP({ ...p, ...x }); setError(""); };
  return (
    <Modal wide title={start.name ? "Edit pillar" : "New pillar"} onClose={onClose}>
      <form className="grid gap-5" onSubmit={async (e) => {
        e.preventDefault();
        if (!p.name.trim()) return setError("Give the pillar a name first.");
        if (await attempt(() => save("pillars", { ...p, name: p.name.trim() }))) { toast("Pillar saved"); onClose(); }
      }}>
        <label className="block"><span className="label">Name</span><input className="field text-lg" maxLength={100} autoFocus value={p.name} onChange={(e) => set({ name: e.target.value })} /></label>
        <div className="grid md:grid-cols-2 gap-5">
          <label className="block"><span className="label">Description</span><textarea className="field" rows={3} maxLength={600} value={p.description} onChange={(e) => set({ description: e.target.value })} /></label>
          <label className="block"><span className="label">Strategic purpose</span><textarea className="field" rows={3} maxLength={600} value={p.purpose} onChange={(e) => set({ purpose: e.target.value })} /></label>
        </div>
        <ColorField label="Color" value={p.color} swatches={PILLAR_COLORS} onChange={(color) => set({ color })} />
        <Chips label="Suggested formats" options={asOptions(FORMATS)} value={p.formats} onChange={(formats) => set({ formats })} />
        <Chips label="Target audience" options={withOwn(AUDIENCES, start.audience)} value={p.audience} onChange={(audience) => set({ audience })} />
        <div className="flex items-center justify-end gap-2">{error && <p role="alert" className="text-roseink font-semibold mr-auto">{error}</p>}<button type="button" className="btn" onClick={onClose}>Cancel</button><button type="submit" className="btn btn-main">Save pillar</button></div>
      </form>
    </Modal>
  );
}
