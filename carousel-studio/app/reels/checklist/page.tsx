"use client";
import Link from "next/link";
import { Checklist, progress } from "@/components/reel/Checklist";
import { shortDay } from "@/components/reel/ReelRow";
import { put, useList } from "@/lib/reel/store";

export default function Page() {
  const { list, reload } = useList("reels");
  if (!list) return null;
  const open = list.filter((r) => r.status !== "Published").sort((a, b) => (a.publishDate || "9").localeCompare(b.publishDate || "9"));
  return (
    <>
      <h1 className="text-4xl mb-2">Filming Checklist</h1>
      <p className="text-soft mb-6">One list per reel, built from its scenes. Published reels disappear from here.</p>
      {!open.length && <p>Nothing to film yet. <Link className="underline underline-offset-4" href="/reels/new">Create a reel</Link> and its list appears here.</p>}
      {open.map((r, i) => {
        const p = progress(r);
        return (
          <details key={r.id} open={i === 0} className="border-t border-line py-4">
            <summary className="cursor-pointer flex flex-wrap items-baseline gap-x-4"><span className="font-serif font-semibold text-xl">{r.title}</span><span className="hint">{r.status}, {p.done} of {p.all} done{r.publishDate && `, planned for ${shortDay(r.publishDate)}`}</span></summary>
            <div className="mt-5"><Checklist r={r} edit={async (fn) => { await put("reels", { ...fn(r), updatedAt: Date.now() }); reload(); }} /><Link className="inline-block mt-5 underline underline-offset-4" href={`/reels/p/${r.id}`}>Open reel</Link></div>
          </details>
        );
      })}
    </>
  );
}
