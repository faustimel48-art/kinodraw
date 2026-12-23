"use client";
import { Pencil, Star, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useBrand, useStatus } from "@/lib/hooks";
import { CATEGORIES, FORMATS, formatLabel, LENGTHS, REEL_AUDIENCES, REEL_GOALS } from "@/lib/reel/options";
import { createReel, put, remove, runAi, useList } from "@/lib/reel/store";
import type { Format, Idea } from "@/lib/reel/types";
import { uid, type BrandKit } from "@/lib/types";
import { Modal, Select, toast } from "../ui";
import { ideaBrief } from "./CreateReel";
import { AiButton, asOptions, Chips, DemoTag, useBusy } from "./parts";

export function IdeaCard({ idea, brand, onChange }: { idea: Idea; brand: BrandKit; onChange: () => void }) {
  const router = useRouter(), { busy, run } = useBusy();
  const [edit, setEdit] = useState(false);
  const facts: [string, string][] = [["For", idea.audience], ["Problem", idea.problem], ["Takeaway", idea.value], ["CTA", idea.cta]];
  return (
    <li className="py-6 grid lg:grid-cols-[1fr_auto] gap-x-8 gap-y-4">
      <div className="max-w-[74ch]">
        <h3 className="font-serif font-semibold text-xl leading-snug">{idea.title}</h3>
        <p className="mt-1.5 text-[17px] text-roseink font-semibold">{idea.hook}</p>
        <dl className="mt-3 grid gap-1">{facts.map(([k, v]) => v && <div key={k} className="grid grid-cols-[84px_1fr] gap-2"><dt className="text-soft">{k}</dt><dd>{v}</dd></div>)}</dl>
        <p className="hint mt-3 flex flex-wrap items-center gap-x-3 gap-y-1">{idea.category}, {idea.goal}, {formatLabel(idea.format)}, {idea.length} s {idea.demo && <DemoTag />}</p>
      </div>
      <div className="flex lg:flex-col flex-wrap gap-2 lg:items-end">
        <AiButton name="reel" busy={busy} main onClick={() => run("reel", async () => {
          const brief = ideaBrief(idea, brand), r = await createReel(brief, await runAi("reel", { brief }));
          router.push(`/reels/p/${r.id}`);
        })}>{busy ? "Writing the script" : "Write the script"}</AiButton>
        <Link className="btn" href={`/reels/new?idea=${idea.id}`}>Adjust first</Link>
        <div className="flex">
          <button className="btn btn-icon" aria-pressed={idea.fav} aria-label={`Favourite ${idea.title}`} title="Favourite" onClick={async () => { await put("ideas", { ...idea, fav: !idea.fav, updatedAt: Date.now() }); onChange(); }}><Star size={17} className={idea.fav ? "fill-rose text-rose" : ""} /></button>
          <button className="btn btn-icon" aria-label={`Edit ${idea.title}`} title="Edit" onClick={() => setEdit(true)}><Pencil size={16} /></button>
          <button className="btn btn-icon" aria-label={`Delete ${idea.title}`} title="Delete" onClick={async () => { await remove("ideas", idea.id); toast("Idea deleted"); onChange(); }}><Trash2 size={17} /></button>
        </div>
      </div>
      {edit && <EditIdea idea={idea} onClose={() => setEdit(false)} onSaved={onChange} />}
    </li>
  );
}

function EditIdea({ idea, onClose, onSaved }: { idea: Idea; onClose: () => void; onSaved: () => void }) {
  const [v, setV] = useState(idea);
  const field = (k: "title" | "hook" | "audience" | "problem" | "value" | "cta", label: string) => (
    <label className="block"><span className="label">{label}</span><textarea className="field" rows={k === "problem" || k === "value" ? 2 : 1} value={v[k]} onChange={(e) => setV({ ...v, [k]: e.target.value })} /></label>
  );
  return (
    <Modal title="Edit idea" onClose={onClose}>
      <div className="grid gap-4">
        {field("title", "Title")}{field("hook", "Hook")}{field("audience", "For whom")}{field("problem", "Problem")}{field("value", "Takeaway")}{field("cta", "CTA")}
        <div className="grid grid-cols-2 gap-4">
          <Select label="Category" value={v.category} options={CATEGORIES} onChange={(category) => setV({ ...v, category })} />
          <Select label="Goal" value={v.goal} options={REEL_GOALS} onChange={(goal) => setV({ ...v, goal })} />
          <Select label="Format" value={v.format} options={FORMATS} onChange={(f) => setV({ ...v, format: f as Format })} />
          <Select label="Length in seconds" value={String(v.length)} options={asOptions(LENGTHS)} onChange={(l) => setV({ ...v, length: +l })} />
        </div>
        <button className="btn btn-main justify-self-end" onClick={async () => { await put("ideas", { ...v, title: v.title.trim() || idea.title, demo: undefined, updatedAt: Date.now() }); toast("Idea saved"); onSaved(); onClose(); }}>Save idea</button>
      </div>
    </Modal>
  );
}

export function Ideas() {
  const { list, reload } = useList("ideas"), reels = useList("reels"), brand = useBrand(), status = useStatus(), { busy, run } = useBusy();
  const [topic, setTopic] = useState(""), [cats, setCats] = useState<string[]>([]), [favs, setFavs] = useState(false), [show, setShow] = useState("");
  if (!list || !reels.list || !brand) return null;
  const generate = () => run("ideas", async () => {
    const known = [...list.map((i) => i.title), ...reels.list!.map((r) => r.title)];
    const r = await runAi("ideas", { topic, categories: cats.length ? cats : CATEGORIES, count: 6, audience: REEL_AUDIENCES, language: brand.language, avoid: known.slice(0, 60).map((t) => t.slice(0, 390)) });
    const fresh = r.ideas.filter((i) => !known.includes(i.title)), now = Date.now();
    await Promise.all(fresh.map((i, n) => put("ideas", { ...i, id: uid() + uid(), fav: false, demo: r.demo || undefined, createdAt: now - n, updatedAt: now })));
    setFavs(false); setShow("");
    toast(!fresh.length ? "You already have all sample ideas. Connect the AI for new ones." : `${fresh.length} new ${fresh.length === 1 ? "idea" : "ideas"} saved${r.demo ? " (demo)" : ""}`);
    await reload();
  });
  const used = CATEGORIES.filter((c) => list.some((i) => i.category === c));
  const shown = list.filter((i) => (!favs || i.fav) && (!show || i.category === show));
  return (
    <>
      <h1 className="text-4xl mb-2">Content Ideas</h1>
      <p className="text-soft mb-7">Give a starting point, or leave it empty and let the AI suggest.</p>
      <form className="grid gap-5 mb-10 max-w-[940px]" onSubmit={(e) => { e.preventDefault(); generate(); }}>
        <label className="block"><span className="label">Topic, optional</span><input className="field text-lg" maxLength={1500} value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="Kundinnen fragen immer nur nach dem Preis" /></label>
        <div><span className="label">Categories</span><Chips label="Categories" options={asOptions(CATEGORIES)} value={cats} onChange={(c) => setCats(cats.includes(c) ? cats.filter((x) => x !== c) : [...cats, c])} /></div>
        <div className="flex flex-wrap items-center gap-3">
          <AiButton name="ideas" busy={busy} main onClick={generate}>{busy ? "Thinking up ideas" : "Generate Ideas"}</AiButton>
          <span className="hint">{status?.mode === "demo" ? "Demo mode: sample ideas that don’t follow your topic." : cats.length ? "" : "All categories."}</span>
        </div>
      </form>
      {list.length > 0 && (
        <div className="flex flex-wrap items-center gap-3 border-t border-line pt-6">
          <h2 className="text-2xl mr-auto">{list.length} saved</h2>
          <button className="chip" aria-pressed={favs} onClick={() => setFavs(!favs)}>Favourites</button>
          <select className="field !w-56" aria-label="Show category" value={show} onChange={(e) => setShow(e.target.value)}><option value="">All categories</option>{used.map((c) => <option key={c}>{c}</option>)}</select>
        </div>
      )}
      <ul className="divide-y divide-line">{shown.map((i) => <IdeaCard key={i.id} idea={i} brand={brand} onChange={reload} />)}</ul>
      {list.length > 0 && !shown.length && <p className="text-soft py-6">No idea matches this filter.</p>}
    </>
  );
}
