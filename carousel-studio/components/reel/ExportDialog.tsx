"use client";
import { Copy, Download, LoaderCircle } from "lucide-react";
import { download, EXPORTS, type ExportId } from "@/lib/reel/pdf";
import { checklistText, overlayText, scriptText, voiceText } from "@/lib/reel/text";
import type { Reel } from "@/lib/reel/types";
import { Modal, toast } from "../ui";
import { copyText, useBusy } from "./parts";

export function ExportDialog({ r, onClose }: { r: Reel; onClose: () => void }) {
  const { busy, run } = useBusy();
  const copies: [string, string][] = [
    ["Full script", scriptText(r)], ["Voiceover", voiceText(r, false)], ["Text overlays", overlayText(r)],
    ["Caption", [r.extras.caption, r.extras.hashtags].filter(Boolean).join("\n\n")], ["Checklist", checklistText(r)],
  ];
  return (
    <Modal title="Export" onClose={onClose}>
      <ul className="divide-y divide-line border-y border-line">
        {(Object.keys(EXPORTS) as ExportId[]).map((id) => {
          const x = EXPORTS[id];
          return (
            <li key={id} className="flex items-center gap-4 py-2.5">
              <span className="flex-1"><strong className="font-semibold">{x.label}</strong><span className="hint block">{x.hint}</span></span>
              <button className="btn !w-24" disabled={!!busy} aria-label={`Download ${x.label} as ${x.kind}`} onClick={() => run(id, async () => { await download(r, id); toast(`${x.label} downloaded`); })}>
                {busy === id ? <LoaderCircle size={16} className="animate-spin" /> : <Download size={16} />}{x.kind}
              </button>
            </li>
          );
        })}
      </ul>
      <p className="label mt-6">Copy to clipboard</p>
      <div className="flex flex-wrap gap-2">
        {copies.map(([label, text]) => <button key={label} className="btn" disabled={!text.trim()} onClick={() => copyText(text, label)}><Copy size={15} />{label}</button>)}
      </div>
    </Modal>
  );
}
