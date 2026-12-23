"use client";
import { LoaderCircle, Sparkles } from "lucide-react";
import { useState, type ReactNode } from "react";
import { errorText } from "@/lib/hooks";
import type { OverlayStyle } from "@/lib/reel/types";
import { toast } from "../ui";

export async function copyText(text: string, what: string) {
  try { await navigator.clipboard.writeText(text); toast(`${what} copied`); } catch { toast("Copying was blocked by the browser. Select the text and copy it by hand.", true); }
}

/** One AI request at a time per view. */
export function useBusy() {
  const [busy, set] = useState("");
  return {
    busy,
    run: async (name: string, fn: () => Promise<void>) => {
      set(name);
      try { await fn(); } catch (e) { toast(errorText(e), true); }
      set("");
    },
  };
}
export function AiButton({ name, busy, onClick, children, main }: { name: string; busy: string; onClick: () => void; children: ReactNode; main?: boolean }) {
  return (
    <button type="button" className={`btn ${main ? "btn-main" : ""}`} disabled={!!busy} onClick={onClick}>
      {busy === name ? <LoaderCircle size={17} className="animate-spin" /> : <Sparkles size={17} />}{children}
    </button>
  );
}

export function Chips({ label, options, value, onChange }: { label: string; options: { id: string; label: string }[]; value: string[]; onChange: (id: string) => void }) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((o) => <button type="button" key={o.id} className="chip" aria-pressed={value.includes(o.id)} onClick={() => onChange(o.id)}>{o.label}</button>)}
    </div>
  );
}
export const asOptions = (l: readonly (string | number)[]) => l.map((x) => ({ id: String(x), label: String(x) }));
export const DemoTag = () => <span className="rounded-full bg-blush px-2.5 py-0.5 text-[13px] font-semibold" title="Written without AI. It does not follow your topic.">Demo text</span>;

/** *words* between asterisks, shown as emphasis. */
export const Marked = ({ text, className }: { text: string; className: string }) =>
  <>{text.split(/(\*[^*]+\*)/).map((t, i) => (/^\*[^*]+\*$/.test(t) ? <em key={i} className={`not-italic ${className}`}>{t.slice(1, -1)}</em> : t))}</>;

const LOOK: Record<OverlayStyle, { frame: string; box: string; strong: string }> = {
  blush: { frame: "from-[#cdb7ae] to-[#a38c83]", box: "bg-blush text-mocha font-semibold rounded-[0.35em] px-[0.7em] py-[0.45em]", strong: "text-roseink" },
  mocha: { frame: "from-[#eee1da] to-[#cdb7ae]", box: "bg-mocha text-white font-semibold rounded-[0.35em] px-[0.7em] py-[0.45em]", strong: "text-blush" },
  serif: { frame: "from-[#87706a] to-[#493a34]", box: "font-serif font-semibold text-white text-[1.35em]", strong: "text-blush" },
};
/** A 9:16 frame showing where the text sits. The first line leads, the second is smaller. */
export function Frame({ overlay, look, width, n }: { overlay: string; look: OverlayStyle; width: number; n?: number }) {
  const l = LOOK[look], lines = overlay.split("\n").filter((x) => x.trim());
  return (
    <div className={`relative shrink-0 aspect-[9/16] overflow-hidden rounded-md bg-gradient-to-b ${l.frame} flex items-center justify-center text-center leading-[1.18]`} style={{ width, fontSize: width / 13.5 }}>
      {n !== undefined && <span className="absolute left-[0.7em] top-[0.4em] font-serif font-semibold text-white text-[1.5em]">{n}</span>}
      {lines.length > 0 && (
        <div className={`mx-[0.6em] max-w-[92%] ${l.box}`}>
          {lines.map((x, i) => <span key={i} className={`block break-words ${i ? "text-[0.88em] mt-[0.15em]" : ""}`}><Marked text={x} className={l.strong} /></span>)}
        </div>
      )}
    </div>
  );
}
