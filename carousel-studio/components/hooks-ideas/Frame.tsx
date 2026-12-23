"use client";
import { LoaderCircle } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { useStatus } from "@/lib/hooks";
import { AUDIENCES } from "@/lib/hooks-ideas/options";

const TABS = [
  { href: "/ideas", label: "Overview" }, { href: "/ideas/generate", label: "Ideas" }, { href: "/ideas/hooks", label: "Hooks" }, { href: "/ideas/angles", label: "Angles" },
  { href: "/ideas/improve", label: "Improve a hook" }, { href: "/ideas/library", label: "Library" }, { href: "/ideas/assistant", label: "Assistant" },
];

export function Frame({ title, text, action, children }: { title: string; text?: string; action?: ReactNode; children: ReactNode }) {
  const path = usePathname();
  return (
    <>
      <nav aria-label="Hook & Ideas" className="flex gap-6 overflow-x-auto border-b border-line mb-8 md:mb-10 max-md:-mx-5 max-md:px-5 [scrollbar-width:none]">
        {TABS.map((t) => (
          <Link key={t.href} href={t.href} aria-current={path === t.href ? "page" : undefined}
            className={`pb-2.5 pt-1 whitespace-nowrap border-b-2 -mb-px ${path === t.href ? "border-rose font-semibold" : "border-transparent text-soft hover:text-mocha"}`}>{t.label}</Link>
        ))}
      </nav>
      <div className="flex flex-wrap items-end justify-between gap-5 mb-8">
        <div>
          <h1 className="text-4xl md:text-[44px]">{title}</h1>
          {text && <p className="text-soft mt-2 max-w-[62ch]">{text}</p>}
        </div>
        {action}
      </div>
      {children}
    </>
  );
}

export const Loading = () => <p className="text-soft flex items-center gap-2" role="status"><LoaderCircle size={17} className="animate-spin" />Loading</p>;
export const LoadError = ({ retry }: { retry: () => void }) => (
  <div role="alert"><p className="mb-3">Your saved ideas couldn’t be loaded. Nothing has been deleted.</p><button className="btn" onClick={retry}>Try again</button></div>
);

/** What a running or failed generation says. The form keeps its content either way. */
export function Progress({ busy, error, idle }: { busy: boolean; error: string; idle?: string }) {
  const status = useStatus();
  const [s, setS] = useState(0);
  useEffect(() => {
    if (!busy) return;
    const start = Date.now(), t = setInterval(() => setS(Math.round((Date.now() - start) / 1000)), 1000);
    return () => { clearInterval(t); setS(0); };
  }, [busy]);
  if (error && !busy) return <p role="alert" className="text-roseink font-semibold">{error}</p>;
  return <span className="hint" aria-live="polite">{busy ? `${s} s. This can take a minute.` : status?.mode === "demo" ? idle ?? "Demo mode: you’ll get sample texts that don’t follow your topic." : ""}</span>;
}

export function Audience({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  return (
    <div role="group" aria-label="Target audience">
      <span className="label">Target audience</span>
      <div className="flex flex-wrap gap-2">
        {[...new Set([...AUDIENCES, ...value])].map((a) => (
          <button type="button" key={a} className="chip" aria-pressed={value.includes(a)} onClick={() => onChange(value.includes(a) ? value.filter((x) => x !== a) : [...value, a])}>{a}</button>
        ))}
      </div>
    </div>
  );
}

export const any = (list: readonly string[], label: string) => [{ id: "", label }, ...list.map((x) => ({ id: x, label: x }))];
