"use client";
import { Pencil, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Confirm, Modal, toast } from "@/components/ui";
import { errorText } from "@/lib/hooks";
import { FORMATS, GOALS } from "@/lib/hooks-ideas/options";
import { deleteCollection, saveCollection, saveItem, useLibrary } from "@/lib/hooks-ideas/store";
import { blank } from "@/lib/hooks-ideas/tasks";
import type { Collection } from "@/lib/hooks-ideas/types";
import { Frame, Loading, LoadError } from "./Frame";
import { ItemList } from "./ItemCard";

const SHOW = [{ id: "all", label: "Everything" }, { id: "fav", label: "Favourites" }, { id: "idea", label: "Ideas" }, { id: "hook", label: "Hooks" }, { id: "unused", label: "Not used yet" }, { id: "used", label: "Used" }];

export function IdeaLibrary() {
  const { data: lib, error, reload } = useLibrary();
  const router = useRouter(), params = useSearchParams();
  const [q, setQ] = useState("");
  const [edit, setEdit] = useState<Collection | "new" | null>(null);
  const [del, setDel] = useState<Collection | null>(null);
  const get = (k: string) => params.get(k) ?? "";
  const set = (p: Record<string, string>) => {
    const n = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(p)) if (v) n.set(k, v); else n.delete(k);
    router.replace(`/ideas/library${n.size ? `?${n}` : ""}`);
  };
  const write = <button className="btn" onClick={async () => { try { await saveItem(blank({ title: "New idea" })); reload(); toast("New idea added at the top. Open the pencil to fill it in."); set({ show: "", c: "", topic: "", format: "", goal: "", pillar: "" }); setQ(""); } catch (e) { toast(errorText(e), true); } }}>Write one myself</button>;
  if (error) return <Frame title="Your library"><LoadError retry={reload} /></Frame>;
  if (!lib) return <Frame title="Your library"><Loading /></Frame>;
  const show = get("show") || "all", c = lib.collections.find((x) => x.id === get("c")), needle = q.trim().toLowerCase();
  const one = get("item");
  const list = lib.items.filter((i) => (!one || i.id === one) &&
    (show === "all" || (show === "fav" ? i.fav : show === "used" ? i.used : show === "unused" ? !i.used : i.kind === show)) && (!c || i.collections.includes(c.id)) &&
    (["topic", "format", "goal", "pillar"] as const).every((k) => !get(k) || i[k] === get(k)) &&
    `${i.title} ${i.hook} ${i.description} ${i.topic} ${i.notes} ${i.cta} ${i.pillar} ${i.angle ?? ""} ${i.hookCategory ?? ""}`.toLowerCase().includes(needle));
  const values = (k: "topic" | "pillar") => [...new Set(lib.items.map((i) => i[k]).filter(Boolean))].sort((a, b) => a.localeCompare(b));
  const filter = (k: string, label: string, options: string[]) => (
    <select className="field !w-auto max-w-[210px]" aria-label={`Filter by ${label}`} value={get(k)} onChange={(e) => set({ [k]: e.target.value })}>
      <option value="">{`Any ${label}`}</option>{options.map((o) => <option key={o} value={o}>{o.length > 60 ? `${o.slice(0, 60)}…` : o}</option>)}
    </select>
  );
  const filtered = one || needle || show !== "all" || c || ["topic", "format", "goal", "pillar"].some(get);
  return (
    <Frame title="Your library" action={<div className="flex gap-2">{write}<Link href="/ideas/generate" className="btn btn-main">Generate Ideas</Link></div>}>
      <div className="flex flex-wrap gap-2 mb-4">
        {SHOW.map((s) => <button key={s.id} className="chip" aria-pressed={s.id === show} onClick={() => set({ show: s.id === "all" ? "" : s.id })}>{s.label}</button>)}
      </div>
      <div className="flex flex-wrap gap-2 mb-8">
        <input type="search" className="field !w-60 max-sm:!w-full" placeholder="Search ideas, hooks and notes" aria-label="Search the library" value={q} onChange={(e) => setQ(e.target.value)} />
        {filter("topic", "topic", values("topic"))}{filter("format", "format", FORMATS)}{filter("goal", "goal", GOALS)}{filter("pillar", "pillar", values("pillar"))}
      </div>
      <div className="grid lg:grid-cols-[210px_minmax(0,1fr)] gap-x-12 gap-y-6">
        <section aria-label="Collections" className="lg:order-none">
          <h2 className="text-xl mb-2">Collections</h2>
          <ul className="max-lg:flex max-lg:gap-2 max-lg:overflow-x-auto max-lg:pb-1 max-md:-mx-5 max-md:px-5">
            {[null, ...lib.collections].map((x) => {
              const on = (c?.id ?? "") === (x?.id ?? "");
              return <li key={x?.id ?? "all"} className="shrink-0"><button aria-pressed={on} onClick={() => set({ c: x?.id ?? "" })} className={`w-full flex justify-between gap-3 text-left px-3 py-1.5 rounded-lg whitespace-nowrap lg:whitespace-normal ${on ? "bg-blush font-semibold" : "hover:bg-cream"}`}>
                {x?.name ?? "All"}<span className="text-soft font-normal">{x ? lib.items.filter((i) => i.collections.includes(x.id)).length : lib.items.length}</span></button></li>;
            })}
          </ul>
          <button className="btn mt-3" onClick={() => setEdit("new")}>New collection</button>
        </section>
        <div>
          {c && <div className="flex items-center gap-1 mb-4"><h2 className="text-2xl mr-2">{c.name}</h2>
            <button className="btn btn-icon" aria-label={`Rename ${c.name}`} title="Rename" onClick={() => setEdit(c)}><Pencil size={16} /></button>
            <button className="btn btn-icon" aria-label={`Delete ${c.name}`} title="Delete collection" onClick={() => setDel(c)}><Trash2 size={16} /></button></div>}
          {one && list.length > 0 && <button className="btn mb-4" onClick={() => set({ item: "" })}>Show the whole library</button>}
          {list.length ? <ItemList items={list} lib={lib} reload={reload} />
            : !lib.items.length ? <div><p className="mb-4 max-w-[52ch]">Nothing saved yet. Generate a few ideas and keep the ones that make you want to start right away.</p><Link href="/ideas/generate" className="btn btn-main">Generate Ideas</Link></div>
            : c && !needle && !lib.items.some((i) => i.collections.includes(c.id)) ? <p className="text-soft">This collection is empty. Open the pencil on any idea to put it in here.</p>
            : <div><p className="text-soft mb-3">Nothing matches.</p>{filtered && <button className="btn" onClick={() => { setQ(""); router.replace("/ideas/library"); }}>Clear search and filters</button>}</div>}
        </div>
      </div>
      {edit && <Name start={edit === "new" ? "" : edit.name} taken={lib.collections.filter((x) => x !== edit).map((x) => x.name.toLowerCase())} onClose={() => setEdit(null)} onSave={async (name) => {
        try { const id = await saveCollection(edit === "new" ? { name } : { id: edit.id, name }); setEdit(null); reload(); set({ c: id }); } catch (e) { toast(errorText(e), true); }
      }} />}
      {del && <Confirm title="Delete collection?" text={`“${del.name}” disappears. The ideas in it stay in your library.`} action="Delete collection" onClose={() => setDel(null)} onYes={async () => { try { await deleteCollection(del); set({ c: "" }); reload(); toast("Collection deleted"); } catch (e) { toast(errorText(e), true); } }} />}
    </Frame>
  );
}

function Name({ start, taken, onSave, onClose }: { start: string; taken: string[]; onSave: (n: string) => void; onClose: () => void }) {
  const [n, setN] = useState(start);
  const clash = taken.includes(n.trim().toLowerCase());
  return (
    <Modal title={start ? "Rename collection" : "New collection"} onClose={onClose}>
      <form onSubmit={(e) => { e.preventDefault(); if (n.trim() && !clash) onSave(n.trim()); }}>
        <label className="block"><span className="label">Name</span><input className="field" autoFocus maxLength={60} value={n} onChange={(e) => setN(e.target.value)} /></label>
        {clash && <p className="text-roseink mt-2">You already have a collection with this name.</p>}
        <div className="flex justify-end gap-2 mt-6"><button type="button" className="btn" onClick={onClose}>Cancel</button><button type="submit" className="btn btn-main" disabled={!n.trim() || clash}>Save</button></div>
      </form>
    </Modal>
  );
}
