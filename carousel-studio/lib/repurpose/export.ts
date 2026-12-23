import { saveFile } from "@/lib/platform";
import { Doc, slugOf } from "../reel/pdf";
import { formatOf, kindOf, sectionLabel } from "./formats";
import { logExport } from "./store";
import { projectText } from "./text";
import type { RepurposeProject } from "./types";

async function pdf(p: RepurposeProject) {
  const d = await Doc.open(p.title, "Content repurposing", `${p.brief.objective}   ·   ${p.variations.length} ${p.variations.length === 1 ? "variation" : "variations"}   ·   ${new Date(p.updatedAt).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}`);
  if (p.understanding) { d.heading("Core message"); d.para(p.understanding.message); d.y -= 10; }
  for (const v of p.variations) {
    d.heading(v.title);
    if (!v.title.startsWith(formatOf(v.format).label)) d.para(formatOf(v.format).label, { soft: true });
    for (const s of v.sections) {
      const fields = (kindOf(v.format, s.kind)?.fields ?? []).filter((f) => s.fields[f.key]?.trim());
      if (!fields.length) continue;
      d.room(48);
      d.para(sectionLabel(v, s), { bold: true, size: 10, gap: 2 });
      fields.forEach((f, i) => d.para(`${f.key === "text" || ["headline", "body"].includes(f.key) ? "" : `${f.label}: `}${s.fields[f.key].trim()}`, { bold: f.key === "headline", gap: i === fields.length - 1 ? 10 : 2 }));
    }
    d.y -= 12;
  }
  d.heading("Original content");
  d.para(p.source.text, { size: 10, soft: true });
  return d.blob();
}
const text = (s: string, type: string) => new Blob([s], { type: `${type};charset=utf-8` });

export const EXPORTS = {
  pdf: { label: "PDF", hint: "Branded document with all variations", ext: "pdf", make: pdf },
  md: { label: "Markdown", hint: "For Notion and other note apps", ext: "md", make: async (p: RepurposeProject) => text(projectText(p, true), "text/markdown") },
  // The mark at the start makes Windows show umlauts correctly.
  txt: { label: "TXT", hint: "Plain text", ext: "txt", make: async (p: RepurposeProject) => text(`\ufeff${projectText(p).replace(/\n/g, "\r\n")}`, "text/plain") },
};
export type ExportId = keyof typeof EXPORTS;
export async function download(p: RepurposeProject, id: ExportId) {
  await saveFile(await EXPORTS[id].make(p), `${slugOf(p.title)}.${EXPORTS[id].ext}`);
  await logExport(p.id, { what: EXPORTS[id].label });
}
