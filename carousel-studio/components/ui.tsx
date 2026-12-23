"use client";
import { X } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";
import { create } from "zustand";

const useToasts = create<{ list: { id: number; text: string; error?: boolean }[] }>(() => ({ list: [] }));
let n = 0;
export function toast(text: string, error = false) {
  const id = ++n;
  useToasts.setState((s) => ({ list: [...s.list, { id, text, error }] }));
  setTimeout(() => useToasts.setState((s) => ({ list: s.list.filter((t) => t.id !== id) })), error ? 7000 : 3200);
}
export function Toasts() {
  const list = useToasts((s) => s.list);
  return (
    <div aria-live="polite" className="fixed bottom-24 md:bottom-5 left-1/2 -translate-x-1/2 z-50 grid gap-2 justify-items-center pointer-events-none">
      {list.map((t) => (
        <div key={t.id} className={`rounded-lg px-4 py-2.5 text-white shadow-lg max-w-md ${t.error ? "bg-roseink" : "bg-mocha"}`}>{t.text}</div>
      ))}
    </div>
  );
}

export function Modal({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { const d = ref.current!; if (!d.open) d.showModal(); return () => d.close(); }, []);
  return (
    <dialog ref={ref} onCancel={(e) => { e.preventDefault(); onClose(); }} onClick={(e) => e.target === ref.current && onClose()} aria-label={title}
      className={`m-auto rounded-2xl bg-white text-mocha p-0 w-[calc(100vw-32px)] max-h-[92vh] ${wide ? "max-w-[1080px]" : "max-w-md"}`}>
      <div className="p-6">
        <div className="flex items-center justify-between gap-4 mb-5">
          <h2 className="text-2xl">{title}</h2>
          <button type="button" className="btn btn-icon" onClick={onClose} aria-label="Close"><X size={19} /></button>
        </div>
        {children}
      </div>
    </dialog>
  );
}

export function Confirm({ title, text, action, onYes, onClose }: { title: string; text: string; action: string; onYes: () => void; onClose: () => void }) {
  return (
    <Modal title={title} onClose={onClose}>
      <p>{text}</p>
      <div className="flex justify-end gap-2 mt-6">
        <button className="btn" onClick={onClose}>Cancel</button>
        <button className="btn btn-main" onClick={() => { onYes(); onClose(); }}>{action}</button>
      </div>
    </Modal>
  );
}

export function Select({ label, value, options, onChange }: { label: string; value: string; options: readonly (string | { id: string; label: string })[]; onChange: (v: string) => void }) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      <select className="field" value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map((o) => (typeof o === "string" ? <option key={o}>{o}</option> : <option key={o.id} value={o.id}>{o.label}</option>))}
      </select>
    </label>
  );
}

export function Range({ label, value, min, max, step = 1, suffix = "", onChange }: { label: string; value: number; min: number; max: number; step?: number; suffix?: string; onChange: (v: number) => void }) {
  return (
    <label className="block">
      <span className="label flex justify-between">{label}<span className="font-normal text-soft">{Math.round(value * 100) / 100}{suffix}</span></span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(+e.target.value)} />
    </label>
  );
}

export function ColorField({ label, value, swatches, onChange }: { label: string; value: string; swatches: string[]; onChange: (v: string) => void }) {
  return (
    <div role="group" aria-label={label}>
      <span className="label">{label}</span>
      <div className="flex items-center gap-2 flex-wrap">
        {swatches.map((c, i) => (
          <button type="button" key={i} onClick={() => onChange(c)} aria-label={`${label} ${c}`} aria-pressed={c.toLowerCase() === value.toLowerCase()} style={{ background: c }}
            className="w-8 h-8 rounded-full border border-mocha/25 aria-pressed:ring-2 aria-pressed:ring-mocha aria-pressed:ring-offset-2" />
        ))}
        <input type="color" value={value} onChange={(e) => onChange(e.target.value)} aria-label={`${label}: custom colour`} className="w-9 h-9 bg-transparent" />
      </div>
    </div>
  );
}

export function FileButton({ children, onFile, className = "btn" }: { children: ReactNode; onFile: (f: File) => void; className?: string }) {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <>
      <button type="button" className={className} onClick={() => ref.current!.click()}>{children}</button>
      <input ref={ref} type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) onFile(f); }} />
    </>
  );
}
