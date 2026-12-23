import { formatOf, kindOf, sectionLabel } from "./formats";
import type { RepurposeProject, Section, Variation } from "./types";

const val = (s: Section, k: string) => s.fields[k]?.trim() ?? "";

/** Plain text of one part, as it would be pasted. */
export function sectionText(v: Variation, s: Section): string {
  const fields = kindOf(v.format, s.kind)?.fields ?? [];
  const labelled = fields.length > 1 && !fields.some((f) => f.key === "headline");
  return fields.map((f) => { const t = val(s, f.key); return t && (labelled ? `${f.label}: ${t}` : t); }).filter(Boolean).join("\n");
}

const READY: Partial<Record<Variation["format"], string[]>> = { linkedin: ["opening", "message", "body", "cta"], post: ["caption", "cta"] };
/** What gets posted, without labels, for formats that are one continuous text. */
export const postText = (v: Variation) => (READY[v.format] ?? ["caption", "hashtags"]).flatMap((k) => v.sections.filter((s) => s.kind === k).map((s) => val(s, "text"))).filter(Boolean).join("\n\n");
export const scriptOf = (v: Variation) => v.sections.map((s) => val(s, "spoken")).filter(Boolean).join("\n\n");

export function variationText(v: Variation, md = false): string {
  const h = (t: string) => (md ? `### ${t}` : t.toUpperCase());
  if (v.format === "linkedin") return postText(v);
  return v.sections.map((s) => { const t = sectionText(v, s); return t && `${h(sectionLabel(v, s))}\n${md ? "\n" : ""}${md ? t.replace(/\n(?!\n)/g, "  \n") : t}`; }).filter(Boolean).join("\n\n");
}
export function projectText(p: RepurposeProject, md = false): string {
  const h1 = md ? `# ${p.title}` : `${p.title}\n${"=".repeat(Math.min(60, p.title.length))}`;
  const meta = [`Audience: ${p.brief.audience.join(", ")}`, `Objective: ${p.brief.objective}`].join(md ? "  \n" : "\n");
  return [h1, meta, ...p.variations.map((v) => `${md ? `## ${v.title}` : `${"-".repeat(60)}\n${v.title} (${formatOf(v.format).label})\n${"-".repeat(60)}`}\n\n${variationText(v, md)}`),
    `${md ? "## Original content" : `${"-".repeat(60)}\nOriginal content\n${"-".repeat(60)}`}\n\n${p.source.text}`].join("\n\n") + "\n";
}
