"use client";
import { Bookmark, BookmarkCheck, Check, CheckCheck, Copy, CopyPlus, Pencil, Star, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Confirm, Modal, Select, toast } from "@/components/ui";
import { errorText } from "@/lib/hooks";
import { FORMATS, GOALS } from "@/lib/hooks-ideas/options";
import { addToStrategy, deleteRow, duplicateItem, getItem, saveCollection, saveItem, usePillars, type Library } from "@/lib/hooks-ideas/store";
import { TARGETS } from "@/lib/hooks-ideas/targets";
import { today } from "@/lib/strategy/dates";
import type { Item } from "@/lib/hooks-ideas/types";
import { Audience } from "./Frame";

/** One idea or hook, wherever it appears. `item` is the generated version; a saved one from the library wins over it. */
export function ItemCard({ item, lib, reload }: { item: Item; lib: Library; reload: () => void }) {
  const router = useRouter();
  const saved = lib.items.find((x) => x.id === item.id);
  const i = saved ?? item;
  const [dialog, setDialog] = useState<"" | "edit" | "delete" | "strategy">("");
  const act = async (run: () => Promise<unknown>, done = "") => { try { await run(); if (done) toast(done); reload(); } catch (e) { toast(errorText(e), true); } };
  const hookOnly = i.kind === "hook";
  const meta = [i.format, i.goal, i.pillar, i.audience.join(", ")].filter(Boolean);
  return (
    <article className="py-7 grid lg:grid-cols-[minmax(0,1fr)_210px] gap-x-12 gap-y-5" aria-label={hookOnly ? i.hook : i.title}>
      <div>
        <p className="hint flex flex-wrap gap-x-3 mb-2">
          {(hookOnly ? i.hookCategory && `${i.hookCategory} hook` : i.angle) && <span className="text-roseink font-semibold">{hookOnly ? `${i.hookCategory} hook` : i.angle}</span>}
          {i.demo && <span>Sample text</span>}
          {i.used && <span className="inline-flex items-center gap-1"><CheckCheck size={15} />Used{i.sent.length > 0 && `: ${i.sent.map((s) => TARGETS.find((t) => t.id === s.to)?.place).filter(Boolean).join(", ")}`}</span>}
        </p>
        <p className="font-serif font-semibold text-[25px] leading-[1.2] tracking-[-0.015em] text-balance max-w-[30ch]">{i.hook || i.title}</p>
        {!hookOnly && i.hook && <h3 className="font-semibold mt-4">{i.title}</h3>}
        {i.description && <p className="mt-1 max-w-[64ch] whitespace-pre-line">{i.description}</p>}
        {!hookOnly && i.cta && <p className="mt-2 max-w-[64ch]"><span className="text-soft">CTA: </span>{i.cta}</p>}
        {hookOnly && i.topic && <p className="text-soft mt-2 max-w-[64ch] line-clamp-2">{i.topic}</p>}
        <p className="hint mt-3">{meta.join(" · ")}</p>
        {i.notes && <p className="mt-3 border-l-2 border-rose pl-3 max-w-[60ch] whitespace-pre-line">{i.notes}</p>}
        {i.collections.length > 0 && <p className="hint mt-2">In {i.collections.map((c) => lib.collections.find((x) => x.id === c)?.name).filter(Boolean).join(", ")}</p>}
        <div className="flex flex-wrap items-center sm:gap-1 mt-4 -ml-2">
          {saved ? <span className="inline-flex items-center gap-1.5 px-2 font-semibold text-[14px]"><BookmarkCheck size={17} /><span className="max-sm:sr-only">Saved</span></span>
            : <button className="btn ml-2 mr-1" onClick={() => act(() => saveItem(i), "Saved to your library")}><Bookmark size={16} />Save {hookOnly ? "hook" : "Idea"}</button>}
          <button className="btn btn-icon" aria-pressed={i.fav} title="Favourite" aria-label={i.fav ? "Remove from favourites" : "Save as favourite"} onClick={() => act(() => saveItem({ ...i, fav: !i.fav }), i.fav ? "" : "Saved to favourites")}>
            <Star size={17} className={i.fav ? "fill-rose text-rose" : ""} /></button>
          <button className="btn btn-icon" title="Copy text" aria-label="Copy text" onClick={() => navigator.clipboard.writeText(hookOnly ? i.hook : [i.title, i.hook, i.description, i.cta].filter(Boolean).join("\n\n")).then(() => toast("Copied"), () => toast("Copying isn’t allowed here. Select the text instead.", true))}><Copy size={16} /></button>
          <button className="btn btn-icon" title="Edit, notes and collections" aria-label="Edit, notes and collections" onClick={() => setDialog("edit")}><Pencil size={16} /></button>
          {saved && <>
            <button className="btn btn-icon" aria-pressed={i.used} title={i.used ? "Mark as not used" : "Mark as used"} aria-label={i.used ? "Mark as not used" : "Mark as used"} onClick={() => act(() => saveItem({ ...i, used: !i.used, sent: i.used ? [] : i.sent }))}><Check size={17} className={i.used ? "text-roseink" : ""} /></button>
            <button className="btn btn-icon" title="Duplicate" aria-label="Duplicate" onClick={() => act(() => duplicateItem(i), "Duplicated")}><CopyPlus size={16} /></button>
            <button className="btn btn-icon" title="Delete" aria-label="Delete" onClick={() => setDialog("delete")}><Trash2 size={16} /></button>
          </>}
        </div>
      </div>
      <div className="flex flex-wrap lg:flex-col content-start gap-x-5 gap-y-1 lg:border-l border-line lg:pl-6 [&>*]:py-1 [&>*]:text-left [&>*]:underline-offset-4">
        {TARGETS.map((t) => (
          <button key={t.id} className="font-semibold hover:underline" onClick={async () => {
            try { if (!saved) { await saveItem(i); if (!t.href) reload(); } if (t.href) router.push(t.href(i.id)); else setDialog("strategy"); } catch (e) { toast(errorText(e), true); }
          }}>{t.label}</button>
        ))}
        <span className="lg:mt-2 flex flex-wrap lg:flex-col gap-x-5 gap-y-2 text-soft [&>a:hover]:text-mocha [&>a:hover]:underline underline-offset-4">
          <Link href={`/ideas/angles?topic=${encodeURIComponent(i.topic || i.title)}`}>Find other angles</Link>
          {i.hook && <Link href={`/ideas/improve?${saved ? `item=${i.id}` : `hook=${encodeURIComponent(i.hook)}&topic=${encodeURIComponent(i.topic)}`}`}>Improve the hook</Link>}
          <button className="text-left hover:underline hover:text-mocha" onClick={async () => { try { if (!saved) await saveItem(i); router.push(`/ideas/assistant?item=${i.id}`); } catch (e) { toast(errorText(e), true); } }}>Ask the assistant</button>
        </span>
      </div>
      {dialog === "strategy" && <AddToStrategy item={i} onClose={() => setDialog("")} onDone={reload} />}
      {dialog === "edit" && <EditItem item={i} isSaved={!!saved} lib={lib} onClose={() => setDialog("")} onSaved={reload} />}
      {dialog === "delete" && <Confirm title={hookOnly ? "Delete hook?" : "Delete idea?"} text={`“${hookOnly ? i.hook : i.title}” and its notes will be gone from your library.`} action="Delete" onClose={() => setDialog("")} onYes={() => act(() => deleteRow(i.id), "Deleted")} />}
    </article>
  );
}

function AddToStrategy({ item, onClose, onDone }: { item: Item; onClose: () => void; onDone: () => void }) {
  const [date, setDate] = useState(today());
  const [busy, setBusy] = useState(false);
  const before = item.sent.some((s) => s.to === "strategy");
  const add = async (day: string) => {
    setBusy(true);
    try { await addToStrategy(item, day); toast(day ? "Added to your calendar" : "Added to the planner’s ideas"); onDone(); onClose(); } catch (e) { toast(errorText(e), true); setBusy(false); }
  };
  return (
    <Modal title="Add to Content Strategy" onClose={onClose}>
      {before && <p className="mb-4">This is already in your strategy. Adding it again creates a second entry.</p>}
      <form onSubmit={(e) => { e.preventDefault(); if (date) add(date); }} className="flex items-end gap-2">
        <label className="block flex-1"><span className="label">Post on</span><input type="date" required className="field" value={date} onChange={(e) => setDate(e.target.value)} /></label>
        <button type="submit" className="btn btn-main !min-h-[42px]" disabled={busy || !date}>Add to calendar</button>
      </form>
      <button className="btn mt-5" disabled={busy} onClick={() => add("")}>No date yet, add to planner ideas</button>
    </Modal>
  );
}

function EditItem({ item, isSaved, lib, onClose, onSaved }: { item: Item; isSaved: boolean; lib: Library; onClose: () => void; onSaved: () => void }) {
  const [v, setV] = useState(item);
  const [name, setName] = useState("");
  const [ask, setAsk] = useState<"" | "discard" | "conflict">("");
  const pillars = usePillars();
  const set = (p: Partial<Item>) => setV((x) => ({ ...x, ...p }));
  const dirty = JSON.stringify(v) !== JSON.stringify(item);
  const close = () => (dirty ? setAsk("discard") : onClose());
  const problem = !(v.kind === "hook" ? v.hook : v.title).trim() ? (v.kind === "hook" ? "Write the hook first." : "Give the idea a title.") : !v.audience.length ? "Choose at least one audience." : "";
  async function save(force = false) {
    if (problem) return toast(problem, true);
    try {
      const now = await getItem(item.id);
      if (!force && isSaved && now && now.updatedAt !== item.updatedAt) return setAsk("conflict");
      await saveItem(v); toast("Saved"); onSaved(); onClose();
    } catch (e) { toast(errorText(e), true); }
  }
  const area = (label: string, k: "hook" | "description" | "cta" | "notes" | "title" | "topic", rows: number) => (
    <label className="block sm:col-span-2"><span className="label">{label}</span>
      {rows > 1 ? <textarea className="field" rows={rows} maxLength={2500} value={v[k]} onChange={(e) => set({ [k]: e.target.value })} /> : <input className="field" maxLength={290} value={v[k]} onChange={(e) => set({ [k]: e.target.value })} />}
    </label>
  );
  return (
    <Modal title={item.kind === "hook" ? "Edit hook" : "Edit idea"} onClose={close} wide>
      <form onSubmit={(e) => { e.preventDefault(); save(); }} className="grid sm:grid-cols-2 gap-5">
        {item.kind === "idea" && area("Title", "title", 1)}
        {area("Hook", "hook", 2)}
        {item.kind === "idea" && area("Description", "description", 3)}
        {area("Topic", "topic", 1)}
        <Select label="Format" value={v.format} options={[...new Set([...FORMATS, v.format])]} onChange={(format) => set({ format })} />
        <Select label="Goal" value={v.goal} options={[...new Set([...GOALS, v.goal])]} onChange={(goal) => set({ goal })} />
        <Select label="Content pillar" value={v.pillar} options={[...(v.pillar ? [] : [{ id: "", label: "None" }]), ...new Set([...pillars, v.pillar].filter(Boolean))]} onChange={(pillar) => set({ pillar })} />
        <label className="block"><span className="label">CTA</span><input className="field" maxLength={290} value={v.cta} onChange={(e) => set({ cta: e.target.value })} /></label>
        <div className="sm:col-span-2"><Audience value={v.audience} onChange={(audience) => set({ audience })} /></div>
        <div className="sm:col-span-2" role="group" aria-label="Collections">
          <span className="label">Collections</span>
          <div className="flex flex-wrap gap-2 items-center">
            {lib.collections.map((c) => <button type="button" key={c.id} className="chip" aria-pressed={v.collections.includes(c.id)} onClick={() => set({ collections: v.collections.includes(c.id) ? v.collections.filter((x) => x !== c.id) : [...v.collections, c.id] })}>{c.name}</button>)}
            <input className="field !w-44 !rounded-full" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} placeholder="New collection" aria-label="New collection" onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); add(); } }} />
            {name.trim() && <button type="button" className="btn" onClick={add}>Add</button>}
          </div>
        </div>
        {area("Notes", "notes", 3)}
        <div className="sm:col-span-2 flex justify-end gap-2">
          <button type="button" className="btn" onClick={close}>Cancel</button>
          <button type="submit" className="btn btn-main">{isSaved ? "Save changes" : "Save to library"}</button>
        </div>
      </form>
      {ask === "discard" && <Confirm title="Discard changes?" text="Your edits haven’t been saved yet." action="Discard changes" onClose={() => setAsk("")} onYes={onClose} />}
      {ask === "conflict" && <Confirm title="Overwrite the newer version?" text="This idea was changed in another window or on another device after you opened it. Saving replaces that version with yours." action="Overwrite" onClose={() => setAsk("")} onYes={() => save(true)} />}
    </Modal>
  );
  async function add() {
    const n = name.trim();
    if (!n) return;
    const same = lib.collections.find((c) => c.name.toLowerCase() === n.toLowerCase());
    try { const id = same?.id ?? await saveCollection({ name: n }); set({ collections: [...new Set([...v.collections, id])] }); setName(""); onSaved(); } catch (e) { toast(errorText(e), true); }
  }
}

export function ItemList({ items, lib, reload }: { items: Item[]; lib: Library; reload: () => void }) {
  return <div className="divide-y divide-line border-y border-line">{items.map((i) => <ItemCard key={i.id} item={i} lib={lib} reload={reload} />)}</div>;
}
