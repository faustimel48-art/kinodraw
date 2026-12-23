import { LineCapStyle, PDFDocument, rgb, type PDFFont, type PDFImage, type PDFPage } from "pdf-lib";
import { fontBytes, publicUrl, saveFile } from "@/lib/platform";
import { formatLabel, PARTS } from "./options";
import { checklist, checklistText, overlayPlain, plain, scriptText, total, voiceText } from "./text";
import type { Reel } from "./types";

const W = 595, H = 842, M = 46;
const hex = (h: string) => rgb(...([1, 3, 5].map((n) => parseInt(h.slice(n, n + 2), 16) / 255) as [number, number, number]));
const C = { blush: hex("#F2D8D3"), rose: hex("#B97A86"), ink: hex("#8F4F5C"), mocha: hex("#493A34"), soft: hex("#75635C"), white: hex("#FFFDFC"), cream: hex("#FAF6F3"), line: hex("#E8DCD6") };

export const slugOf = (s: string) =>
  s.toLowerCase().replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 50) || "reel";

/** A branded A4 document that is written from top to bottom. */
export class Doc {
  page!: PDFPage;
  y = 0;
  private constructor(private doc: PDFDocument, private serif: PDFFont, private sans: PDFFont, private bold: PDFFont, private logo: PDFImage, private title: string, private kind: string) {}

  static async open(title: string, kind: string, facts: string) {
    const doc = await PDFDocument.create();
    doc.registerFontkit((await import("@pdf-lib/fontkit")).default);
    const [serif, sans, bold] = await Promise.all((["newsreader-600", "instrument-sans-400", "instrument-sans-600"] as const).map(async (f) => doc.embedFont(await fontBytes(f), { subset: true })));
    const img = new Image();
    img.src = publicUrl("/bl-logo.png");
    await img.decode();
    // Scaled down: the file is far larger than it is ever printed.
    const c = document.createElement("canvas");
    c.width = c.height = 360;
    c.getContext("2d")!.drawImage(img, 0, 0, 360, 360);
    const logo = await doc.embedPng(c.toDataURL("image/png"));
    doc.setTitle(title);
    doc.setAuthor("Bylunalistudio");
    const d = new Doc(doc, serif, sans, bold, logo, title, kind);
    d.first(facts);
    return d;
  }
  private first(facts: string) {
    const lines = this.wrap(this.title, this.serif, 25, W - 2 * M - 120).slice(0, 4), h = Math.max(136, 74 + lines.length * 29);
    this.page = this.doc.addPage([W, H]);
    this.page.drawRectangle({ x: 0, y: H - h, width: W, height: h, color: C.blush });
    this.page.drawImage(this.logo, { x: W - M - 100, y: H - h / 2 - 57, width: 114, height: 114 });
    this.text(this.kind, M, H - 42, 10.5, this.bold, C.ink);
    lines.forEach((l, i) => this.text(l, M, H - 70 - i * 29, 25, this.serif, C.mocha));
    this.text(facts, M, H - 70 - lines.length * 29 + 3, 10.5, this.sans, C.mocha);
    this.y = H - h - 30;
  }
  room(h: number) {
    if (this.y - h >= 56) return;
    this.page = this.doc.addPage([W, H]);
    this.y = H - 52;
  }
  /** The fonts hold Latin letters. Emojis and other characters are left out rather than printed as boxes. */
  private clean(s: string, f: PDFFont) {
    const known = (this.sets.get(f) ?? this.sets.set(f, new Set(f.getCharacterSet())).get(f))!;
    return [...s.replace(/→/g, "–").replace(/[\t\u00a0\u202f]/g, " ")].filter((c) => known.has(c.codePointAt(0)!)).join("");
  }
  private sets = new Map<PDFFont, Set<number>>();
  wrap(s: string, f: PDFFont, size: number, w: number): string[] {
    return s.split("\n").flatMap((par) => {
      const out: string[] = [];
      let line = "";
      for (let word of this.clean(par, f).split(/ +/)) {
        while (f.widthOfTextAtSize(word, size) > w) {
          let n = word.length - 1;
          while (n > 1 && f.widthOfTextAtSize(word.slice(0, n), size) > w) n--;
          if (line) { out.push(line); line = ""; }
          out.push(word.slice(0, n));
          word = word.slice(n);
        }
        const next = line ? `${line} ${word}` : word;
        if (f.widthOfTextAtSize(next, size) > w) { out.push(line); line = word; } else line = next;
      }
      return [...out, line];
    });
  }
  text(s: string, x: number, y: number, size: number, font: PDFFont, color = C.mocha) { this.page.drawText(this.clean(s, font), { x, y, size, font, color }); }
  heading(s: string) { if (this.y < H - 60) this.y -= 6; this.room(60); this.text(s, M, this.y - 14, 17, this.serif); this.y -= 34; }
  para(s: string, o: { size?: number; bold?: boolean; soft?: boolean; x?: number; gap?: number } = {}) {
    const size = o.size ?? 11, f = o.bold ? this.bold : this.sans, x = o.x ?? M, lh = size * 1.5;
    for (const l of this.wrap(s, f, size, W - M - x)) { this.room(lh); this.text(l, x, this.y - size, size, f, o.soft ? C.soft : C.mocha); this.y -= lh; }
    this.y -= o.gap ?? 6;
  }
  check(s: string, done: boolean) {
    const lines = this.wrap(s, this.sans, 11, W - 2 * M - 24);
    this.room(lines.length * 16 + 6);
    this.page.drawRectangle({ x: M, y: this.y - 12, width: 11, height: 11, borderColor: C.rose, borderWidth: 1, color: done ? C.blush : C.white });
    if (done) for (const [a, b, c, d] of [[2.5, -7, 4.8, -9.5], [4.8, -9.5, 9, -3.5]]) this.page.drawLine({ start: { x: M + a, y: this.y + b }, end: { x: M + c, y: this.y + d }, thickness: 1.4, color: C.ink, lineCap: LineCapStyle.Round });
    lines.forEach((l, i) => this.text(l, M + 24, this.y - 10.5 - i * 16, 11, this.sans, done ? C.soft : C.mocha));
    this.y -= lines.length * 16 + 6;
  }
  /** One storyboard row: a vertical frame with the overlay, the shooting notes beside it. */
  scene(r: Reel, n: number) {
    const s = r.scenes[n], FW = 88, FH = 156, x = M + FW + 22, w = W - M - x;
    const rows = ([["Video", s.film], ["Camera", [s.camera, s.movement].filter(Boolean).join(". ")], ["Voice", plain(s.spoken)], ["Material", s.material]] as const)
      .filter(([, v]) => v.trim()).map(([k, v]) => ({ k, lines: this.wrap(v, k === "Voice" ? this.bold : this.sans, 10, w - 56) }));
    const text = 34 + rows.reduce((a, b) => a + b.lines.length * 14.5 + 6, 0);
    this.room(Math.min(Math.max(FH, text), H - 120));
    const top = this.y;
    this.page.drawRectangle({ x: M, y: top - FH, width: FW, height: FH, color: C.cream, borderColor: C.line, borderWidth: 1 });
    this.text(String(n + 1), M + 9, top - 24, 19, this.serif, C.rose);
    const lines = overlayPlain(s.overlay).split("\n").filter(Boolean).flatMap((l) => this.wrap(l, this.bold, 8.5, FW - 18)).slice(0, 5);
    if (lines.length) {
      const bh = lines.length * 12.5 + 11, by = top - FH / 2 - bh / 2, dark = r.overlayStyle === "mocha";
      if (r.overlayStyle !== "serif") this.page.drawRectangle({ x: M + 6, y: by, width: FW - 12, height: bh, color: dark ? C.mocha : C.blush });
      lines.forEach((l, i) => this.text(l, M + (FW - this.bold.widthOfTextAtSize(this.clean(l, this.bold), 8.5)) / 2, by + bh - 14 - i * 12.5, 8.5, this.bold, dark ? C.white : C.mocha));
    }
    this.text(PARTS.find((p) => p.id === s.part)!.label, x, top - 13, 13, this.serif);
    const t = `${s.seconds} s`;
    this.text(t, W - M - this.sans.widthOfTextAtSize(t, 10.5), top - 12, 10.5, this.sans, C.soft);
    this.y = top - 34;
    for (const { k, lines: ls } of rows) {
      ls.forEach((l, i) => {
        if (this.y < 50) { this.page = this.doc.addPage([W, H]); this.y = H - 52; }
        if (!i) this.text(k, x, this.y - 8, 9.5, this.sans, C.ink);
        this.text(l, x + 56, this.y - 8, 10, k === "Voice" ? this.bold : this.sans);
        this.y -= 14.5;
      });
      this.y -= 6;
    }
    if (this.y < top) this.y = Math.min(this.y, top - FH);
    this.y -= 22;
  }
  async blob() {
    const pages = this.doc.getPages();
    pages.forEach((p, i) => {
      this.page = p;
      this.text("Bylunalistudio", M, 28, 9, this.sans, C.soft);
      const t = `${i + 1} / ${pages.length}`;
      this.text(t, W - M - this.sans.widthOfTextAtSize(t, 9), 28, 9, this.sans, C.soft);
    });
    return new Blob([(await this.doc.save()) as BlobPart], { type: "application/pdf" });
  }
}

const day = (d: string) => (d ? new Date(`${d}T12:00`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" }) : "");
const facts = (r: Reel) => [formatLabel(r.brief.format), `${total(r.scenes)} seconds`, `${r.scenes.length} scenes`, day(r.publishDate)].filter(Boolean).join("   ·   ");

export async function storyboardPdf(r: Reel) {
  const d = await Doc.open(r.title, "Reel storyboard", facts(r));
  r.scenes.forEach((_, n) => d.scene(r, n));
  return d.blob();
}
export async function scriptPdf(r: Reel) {
  const d = await Doc.open(r.title, "Reel script", facts(r));
  for (const p of PARTS) {
    const scenes = r.scenes.filter((s) => s.part === p.id);
    if (!scenes.length) continue;
    d.heading(p.label);
    for (const s of scenes) {
      if (s.spoken.trim()) d.para(plain(s.spoken), { size: 13, gap: 3 });
      if (s.overlay.trim()) d.para(`On screen: ${overlayPlain(s.overlay).replace(/\n/g, " / ")}`, { soft: true, size: 10 });
    }
  }
  const e = r.extras;
  if (e.caption) { d.heading("Caption"); d.para(e.caption); d.para(e.hashtags, { soft: true }); }
  if (e.cta) { d.heading("Call to action"); d.para(e.cta); }
  if (e.firstComment) { d.heading("First comment"); d.para(e.firstComment); }
  return d.blob();
}
export async function checklistPdf(r: Reel) {
  const d = await Doc.open(r.title, "Filming checklist", facts(r));
  let g = "";
  for (const t of checklist(r)) {
    if (t.group !== g) { if (g) d.y -= 10; d.heading((g = t.group)); }
    d.check(t.text, r.done.includes(t.key));
  }
  return d.blob();
}

const txt = (s: string) => new Blob(["\ufeff", s.replace(/\n/g, "\r\n")], { type: "text/plain" });
export const EXPORTS = {
  storyboard: { label: "Storyboard", kind: "PDF", hint: "Every scene with frame, camera and text", ext: "storyboard.pdf", make: storyboardPdf },
  script: { label: "Script document", kind: "PDF", hint: "Script, caption and first comment to read", ext: "skript.pdf", make: scriptPdf },
  checklist: { label: "Scene checklist", kind: "PDF", hint: "To tick off while filming", ext: "checkliste.pdf", make: checklistPdf },
  txt: { label: "Script", kind: "TXT", hint: "Everything as plain text", ext: "skript.txt", make: async (r: Reel) => txt(scriptText(r)) },
  voice: { label: "Voiceover with marks", kind: "TXT", hint: "Only what you say, with pauses and emphasis", ext: "voiceover.txt", make: async (r: Reel) => txt(voiceText(r, true)) },
  checktxt: { label: "Scene checklist", kind: "TXT", hint: "For your notes app", ext: "checkliste.txt", make: async (r: Reel) => txt(checklistText(r)) },
};
export type ExportId = keyof typeof EXPORTS;
export const download = async (r: Reel, id: ExportId) => saveFile(await EXPORTS[id].make(r), `${slugOf(r.title)}-${EXPORTS[id].ext}`);
