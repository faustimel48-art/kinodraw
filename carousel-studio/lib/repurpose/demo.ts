import type { Lang } from "../types";
import { formatOf, type Answer, type KindSpec } from "./formats";
import type { Context } from "./prompt";
import type { FormatId } from "./types";

/**
 * Without an AI key, the source's own sentences are laid out in the chosen format. Nothing is rewritten and nothing is invented;
 * fields that need writing get a visible [placeholder].
 */
const SENTENCE = /[^.!?\n]+[.!?…]*["“”»]?/g;
export const sentences = (text: string) => (text.match(SENTENCE) ?? []).map((s) => s.trim()).filter((s) => s.replace(/\W/g, "").length > 2);
const words = (s: string, n: number) => { const w = s.split(/\s+/); return w.length <= n ? s : `${w.slice(0, n).join(" ")} …`; };
const CTA: Record<Lang, string> = { de: "[Dein CTA]", en: "[Your CTA]" };

export const demoAnalyse = (c: Context) => {
  const s = sentences(c.source);
  return { topic: words(c.brief.topic || s[0] || c.source, 8), message: s.slice(0, 2).join(" ") || c.source, points: s.slice(2, 7).length ? s.slice(2, 7) : s.slice(0, 1), limits: "", pillar: "" };
};

export function demoFormat(c: Context, id: FormatId): Answer {
  const all = sentences([c.understanding?.message, ...(c.understanding?.points ?? []), c.source].filter(Boolean).join("\n"));
  const pool = [...new Set(all)];
  let i = 0;
  const next = () => pool[i++ % pool.length] ?? c.brief.topic;
  const cta = c.brief.cta || CTA[c.brief.language];
  const fill = (k: KindSpec) => Object.fromEntries(k.fields.map((f) => [f.key, value(k.key, f.key, f.label)]));
  function value(kind: string, field: string, label: string): string {
    if (kind === "cta" && ["text", "headline", "spoken"].includes(field)) return cta;
    if (kind === "caption") return [pool.slice(0, 4).join(" "), id === "post" ? "" : cta].filter(Boolean).join("\n\n");
    if (kind === "body") return pool.slice(0, 4).map((s, n) => `${n + 1}. ${s}`).join("\n\n");
    if (kind === "cta" && field === "body") return "";
    if (field === "headline" || field === "overlay" || kind === "overlay") return words(next(), 8);
    if (["body", "spoken", "text"].includes(field) && !["concept", "visual", "broll", "hashtags"].includes(kind)) return next();
    return `[${label}]`;
  }
  return Object.fromEntries(formatOf(id).kinds.map((k) => [k.key, k.min ? Array.from({ length: Math.max(k.min, Math.min(k.max!, 3)) }, () => fill(k)) : fill(k)]));
}
