"use client";
import { CalendarPlus, Copy, Heart, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { IDEA_STATUSES } from "@/lib/strategy/data";
import { today } from "@/lib/strategy/dates";
import { STARTERS } from "@/lib/strategy/starters";
import { duplicate, newContent, newEntry, newIdea, remove, save, usePlanner } from "@/lib/strategy/store";
import type { Idea } from "@/lib/strategy/types";
import { Confirm } from "../ui";
import { attempt, Empty, Filters, FormatTag, matches, NO_FILTER, PillarTag, StatusTag } from "./parts";
import { plannerUrl } from "./Planner";
import { StudioActions } from "./StudioActions";

export function Ideas() {
  const { ideas, pillars, brand } = usePlanner(), router = useRouter();
  const [q, setQ] = useState(""), [filter, setFilter] = useState(NO_FILTER), [fav, setFav] = useState(false), [del, setDel] = useState<Idea | null>(null);
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const list = ideas.filter((i) => {
    const text = `${i.title} ${i.topic} ${i.hook} ${i.keyMessage} ${i.goal} ${i.audience.join(" ")} ${pillars.find((p) => p.id === i.pillarId)?.name ?? ""}`.toLowerCase();
    return matches(i, filter) && (!fav || i.favorite) && words.every((w) => text.includes(w));
  });
  async function schedule(i: Idea) {
    const e = { ...newEntry(today(), i), projectId: i.projectId, reelId: i.reelId };
    if (await attempt(async () => { await save("entries", e); if (i.status === "New") await save("ideas", { ...i, status: "Scheduled" }); }, "Added to today. Pick the date you want.")) router.push(plannerUrl("calendar", { entry: e.id }));
  }
  const starters = () => attempt(() => save("ideas", ...STARTERS[brand!.language].map(({ pillar, ...s }) => newIdea(newContent({ ...s, pillarId: pillars.some((p) => p.id === pillar) ? pillar : pillars[0]?.id ?? "" })))), "12 ideas added");
  return (
    <>
      <div className="flex flex-wrap items-center gap-2 mb-6">
        <input type="search" className="field md:!w-72" placeholder="Search ideas" aria-label="Search ideas" value={q} onChange={(e) => setQ(e.target.value)} />
        <Filters value={filter} onChange={setFilter} statuses={IDEA_STATUSES} />
        <button className="chip" aria-pressed={fav} onClick={() => setFav(!fav)}>Favorites</button>
        <Link href={plannerUrl("ideas", { idea: "new" })} className="btn btn-main md:ml-auto"><Plus size={17} />New idea</Link>
      </div>
      {!ideas.length ? (
        <Empty title="Your library is empty"><p className="mb-5">Collect ideas here before they get a date. Start with 12 ready-made ones for beauty studios, or ask the assistant for fresh ones.</p>
          <div className="flex flex-wrap gap-2"><button className="btn btn-main" onClick={starters}>Add 12 starter ideas</button><Link className="btn" href={plannerUrl("assistant")}>Ask the assistant</Link></div></Empty>
      ) : !list.length ? <p className="text-soft">No idea matches. Try another search or filter.</p> : (
        <ul className="grid md:grid-cols-2 xl:grid-cols-3 gap-5">
          {list.map((i) => (
            <li key={i.id} className="rounded-2xl border border-line p-5 flex flex-col">
              <div className="flex items-start justify-between gap-2">
                <Link href={plannerUrl("ideas", { idea: i.id })} className="font-serif font-semibold text-xl leading-snug hover:underline underline-offset-4">{i.title}</Link>
                <button className="btn btn-icon -mt-1 -mr-2 shrink-0" aria-pressed={i.favorite} aria-label={`Favorite: ${i.title}`} title="Favorite" onClick={() => attempt(() => save("ideas", { ...i, favorite: !i.favorite }))}><Heart size={18} className={i.favorite ? "fill-rose text-rose" : ""} /></button>
              </div>
              {i.hook && <p className="mt-2 font-serif italic text-[17px] leading-snug">{i.hook}</p>}
              {i.topic && <p className="text-soft mt-2 line-clamp-2">{i.topic}</p>}
              <p className="hint mt-3 flex flex-wrap items-center gap-x-4 gap-y-1"><FormatTag format={i.format} /><PillarTag id={i.pillarId} /><span>{i.goal}</span></p>
              <p className="hint line-clamp-1">For {i.audience.join(", ") || "everyone"}</p>
              <div className="flex items-center mt-auto pt-4 -ml-2">
                <button className="btn btn-icon" title="Add to calendar" aria-label={`Add to calendar: ${i.title}`} onClick={() => schedule(i)}><CalendarPlus size={17} /></button>
                <StudioActions type="idea" item={i} compact />
                <button className="btn btn-icon" title="Duplicate" aria-label={`Duplicate ${i.title}`} onClick={() => attempt(() => save("ideas", { ...duplicate(i), status: "New" }), "Duplicated")}><Copy size={16} /></button>
                <button className="btn btn-icon" title="Delete" aria-label={`Delete ${i.title}`} onClick={() => setDel(i)}><Trash2 size={16} /></button>
                <span className="ml-auto"><StatusTag status={i.status} /></span>
              </div>
            </li>
          ))}
        </ul>
      )}
      {del && <Confirm title="Delete idea?" text={`“${del.title}” leaves the library for good.`} action="Delete idea" onClose={() => setDel(null)} onYes={() => attempt(() => remove("ideas", del.id), "Idea deleted")} />}
    </>
  );
}
