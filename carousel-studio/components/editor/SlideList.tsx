"use client";
import { ArrowDown, ArrowUp, Copy, Plus, Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { PLACEHOLDER } from "@/lib/create";
import { deleteSlide, duplicateSlide, insertSlide, moveSlide, selectSlide, useEditor } from "@/lib/editor";
import { KIND_LABEL } from "@/lib/options";
import { ctxOf } from "@/lib/render";
import { buildSlide } from "@/lib/templates";
import { SlideThumb } from "../SlideThumb";

export const MAX_TOTAL = 20; // Instagram's limit

export function SlideList({ compact }: { compact?: boolean }) {
  const project = useEditor((s) => s.project!), index = useEditor((s) => s.index);
  const { slides } = project;
  const [from, setFrom] = useState<number | null>(null);
  const [over, setOver] = useState<number | null>(null);
  const active = useRef<HTMLLIElement>(null);
  useEffect(() => { active.current?.scrollIntoView({ block: "nearest", inline: "nearest" }); }, [index]);
  const full = slides.length >= MAX_TOTAL;

  function add() {
    const { brand } = useEditor.getState();
    const [headline, body] = PLACEHOLDER[project.brief.language].value;
    // New slides go before the closing CTA.
    const at = index === slides.length - 1 && slides[index].kind === "cta" ? index : index + 1;
    insertSlide(at, buildSlide({ kind: "value", headline, body }, project.templateId, brand!, ctxOf(slides, Math.min(at, slides.length - 1)), brand!.layout));
  }

  return (
    <aside className={`${compact ? "max-md:hidden" : ""} max-md:order-2 md:w-[172px] shrink-0 max-md:border-t md:border-l border-line flex flex-col min-h-0`} aria-label="Slides">
      <ol className="flex-1 overflow-auto p-3 md:p-4 flex md:flex-col gap-3 md:gap-4">
        {slides.map((s, i) => (
          <li key={s.id} ref={i === index ? active : undefined} draggable data-slide={i}
            onDragStart={(e) => { setFrom(i); e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", String(i)); }}
            onDragOver={(e) => { if (from !== null) { e.preventDefault(); setOver(i); } }}
            onDrop={(e) => { e.preventDefault(); if (from !== null) moveSlide(from, i); setFrom(null); setOver(null); }}
            onDragEnd={() => { setFrom(null); setOver(null); }}
            className={`max-md:w-15 shrink-0 ${from === i ? "opacity-40" : ""}`}>
            <button onClick={() => selectSlide(i)} aria-current={i === index} aria-label={`Slide ${i + 1}, ${KIND_LABEL[s.kind]}`}
              className={`block w-full ${i === index ? "outline-2 outline-mocha outline-offset-3" : over === i && from !== null ? "outline-2 outline-rose outline-offset-3" : ""}`}>
              <SlideThumb slides={slides} index={i} width={140} className="shadow-slide pointer-events-none" />
            </button>
            <div className="max-md:hidden flex items-center justify-between mt-2 text-[13px]">
              <span>{i + 1} {KIND_LABEL[s.kind]}</span>
            </div>
            {i === index && (
              <div className="max-md:hidden flex justify-between -mx-1"><Tools i={i} /></div>
            )}
          </li>
        ))}
      </ol>
      <div className="px-2 pb-1 md:p-3 md:border-t border-line flex items-center">
        <span className="md:hidden flex-1 pl-1 text-sm">{index + 1} {KIND_LABEL[slides[index].kind]}</span>
        <span className="md:hidden flex"><Tools i={index} /></span>
        <button className="btn md:w-full" disabled={full} title={full ? "Instagram allows 20 slides at most" : undefined} onClick={add}><Plus size={17} />Add slide</button></div>
    </aside>
  );
}

function Tools({ i }: { i: number }) {
  const n = useEditor((s) => s.project!.slides.length), full = n >= MAX_TOTAL;
  return (
    <>
        <button className="p-1.5 max-md:p-2.5 rounded hover:bg-cream" title="Move up" aria-label="Move slide up" disabled={i === 0} onClick={() => moveSlide(i, i - 1)}><ArrowUp size={16} className="max-md:-rotate-90" /></button>
        <button className="p-1.5 max-md:p-2.5 rounded hover:bg-cream" title="Move down" aria-label="Move slide down" disabled={i === n - 1} onClick={() => moveSlide(i, i + 1)}><ArrowDown size={16} className="max-md:-rotate-90" /></button>
        <button className="p-1.5 max-md:p-2.5 rounded hover:bg-cream" title="Duplicate" aria-label="Duplicate slide" disabled={full} onClick={() => duplicateSlide(i)}><Copy size={16} /></button>
        <button className="p-1.5 max-md:p-2.5 rounded hover:bg-cream" title="Delete" aria-label="Delete slide" disabled={n < 2} onClick={() => deleteSlide(i)}><Trash2 size={16} /></button>
    </>
  );
}
