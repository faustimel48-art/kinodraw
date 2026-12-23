"use client";
import { Clapperboard, FileText, FolderOpen, LayoutTemplate, Lightbulb, ListChecks, SquarePlus } from "lucide-react";
import Link from "next/link";
import { Frame } from "@/components/reel/parts";
import { isPlanned } from "@/components/reel/ReelLibrary";
import { ReelRow, shortDay } from "@/components/reel/ReelRow";
import { formatLabel } from "@/lib/reel/options";
import { useList } from "@/lib/reel/store";

const AREAS = [
  { href: "/reels/new", label: "Create New Reel", text: "From one thought to a script you can film", icon: SquarePlus },
  { href: "/reels/library", label: "My Reel Projects", text: "Everything you’ve made, with filters", icon: FolderOpen },
  { href: "/reels/templates", label: "Reel Templates", text: "Eight structures to start from", icon: LayoutTemplate },
  { href: "/reels/library?show=scripts", label: "Saved Scripts", text: "Reels that already have a text", icon: FileText },
  { href: "/reels/ideas", label: "Content Ideas", text: "New ideas for your audience", icon: Lightbulb },
  { href: "/reels/checklist", label: "Filming Checklist", text: "What’s left to do for each reel", icon: ListChecks },
];

export default function Page() {
  const { list, reload } = useList("reels");
  if (!list) return null;
  const [latest] = list;
  const today = new Date().toLocaleDateString("sv"), next = list.filter((r) => r.status !== "Published" && r.publishDate >= today).sort((a, b) => a.publishDate.localeCompare(b.publishDate)).slice(0, 4);
  const stats: [string, number, string][] = [
    ["Planned", list.filter((r) => isPlanned(r.status)).length, "Planned"], ["Finished", list.filter((r) => r.status === "Completed").length, "Completed"], ["Published", list.filter((r) => r.status === "Published").length, "Published"],
  ];
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-5 mb-8">
        <div><h1 className="text-[44px]">Reel Studio</h1><p className="text-soft mt-1">{latest ? "Film the next one, or start something new." : "One thought in, a reel you can film out."}</p></div>
        <Link href="/reels/new" className="btn btn-main !min-h-12 !px-6 !text-base"><Clapperboard size={18} />Create New Reel</Link>
      </div>
      {latest && (
        <Link href={`/reels/p/${latest.id}`} className="block group">
          <div className="flex gap-2.5 overflow-hidden rounded-md">{latest.scenes.slice(0, 8).map((s, i) => <Frame key={s.id} overlay={s.overlay} look={latest.overlayStyle} width={156} n={i + 1} />)}</div>
          <p className="mt-4 flex flex-wrap items-baseline gap-x-4"><span className="font-serif font-semibold text-2xl group-hover:underline underline-offset-4">{latest.title}</span><span className="text-soft">{latest.status}, {formatLabel(latest.brief.format)}, {latest.brief.length} s</span></p>
        </Link>
      )}
      <dl className="flex flex-wrap gap-x-10 gap-y-3 border-y border-line py-4 my-8">
        {stats.map(([label, n, s]) => (
          <Link key={label} href={`/reels/library?show=all&status=${s}`} className="flex items-baseline gap-2 text-soft hover:text-mocha hover:underline underline-offset-4"><dd className="font-serif font-semibold text-2xl text-mocha">{n}</dd><dt>{label}</dt></Link>
        ))}
      </dl>
      <nav aria-label="Reel Studio areas" className="grid sm:grid-cols-2 xl:grid-cols-3 gap-x-10 mb-12">
        {AREAS.map(({ href, label, text, icon: Icon }) => (
          <Link key={href} href={href} className="group flex items-start gap-4 border-b border-line py-4"><Icon size={22} strokeWidth={1.6} className="mt-0.5 text-roseink" /><span><span className="font-semibold block group-hover:underline underline-offset-4">{label}</span><span className="hint">{text}</span></span></Link>
        ))}
      </nav>
      {next.length > 0 && (
        <section className="mb-12"><h2 className="text-2xl mb-2">Coming up</h2>
          <ul>{next.map((r) => <li key={r.id} className="flex gap-5 border-b border-line py-2.5"><span className="w-28 shrink-0 text-soft">{shortDay(r.publishDate)}</span><Link className="font-semibold hover:underline" href={`/reels/p/${r.id}`}>{r.title}</Link><span className="hint ml-auto">{r.status}</span></li>)}</ul>
        </section>
      )}
      {list.length > 0 && (
        <section><div className="flex items-baseline justify-between"><h2 className="text-2xl">Recently created</h2><Link href="/reels/library" className="underline underline-offset-4">Show all</Link></div>
          <ul className="divide-y divide-line">{[...list].sort((a, b) => b.createdAt - a.createdAt).slice(0, 5).map((r) => <ReelRow key={r.id} r={r} onChange={reload} />)}</ul>
        </section>
      )}
    </>
  );
}
