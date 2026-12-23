"use client";
import { X } from "lucide-react";
import { useState } from "react";
import { checklist } from "@/lib/reel/text";
import type { Reel } from "@/lib/reel/types";
import { uid } from "@/lib/types";

const toggle = (list: string[], key: string) => (list.includes(key) ? list.filter((k) => k !== key) : [...list, key]);
export const progress = (r: Reel) => { const t = checklist(r); return { done: t.filter((x) => r.done.includes(x.key)).length, all: t.length }; };

export function Checklist({ r, edit }: { r: Reel; edit: (fn: (r: Reel) => Reel) => void }) {
  const [text, setText] = useState("");
  const tasks = checklist(r), groups = [...new Set(tasks.map((t) => t.group))], { done, all } = progress(r);
  const add = () => {
    if (!text.trim()) return;
    edit((x) => ({ ...x, ownTasks: [...x.ownTasks, { id: `own:${uid()}`, text: text.trim() }] }));
    setText("");
  };
  return (
    <div className="max-w-[760px]">
      <div className="flex items-center gap-4 mb-6">
        <div className="h-2 flex-1 rounded-full bg-line overflow-hidden"><div className="h-full bg-rose transition-[width]" style={{ width: `${(done / Math.max(1, all)) * 100}%` }} /></div>
        <span className="hint">{done} of {all} done</span>
      </div>
      {groups.map((g) => (
        <section key={g} className="mb-7">
          <h3 className="font-serif font-semibold text-xl mb-1">{g}</h3>
          <ul>
            {tasks.filter((t) => t.group === g).map((t) => {
              const on = r.done.includes(t.key);
              return (
                <li key={t.key} className="flex items-start gap-1 border-b border-line">
                  <label className="flex flex-1 gap-3 py-2.5 cursor-pointer">
                    <input type="checkbox" className="mt-1 size-[17px] shrink-0" checked={on} onChange={() => edit((x) => ({ ...x, done: toggle(x.done, t.key) }))} />
                    <span className={on ? "text-soft line-through decoration-rose" : ""}>{t.text}</span>
                  </label>
                  <button className="btn btn-icon text-soft" aria-label={`Remove ${t.text}`} title="Remove" onClick={() => edit((x) => (t.own ? { ...x, ownTasks: x.ownTasks.filter((o) => o.id !== t.key) } : { ...x, hidden: [...x.hidden, t.key] }))}><X size={15} /></button>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
      <div className="flex gap-2">
        <input className="field" value={text} maxLength={200} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); add(); } }} placeholder="Add your own task" aria-label="New task" />
        <button className="btn" onClick={add}>Add</button>
      </div>
      {r.hidden.length > 0 && <button className="mt-4 underline underline-offset-4" onClick={() => edit((x) => ({ ...x, hidden: [] }))}>Bring back {r.hidden.length} removed</button>}
    </div>
  );
}
