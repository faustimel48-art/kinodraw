"use client";
import { ArrowLeft, Download, ImageIcon, LayoutTemplate, Play, Redo2, Shapes, Sparkles, Type, Undo2 } from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { duplicateEl, edit, flush, openEditor, patchEl, redo, removeEl, select, selectSlide, undo, useEditor } from "@/lib/editor";
import { fontsReady } from "@/lib/fonts";
import { STATUSES } from "@/lib/options";
import { getBrand, getProject } from "@/lib/storage";
import type { El, Status } from "@/lib/types";
import { CaptionView } from "./CaptionView";
import { ExportDialog, PreviewDialog } from "./Dialogs";
import { AiPanel, DesignPanel, ElementsPanel, ImagesPanel, TextPanel } from "./Panels";
import { SlideList } from "./SlideList";

const Stage = dynamic(() => import("./Stage"), { ssr: false, loading: () => <div className="flex-1" /> });

const TABS = [
  { id: "design", label: "Design", icon: LayoutTemplate },
  { id: "text", label: "Text", icon: Type },
  { id: "images", label: "Images", icon: ImageIcon },
  { id: "elements", label: "Elements", icon: Shapes },
  { id: "ai", label: "AI", icon: Sparkles },
] as const;
type Tab = (typeof TABS)[number]["id"];
const TAB_OF: Record<El["type"], Tab> = { text: "text", image: "images", shape: "elements" };

export function Editor({ id }: { id: string }) {
  const [state, setState] = useState<"loading" | "ready" | "missing">("loading");
  useEffect(() => {
    let live = true;
    Promise.all([getProject(id), getBrand(), fontsReady()]).then(([p, b]) => {
      if (!live) return;
      if (p) openEditor(p, b);
      setState(p ? "ready" : "missing");
    });
    const hide = () => { flush(); };
    document.addEventListener("visibilitychange", hide);
    addEventListener("pagehide", hide);
    return () => { live = false; flush(); document.removeEventListener("visibilitychange", hide); removeEventListener("pagehide", hide); };
  }, [id]);
  if (state === "missing")
    return <main className="p-12"><h1 className="text-3xl mb-3">This project isn’t in this browser</h1><p className="mb-5">It was deleted, or it was created on another device. You can restore it from a backup in Settings.</p><Link href="/projects" className="btn">Back to My Projects</Link></main>;
  return state === "ready" ? <Workspace /> : null;
}

function Workspace() {
  const p = useEditor((s) => s.project!), saved = useEditor((s) => s.saved), selected = useEditor((s) => s.selected), index = useEditor((s) => s.index);
  const canUndo = useEditor((s) => s.past.length > 0), canRedo = useEditor((s) => s.future.length > 0);
  const [tab, setTab] = useState<Tab>("text");
  const [view, setView] = useState<"design" | "caption">("design");
  const [dialog, setDialog] = useState<"export" | "preview" | null>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const type = p.slides[index].els.find((e) => e.id === selected)?.type;
  useEffect(() => { if (type) setTab(TAB_OF[type]); }, [type, selected]);

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest("input:not([type=range]),textarea,select,dialog")) return;
      const s = useEditor.getState(), mod = e.metaKey || e.ctrlKey, k = e.key.toLowerCase();
      const el = s.project?.slides[s.index].els.find((x) => x.id === s.selected);
      if (mod && k === "z") { e.preventDefault(); (e.shiftKey ? redo : undo)(); }
      else if (mod && k === "y") { e.preventDefault(); redo(); }
      else if (el && mod && k === "d") { e.preventDefault(); duplicateEl(el.id); }
      else if (el && (k === "delete" || k === "backspace")) { e.preventDefault(); removeEl(el.id); }
      else if (k === "escape") select(null);
      else if (k.startsWith("arrow") && !(e.target as HTMLElement).matches("input")) {
        const d = e.shiftKey ? 20 : 2, dx = k === "arrowleft" ? -d : k === "arrowright" ? d : 0, dy = k === "arrowup" ? -d : k === "arrowdown" ? d : 0;
        if (el) { e.preventDefault(); patchEl(el.id, { x: el.x + dx, y: el.y + dy }, "nudge"); }
        else if (dx) selectSlide(Math.max(0, Math.min(s.project!.slides.length - 1, s.index + Math.sign(dx))));
      }
    };
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  }, []);

  function onEdit(el: El) {
    select(el.id);
    if (el.type === "text") { setTab("text"); setTimeout(() => { input.current?.focus(); input.current?.select(); }, 60); }
    if (el.type === "image") { setTab("images"); setTimeout(() => document.querySelector<HTMLInputElement>("#panel input[type=file]")?.click(), 60); }
  }

  return (
    <div className="h-screen flex flex-col">
      <header className="flex items-center gap-3 border-b border-line px-4 h-15 shrink-0">
        <Link href="/projects" className="btn btn-icon" aria-label="Back to My Projects" title="Back to My Projects"><ArrowLeft size={19} /></Link>
        <input aria-label="Project name" value={p.name} maxLength={120} onChange={(e) => edit((x) => ({ ...x, name: e.target.value }), "name")}
          className="font-serif font-semibold text-lg bg-transparent rounded px-2 py-1 min-w-0 flex-1 max-w-[420px] hover:bg-cream" />
        <span className={`text-[13px] whitespace-nowrap ${saved === "error" ? "text-roseink font-semibold" : "text-soft"}`} aria-live="polite">{saved === "saved" ? "Saved" : saved === "saving" ? "Saving" : "Not saved: browser storage is full"}</span>
        {p.demo && <span className="text-[13px] rounded bg-blush px-2 py-1 whitespace-nowrap">Demo text</span>}
        <div className="mx-auto flex rounded-lg bg-cream p-1" role="group" aria-label="View">
          {(["design", "caption"] as const).map((v) => (
            <button key={v} aria-pressed={view === v} onClick={() => setView(v)} className="px-4 py-1 rounded-md text-sm font-semibold aria-pressed:bg-white aria-pressed:shadow-sm">{v === "design" ? "Slides" : "Caption"}</button>
          ))}
        </div>
        <button className="btn btn-icon" aria-label="Undo" title="Undo" disabled={!canUndo} onClick={undo}><Undo2 size={18} /></button>
        <button className="btn btn-icon" aria-label="Redo" title="Redo" disabled={!canRedo} onClick={redo}><Redo2 size={18} /></button>
        <select className="field !w-34" aria-label="Status" value={p.status} onChange={(e) => edit((x) => ({ ...x, status: e.target.value as Status }))}>{STATUSES.map((s) => <option key={s}>{s}</option>)}</select>
        <button className="btn" onClick={() => setDialog("preview")}><Play size={16} />Preview</button>
        <button className="btn btn-main" onClick={() => setDialog("export")}><Download size={16} />Export</button>
      </header>
      {view === "caption" ? <CaptionView /> : (
        <div className="flex flex-1 min-h-0">
          <nav className="w-19 shrink-0 bg-[#f2d8d3] py-3 px-1.5 grid gap-1 content-start" aria-label="Tools">
            {TABS.map(({ id, label, icon: I }) => (
              <button key={id} aria-pressed={tab === id} onClick={() => { setTab(id); if (type && TAB_OF[type] !== id) select(null); }}
                className="grid justify-items-center gap-1 rounded-lg py-2 text-[12.5px] hover:bg-white/50 aria-pressed:bg-white aria-pressed:font-semibold"><I size={19} strokeWidth={1.8} />{label}</button>
            ))}
          </nav>
          <div id="panel" className="w-[290px] shrink-0 border-r border-line overflow-y-auto p-4">
            {tab === "design" && <DesignPanel />}
            {tab === "text" && <TextPanel inputRef={input} />}
            {tab === "images" && <ImagesPanel />}
            {tab === "elements" && <ElementsPanel />}
            {tab === "ai" && <AiPanel />}
          </div>
          <div className="flex-1 min-w-0 flex bg-cream"><Stage onEdit={onEdit} /></div>
          <SlideList />
        </div>
      )}
      {dialog === "export" && <ExportDialog p={p} onClose={() => setDialog(null)} />}
      {dialog === "preview" && <PreviewDialog p={p} start={index} onClose={() => setDialog(null)} />}
    </div>
  );
}
