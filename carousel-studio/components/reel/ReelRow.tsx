"use client";
import { Copy, Download, Trash2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { formatLabel, REEL_STATUSES } from "@/lib/reel/options";
import { duplicateReel, put, remove } from "@/lib/reel/store";
import type { Reel, ReelStatus } from "@/lib/reel/types";
import { followReel } from "@/lib/strategy/handoff";
import { Confirm, toast } from "../ui";
import { ExportDialog } from "./ExportDialog";
import { DemoTag, Frame } from "./parts";

export const shortDay = (d: string) => new Date(`${d}T12:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

export function ReelRow({ r, onChange }: { r: Reel; onChange: () => void }) {
  const [open, setOpen] = useState<"" | "export" | "delete">("");
  const href = `/reels/p/${r.id}`;
  return (
    <li className="py-5 flex flex-wrap lg:flex-nowrap items-center gap-x-6 gap-y-3">
      <Link href={href} className="shrink-0 flex gap-1.5" aria-label={`Open ${r.title}`}>{r.scenes.slice(0, 3).map((s) => <Frame key={s.id} overlay={s.overlay} look={r.overlayStyle} width={66} />)}</Link>
      <div className="min-w-0 flex-1 basis-56">
        <Link href={href} className="font-serif font-semibold text-xl leading-snug hover:underline underline-offset-4 line-clamp-2">{r.title}</Link>
        <p className="hint mt-1">{r.brief.category}, {formatLabel(r.brief.format)}, {r.brief.length} s{r.publishDate && `, planned for ${shortDay(r.publishDate)}`}</p>
        {r.demo && <p className="mt-1.5"><DemoTag /></p>}
      </div>
      <select className="field !w-40" aria-label={`Status of ${r.title}`} value={r.status} onChange={async (e) => { const next = { ...r, status: e.target.value as ReelStatus, updatedAt: Date.now() }; await put("reels", next); await followReel(next); onChange(); }}>
        {REEL_STATUSES.map((s) => <option key={s}>{s}</option>)}
      </select>
      <div className="flex">
        <button className="btn btn-icon" title="Export" aria-label={`Export ${r.title}`} onClick={() => setOpen("export")}><Download size={17} /></button>
        <button className="btn btn-icon" title="Duplicate" aria-label={`Duplicate ${r.title}`} onClick={async () => { await duplicateReel(r); toast("Reel duplicated"); onChange(); }}><Copy size={17} /></button>
        <button className="btn btn-icon" title="Delete" aria-label={`Delete ${r.title}`} onClick={() => setOpen("delete")}><Trash2 size={17} /></button>
      </div>
      {open === "export" && <ExportDialog r={r} onClose={() => setOpen("")} />}
      {open === "delete" && <Confirm title="Delete reel?" text={`“${r.title}” with its script and scenes will be gone for good.`} action="Delete reel" onClose={() => setOpen("")}
        onYes={async () => { await remove("reels", r.id); toast("Reel deleted"); onChange(); }} />}
    </li>
  );
}
