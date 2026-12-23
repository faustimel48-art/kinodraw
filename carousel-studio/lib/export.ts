import { ctxOf, renderSlide } from "./render";
import { H, W, type Project } from "./types";

const slug = (s: string) =>
  s.toLowerCase().replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 50) || "carousel";
export const fileName = (p: Project, i: number) => `${slug(p.name)}-${String(i + 1).padStart(2, "0")}.png`;

async function slideBlob(p: Project, i: number, type = "image/png"): Promise<Blob> {
  const c = await renderSlide(p.slides[i], ctxOf(p.slides, i));
  if (c.width !== W || c.height !== H) throw new Error(`Slide ${i + 1} has the wrong size (${c.width} × ${c.height}).`);
  return new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error(`Slide ${i + 1} could not be exported.`))), type, 0.94));
}

export function download(blob: Blob, name: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30_000);
}

export const downloadSlide = async (p: Project, i: number) => download(await slideBlob(p, i), fileName(p, i));

export async function downloadZip(p: Project) {
  const zip = new (await import("jszip")).default();
  for (let i = 0; i < p.slides.length; i++) zip.file(fileName(p, i), await slideBlob(p, i));
  const e = p.extras;
  if (e.caption) zip.file("caption.txt", [e.caption, e.hashtags, `---\n${e.altCaption}`, `---\n${e.firstComment}`].filter(Boolean).join("\n\n"));
  download(await zip.generateAsync({ type: "blob" }), `${slug(p.name)}.zip`);
}

export async function makePdf(p: Project): Promise<Blob> {
  const { PDFDocument } = await import("pdf-lib");
  const doc = await PDFDocument.create();
  doc.setTitle(p.name);
  for (let i = 0; i < p.slides.length; i++) {
    const img = await doc.embedJpg(await (await slideBlob(p, i, "image/jpeg")).arrayBuffer());
    doc.addPage([W, H]).drawImage(img, { x: 0, y: 0, width: W, height: H });
  }
  return new Blob([(await doc.save()) as BlobPart], { type: "application/pdf" });
}
export const pdfName = (p: Project) => `${slug(p.name)}.pdf`;
