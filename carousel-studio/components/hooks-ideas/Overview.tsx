"use client";
import { ArrowRight, Sparkles, Star, X } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "@/components/ui";
import { errorText } from "@/lib/hooks";
import { deleteRow, recentTopics, saveTheme, useLibrary, useRuns } from "@/lib/hooks-ideas/store";
import type { RunKind } from "@/lib/hooks-ideas/types";
import { Frame, Loading, LoadError } from "./Frame";

const PATH: Record<RunKind, string> = { ideas: "/ideas/generate", hooks: "/ideas/hooks", angles: "/ideas/angles" };
const NAME: Record<RunKind, string> = { ideas: "ideas", hooks: "hooks", angles: "angles" };
const topicLink = (t: string) => `/ideas/generate?topic=${encodeURIComponent(t)}`;

export function Overview() {
  const { data: lib, error, reload } = useLibrary();
  const { data: runs, error: runsError, reload: reloadRuns } = useRuns();
  const [text, setText] = useState("");
  const [source, setSource] = useState("");
  const main = <Link href="/ideas/generate" className="btn btn-main !min-h-12 !px-6 !text-base"><Sparkles size={18} />Generate Ideas</Link>;
  if (error || runsError) return <Frame title="Hook & Ideas" action={main}><LoadError retry={() => { reload(); reloadRuns(); }} /></Frame>;
  if (!lib || !runs) return <Frame title="Hook & Ideas" action={main}><Loading /></Frame>;
  const favs = lib.items.filter((i) => i.fav), topics = recentTopics(runs, lib.items), lead = favs[0];
  const head = (t: string, href?: string) => <div className="flex items-baseline justify-between gap-4 mb-3"><h2 className="text-2xl">{t}</h2>{href && <Link href={href} className="underline underline-offset-4 shrink-0">Show all</Link>}</div>;
  return (
    <Frame title="Hook & Ideas" text="What beauty studios need to hear next, and the first line that makes them stay." action={main}>
      <div className="bg-cream rounded-2xl px-6 py-8 md:p-10 mb-12 grid md:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] gap-10 items-center">
        {lead ? (
          <Link href="/ideas/library?show=fav" className="group">
            <span className="hint inline-flex items-center gap-1.5 mb-3"><Star size={15} className="fill-rose text-rose" />Your latest favourite</span>
            <span className="block font-serif font-semibold text-3xl md:text-[38px] leading-[1.12] tracking-[-0.02em] text-balance group-hover:underline decoration-1 underline-offset-8">{lead.hook || lead.title}</span>
          </Link>
        ) : (
          <p className="font-serif font-semibold text-3xl md:text-[38px] leading-[1.12] tracking-[-0.02em] text-balance">Star a hook you love and it will greet you here.</p>
        )}
        <ul className="grid divide-y divide-line">
          {[["/ideas/hooks", "Generate hooks", "Ten categories, from curious to contrarian"], ["/ideas/angles", "Turn one topic into ten", "Ten angles on the same subject"], ["/ideas/improve", "Improve a hook", "Old and new side by side"], ["/ideas/assistant", "Ask the assistant", "It knows your brand and audience"]].map(([href, t, d]) => (
            <li key={href}><Link href={href} className="group flex items-center justify-between gap-4 py-3"><span><span className="font-semibold block group-hover:underline underline-offset-4">{t}</span><span className="hint">{d}</span></span><ArrowRight size={18} className="text-roseink shrink-0" /></Link></li>
          ))}
        </ul>
      </div>
      <div className="grid lg:grid-cols-2 gap-x-16 gap-y-12">
        <section>
          {head("Recently generated")}
          {!runs.length ? <p className="text-soft">Whatever you generate stays here, even if you don’t save it.</p> : <ul className="divide-y divide-line border-y border-line">
            {runs.slice(0, 6).map((r) => <li key={r.id}><Link href={`${PATH[r.kind]}?run=${r.id}`} className="group block py-3"><span className="font-semibold line-clamp-1 group-hover:underline underline-offset-4">{r.topic || r.items[0]?.title || "Open topic"}</span>
              <span className="hint">{r.items.length} {NAME[r.kind]}, {new Date(r.createdAt).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}{r.demo ? ", sample texts" : ""}</span></Link></li>)}
          </ul>}
        </section>
        <section>
          {head("Saved favourites", favs.length ? "/ideas/library?show=fav" : undefined)}
          {!favs.length ? <p className="text-soft">No favourites yet. The star on any idea or hook puts it here.</p> : <ul className="divide-y divide-line border-y border-line">
            {favs.slice(0, 6).map((i) => <li key={i.id} className="py-3"><span className="font-serif font-semibold text-lg leading-snug block">{i.hook || i.title}</span><span className="hint">{[i.format, i.pillar].filter(Boolean).join(", ")}</span></li>)}
          </ul>}
        </section>
        <section>
          {head("Collections", "/ideas/library")}
          <ul className="grid sm:grid-cols-2 gap-x-8">
            {lib.collections.map((c) => <li key={c.id} className="border-b border-line"><Link href={`/ideas/library?c=${c.id}`} className="flex justify-between gap-3 py-2.5 hover:underline underline-offset-4">{c.name}<span className="text-soft">{lib.items.filter((i) => i.collections.includes(c.id)).length}</span></Link></li>)}
          </ul>
        </section>
        <section>
          {head("Themes you noticed")}
          <p className="text-soft mb-4 max-w-[56ch]">What are studios talking about right now? Only you fill this list. New ideas take it into account.</p>
          <form className="grid sm:grid-cols-[1.4fr_1fr_auto] gap-2 mb-3" onSubmit={async (e) => {
            e.preventDefault();
            if (!text.trim()) return toast("Write down the theme first.", true);
            try { await saveTheme(text.trim(), source.trim()); setText(""); setSource(""); reload(); } catch (err) { toast(errorText(err), true); }
          }}>
            <input className="field" aria-label="Theme" placeholder="Theme" maxLength={200} value={text} onChange={(e) => setText(e.target.value)} />
            <input className="field" aria-label="Where you saw it" placeholder="Where you saw it" maxLength={200} value={source} onChange={(e) => setSource(e.target.value)} />
            <button type="submit" className="btn">Add theme</button>
          </form>
          <ul className="divide-y divide-line">
            {lib.themes.map((t) => <li key={t.id} className="flex items-center gap-3 py-2"><span className="flex-1"><Link href={topicLink(t.text)} className="font-semibold hover:underline underline-offset-4">{t.text}</Link><span className="hint block">{t.source || "No source noted"}, {new Date(t.createdAt).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}</span></span>
              <button className="btn btn-icon" aria-label={`Remove ${t.text}`} onClick={async () => { try { await deleteRow(t.id); reload(); } catch (e) { toast(errorText(e), true); } }}><X size={16} /></button></li>)}
          </ul>
        </section>
      </div>
      {topics.length > 0 && <section className="mt-12">{head("Recently used topics")}<div className="flex flex-wrap gap-2">{topics.map((t) => <Link key={t} href={topicLink(t)} className="chip max-w-full truncate">{t}</Link>)}</div></section>}
    </Frame>
  );
}
