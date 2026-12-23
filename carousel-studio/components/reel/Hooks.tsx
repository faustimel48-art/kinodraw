"use client";
import { Copy, Star, Trash2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { useBrand, useStatus } from "@/lib/hooks";
import { CATEGORIES, HOOK_TYPES, labelOf, REEL_AUDIENCES, REEL_GOALS } from "@/lib/reel/options";
import { put, remove, runAi, saveHooks, useList } from "@/lib/reel/store";
import type { HookType, SavedHook } from "@/lib/reel/types";
import { Confirm, toast } from "../ui";
import { brandCta } from "./CreateReel";
import { AiButton, Chips, copyText, DemoTag, useBusy } from "./parts";

export function Hooks() {
  const { list, reload } = useList("hooks"), brand = useBrand(), status = useStatus(), { busy, run } = useBusy();
  const [topic, setTopic] = useState(""), [types, setTypes] = useState<HookType[]>([]), [favs, setFavs] = useState(false), [ask, setAsk] = useState(false);
  if (!list || !brand) return null;
  const generate = () => {
    if (topic.trim().length < 3) return toast("Add a topic first.", true);
    run("hooks", async () => {
      const known = list.map((h) => h.text);
      const r = await runAi("hooks", {
        brief: { topic: topic.trim(), category: CATEGORIES[0], goal: REEL_GOALS[0], audience: REEL_AUDIENCES, tone: brand.tone, format: "talking", length: 30, cta: brandCta(brand), language: brand.language },
        types, avoid: known.slice(0, 40).map((t) => t.slice(0, 390)),
      });
      const fresh = r.hooks.filter((h) => !known.includes(h.text));
      await saveHooks(fresh, topic.trim(), false, r.demo);
      setFavs(false);
      toast(fresh.length ? `${fresh.length} hooks saved${r.demo ? " (demo)" : ""}` : "You already have these sample hooks. Connect the AI for new ones.");
      await reload();
    });
  };
  const shown = favs ? list.filter((h) => h.fav) : list, loose = list.filter((h) => !h.fav);
  const update = async (h: SavedHook, p: Partial<SavedHook>) => { await put("hooks", { ...h, ...p, updatedAt: Date.now() }); reload(); };
  return (
    <>
      <h1 className="text-4xl mb-7">Hook Generator</h1>
      <form className="grid gap-5 mb-10 max-w-[940px]" onSubmit={(e) => { e.preventDefault(); generate(); }}>
        <label className="block"><span className="label">Topic</span><input className="field text-lg" maxLength={1500} value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="Instagram allein reicht nicht" /></label>
        <div><span className="label">Hook types</span><Chips label="Hook types" options={HOOK_TYPES} value={types} onChange={(t) => setTypes(types.includes(t as HookType) ? types.filter((x) => x !== t) : [...types, t as HookType])} /></div>
        <div className="flex flex-wrap items-center gap-3">
          <AiButton name="hooks" busy={busy} main onClick={generate}>{busy ? "Writing hooks" : "Generate Hooks"}</AiButton>
          <span className="hint">{status?.mode === "demo" ? "Demo mode: sample hooks that don’t follow your topic." : types.length ? "" : "One of each type."}</span>
        </div>
      </form>
      {list.length > 0 && (
        <div className="flex flex-wrap items-center gap-3 border-t border-line pt-6 mb-2">
          <h2 className="text-2xl mr-auto">{favs ? "Favourites" : "All hooks"}</h2>
          <button className="chip" aria-pressed={favs} onClick={() => setFavs(!favs)}>Favourites</button>
          {loose.length > 0 && !favs && <button className="btn" onClick={() => setAsk(true)}>Delete all but favourites</button>}
        </div>
      )}
      <ul className="divide-y divide-line">
        {shown.map((h) => (
          <li key={h.id} className="py-3 flex flex-wrap sm:flex-nowrap items-center gap-x-4 gap-y-1">
            <span className="hint w-24 shrink-0">{labelOf(HOOK_TYPES, h.type)}</span>
            <span className="flex-1 basis-60 min-w-0">
              <input key={h.text} className="w-full bg-transparent font-semibold text-[17px] py-1 rounded" aria-label="Hook text" defaultValue={h.text} onBlur={(e) => { const text = e.target.value.trim(); if (text && text !== h.text) update(h, { text, demo: undefined }); }} />
              <span className="hint line-clamp-1">{h.topic} {h.demo && <DemoTag />}</span>
            </span>
            <Link className="btn" href={`/reels/new?hook=${h.id}`}>Use for a reel</Link>
            <span className="flex">
              <button className="btn btn-icon" aria-pressed={h.fav} aria-label={`Favourite ${h.text}`} title="Favourite" onClick={() => update(h, { fav: !h.fav })}><Star size={17} className={h.fav ? "fill-rose text-rose" : ""} /></button>
              <button className="btn btn-icon" aria-label={`Copy ${h.text}`} title="Copy" onClick={() => copyText(h.text, "Hook")}><Copy size={16} /></button>
              <button className="btn btn-icon" aria-label={`Delete ${h.text}`} title="Delete" onClick={async () => { await remove("hooks", h.id); reload(); }}><Trash2 size={16} /></button>
            </span>
          </li>
        ))}
      </ul>
      {favs && !shown.length && <p className="text-soft py-4">No favourites yet. Tap the star next to a hook.</p>}
      {ask && <Confirm title="Delete hooks?" text={`${loose.length} hooks without a star will be deleted.`} action="Delete hooks" onClose={() => setAsk(false)} onYes={async () => { await Promise.all(loose.map((h) => remove("hooks", h.id))); reload(); }} />}
    </>
  );
}
