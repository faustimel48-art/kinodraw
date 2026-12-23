"use client";
import { Copy } from "lucide-react";
import { edit, useEditor } from "@/lib/editor";
import type { Extras } from "@/lib/types";
import { toast } from "../ui";

const FIELDS: { k: keyof Extras; label: string; rows: number; wide?: boolean }[] = [
  { k: "caption", label: "Caption", rows: 11, wide: true },
  { k: "altCaption", label: "Alternative caption", rows: 5, wide: true },
  { k: "title", label: "Post title", rows: 2 },
  { k: "cta", label: "Call to action", rows: 2 },
  { k: "hashtags", label: "Hashtags", rows: 4 },
  { k: "keywords", label: "SEO keywords", rows: 4 },
  { k: "firstComment", label: "First comment", rows: 3, wide: true },
];

export function CaptionView() {
  const x = useEditor((s) => s.project!.extras);
  return (
    <div className="flex-1 overflow-y-auto">
      <div className="max-w-[900px] mx-auto p-8 grid md:grid-cols-2 gap-6">
        {FIELDS.map(({ k, label, rows, wide }) => (
          <div key={k} className={wide ? "md:col-span-2" : ""}>
            <div className="flex items-end justify-between mb-1.5">
              <label className="label !mb-0" htmlFor={k}>{label}</label>
              <span className="flex items-center gap-2 hint">
                {(k === "caption" || k === "altCaption") && <span className={x[k].length > 2200 ? "text-roseink font-semibold" : ""}>{x[k].length} / 2200</span>}
                <button className="btn btn-icon !min-h-8 !w-8" title="Copy" aria-label={`Copy ${label}`} disabled={!x[k]} onClick={async () => {
                  try { await navigator.clipboard.writeText(x[k]); toast(`${label} copied`); } catch { toast("Copying was blocked by the browser. Select the text and copy it by hand.", true); }
                }}><Copy size={15} /></button>
              </span>
            </div>
            <textarea id={k} className="field" rows={rows} value={x[k]} onChange={(e) => edit((p) => ({ ...p, extras: { ...p.extras, [k]: e.target.value } }), `extras:${k}`)} />
          </div>
        ))}
      </div>
    </div>
  );
}
