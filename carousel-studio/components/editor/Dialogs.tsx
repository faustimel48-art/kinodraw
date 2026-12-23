"use client";
import { ChevronLeft, ChevronRight, Download, LoaderCircle } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { downloadSlide, downloadZip, makePdf, pdfName, slideBlob } from "@/lib/export";
import { errorText } from "@/lib/hooks";
import { isPhoneApp, saveFile } from "@/lib/platform";
import type { Project } from "@/lib/types";
import { SlideThumb } from "../SlideThumb";
import { Modal, toast } from "../ui";

export function ExportDialog({ p, onClose }: { p: Project; onClose: () => void }) {
  const [busy, setBusy] = useState("");
  const [pdf, setPdf] = useState<{ url: string; blob: Blob } | null>(null);
  useEffect(() => () => { if (pdf) URL.revokeObjectURL(pdf.url); }, [pdf]);
  const run = async (key: string, fn: () => Promise<void>) => {
    setBusy(key);
    try { await fn(); } catch (e) { toast(errorText(e), true); }
    setBusy("");
  };
  if (pdf)
    return (
      <Modal title="PDF preview" onClose={onClose} wide>
        <iframe src={pdf.url} title="PDF preview" className="w-full h-[64vh] border border-line" />
        <div className="flex justify-end gap-2 mt-4">
          <button className="btn" onClick={() => setPdf(null)}>Back</button>
          <button className="btn btn-main" onClick={() => run("save", () => saveFile(pdf.blob, pdfName(p)))}><Download size={17} />Download PDF</button>
        </div>
      </Modal>
    );
  return (
    <Modal title="Export" onClose={onClose} wide>
      <div className="flex flex-wrap items-center gap-2 mb-6">
        <button className="btn btn-main" disabled={!!busy} onClick={() => run("zip", async () => { await downloadZip(p); toast("ZIP downloaded"); })}>
          {busy === "zip" ? <LoaderCircle size={17} className="animate-spin" /> : <Download size={17} />}Download all as ZIP</button>
        <button className="btn" disabled={!!busy} onClick={() => run("pdf", async () => { const blob = await makePdf(p); if (isPhoneApp) return saveFile(blob, pdfName(p)); setPdf({ blob, url: URL.createObjectURL(blob) }); })}>
          {busy === "pdf" && <LoaderCircle size={17} className="animate-spin" />}{isPhoneApp ? "Save as PDF" : "PDF preview"}</button>
        <span className="hint">{isPhoneApp ? "Tap a button to save a slide, or press and hold a picture to put it in your photos. " : ""}PNG, 1080 × 1350 px. The ZIP also contains your caption as a text file.</span>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-4">
        {p.slides.map((s, i) => (
          <div key={s.id}>
            {isPhoneApp ? <SlidePicture p={p} i={i} /> : <SlideThumb slides={p.slides} index={i} width={150} className="border border-line" />}
            <button className="btn w-full mt-2" disabled={!!busy} onClick={() => run(`s${i}`, () => downloadSlide(p, i))} aria-label={`Download slide ${i + 1} as PNG`}><Download size={15} />PNG {i + 1}</button>
          </div>
        ))}
      </div>
    </Modal>
  );
}

/** The finished file as a normal picture, so the phone's own "save to photos" works on it. */
function SlidePicture({ p, i }: { p: Project; i: number }) {
  const [url, setUrl] = useState("");
  useEffect(() => {
    let live = true, u = "";
    slideBlob(p, i).then((b) => { if (live) setUrl((u = URL.createObjectURL(b))); }).catch(() => {});
    return () => { live = false; if (u) URL.revokeObjectURL(u); };
  }, [p, i]);
  // eslint-disable-next-line @next/next/no-img-element
  return url ? <img src={url} alt={`Slide ${i + 1}`} className="block w-full border border-line" /> : <div className="aspect-4/5 bg-cream" />;
}

export function PreviewDialog({ p, start, onClose }: { p: Project; start: number; onClose: () => void }) {
  const row = useRef<HTMLDivElement>(null);
  const [i, setI] = useState(start);
  const go = (n: number, behavior: ScrollBehavior = "smooth") => row.current?.scrollTo({ left: n * row.current.clientWidth, behavior });
  useEffect(() => { go(start, "instant"); }, [start]);
  const n = p.slides.length;
  return (
    <Modal title="Preview" onClose={onClose}>
      <div className="relative w-[min(100%,54vh)] mx-auto" onKeyDown={(e) => { if (e.key === "ArrowRight") go(i + 1); if (e.key === "ArrowLeft") go(i - 1); }}>
        <div ref={row} tabIndex={0} aria-label="Swipe through the slides" onScroll={(e) => setI(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}
          className="flex overflow-x-auto snap-x snap-mandatory [scrollbar-width:none]">
          {p.slides.map((s, j) => <div key={s.id} className="w-full shrink-0 snap-start"><SlideThumb slides={p.slides} index={j} width={420} /></div>)}
        </div>
        {i > 0 && <button className="btn btn-icon !bg-white shadow-md absolute left-2 top-1/2 -translate-y-1/2" aria-label="Previous slide" onClick={() => go(i - 1)}><ChevronLeft size={18} /></button>}
        {i < n - 1 && <button className="btn btn-icon !bg-white shadow-md absolute right-2 top-1/2 -translate-y-1/2" aria-label="Next slide" onClick={() => go(i + 1)}><ChevronRight size={18} /></button>}
      </div>
      <div className="flex justify-center gap-1.5 mt-3" aria-label={`Slide ${i + 1} of ${n}`}>
        {p.slides.map((s, j) => <span key={s.id} className={`w-1.5 h-1.5 rounded-full ${j === i ? "bg-roseink" : "bg-line"}`} />)}
      </div>
      {p.extras.caption && <p className="mt-4 text-sm whitespace-pre-line max-h-28 overflow-y-auto">{p.extras.caption}</p>}
    </Modal>
  );
}
