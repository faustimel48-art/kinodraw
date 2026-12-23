"use client";
import { Copy, Heart, LoaderCircle, Recycle, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Confirm, toast } from "@/components/ui";
import { errorText } from "@/lib/hooks";
import { FORMATS, formatOf } from "@/lib/repurpose/formats";
import { PROJECT_STATUSES, SOURCES } from "@/lib/repurpose/options";
import { change, duplicateRepurpose, planner, removeRepurpose } from "@/lib/repurpose/store";
import type { RepurposeProject, Variation } from "@/lib/repurpose/types";
import type { Pillar } from "@/lib/strategy/types";
import { day, ICON, LoadError, useRepurposeList } from "./shared";

const VIEWS = [
  { id: "overview", label: "Overview" }, { id: "projects", label: "Projects" }, { id: "originals", label: "Original content" },
  { id: "variations", label: "Variations" }, { id: "drafts", label: "Drafts" }, { id: "exported", label: "Exported" },
] as const;
type View = (typeof VIEWS)[number]["id"];
const url = (p: RepurposeProject, v?: string) => `/repurpose/p/${p.id}${v ? `?v=${v}` : ""}`;
interface Made { p: RepurposeProject; v: Variation }

export function Home() {
  const { list, failed, reload } = useRepurposeList();
  const router = useRouter();
  const q = useSearchParams().get("view"), view: View = VIEWS.find((v) => v.id === q)?.id ?? "overview";
  if (failed) return <LoadError retry={reload} />;
  if (!list) return <p className="text-soft flex items-center gap-2"><LoaderCircle size={17} className="animate-spin" />Loading your projects</p>;
  const made: Made[] = list.flatMap((p) => p.variations.map((v) => ({ p, v }))).sort((a, b) => b.v.updatedAt - a.v.updatedAt);
  const drafts = made.filter((m) => m.v.status === "Draft");
  const exported = list.flatMap((p) => p.exports.map((e) => ({ p, e, v: p.variations.find((v) => v.id === e.variationId) }))).sort((a, b) => b.e.at - a.e.at);
  const count: Partial<Record<View, number>> = { projects: list.length, originals: list.length, variations: made.length, drafts: drafts.length, exported: exported.length };
  const more = (v: View, n: number) => (n > 4 ? <Link href={`/repurpose?view=${v}`} className="underline underline-offset-4">Show all {n}</Link> : null);
  const exportedRow = ({ p, e, v }: (typeof exported)[number]) => <Row key={`${p.id}${e.at}${e.variationId}`} href={url(p, v?.id)} title={v ? v.title : p.title} note={`${e.what}, ${day(e.at)}${v ? `, from ${p.title}` : ""}`} format={v?.format} />;
  const originalRow = (p: RepurposeProject) => (
    <li key={p.id} className="flex items-center gap-4 py-3 border-b border-line">
      <Link href={url(p)} className="min-w-0 flex-1 group">
        <span className="block line-clamp-2 group-hover:underline underline-offset-4">{p.source.text.slice(0, 240)}</span>
        <span className="hint">{SOURCES.find((s) => s.id === p.source.kind)?.label}, {day(p.createdAt)}</span>
      </Link>
      <Link href={`/repurpose/new?from=repurpose:${p.id}`} className="btn shrink-0">Use again</Link>
    </li>
  );
  const variationRow = ({ p, v }: Made) => <Row key={v.id} href={url(p, v.id)} title={v.title} note={`${p.title}, ${v.status.toLowerCase()}`} format={v.format} />;

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-5 mb-7">
        <div>
          <h1 className="text-[40px]">Content Repurposing</h1>
          <p className="text-soft mt-1">One good idea, written for every place you post it.</p>
        </div>
        <Link href="/repurpose/new" className="btn btn-main !min-h-12 !px-6 !text-base"><Recycle size={18} />New project</Link>
      </div>

      {!list.length ? <Empty /> : (
        <>
          <nav aria-label="Views" className="flex gap-2 mb-9 max-md:overflow-x-auto max-md:-mx-5 max-md:px-5 md:flex-wrap">
            {VIEWS.map((v) => (
              <button key={v.id} className="chip whitespace-nowrap shrink-0" aria-pressed={v.id === view} onClick={() => router.replace(v.id === "overview" ? "/repurpose" : `/repurpose?view=${v.id}`)}>
                {v.label}{count[v.id] !== undefined && <span className="opacity-70"> {count[v.id]}</span>}
              </button>
            ))}
          </nav>
          {view === "overview" && (
            <div className="grid gap-12">
              <section>
                <Head title="Recent projects" more={more("projects", list.length)} />
                <ul>{list.slice(0, 4).map((p) => <ProjectRow key={p.id} p={p} reload={reload} />)}</ul>
              </section>
              <div className="grid lg:grid-cols-2 gap-x-14 gap-y-12">
                <Block title="Drafts" more={more("drafts", drafts.length)} empty="Variations you save as a draft wait for you here.">{drafts.slice(0, 4).map(variationRow)}</Block>
                <Block title="Recently exported" more={more("exported", exported.length)} empty="Copied out as a file, or sent to a studio or the calendar: it shows up here.">{exported.slice(0, 4).map(exportedRow)}</Block>
                <Block title="Generated variations" more={more("variations", made.length)} empty="Nothing generated yet. Open a project and choose a format.">{made.slice(0, 4).map(variationRow)}</Block>
                <Block title="Saved original content" more={more("originals", list.length)} empty="">{list.slice(0, 4).map(originalRow)}</Block>
              </div>
              {made.length > 0 && <PillarShare made={made} />}
            </div>
          )}
          {view === "projects" && <Projects list={list} reload={reload} />}
          {view === "originals" && <ul>{list.map(originalRow)}</ul>}
          {view === "variations" && <Rows empty="Nothing generated yet. Open a project and choose a format.">{made.map(variationRow)}</Rows>}
          {view === "drafts" && <Rows empty="No drafts. Use “Save as draft” on a variation to keep it here.">{drafts.map(variationRow)}</Rows>}
          {view === "exported" && <Rows empty="Nothing exported yet. Download a project, or send a variation to a studio or the calendar.">{exported.map(exportedRow)}</Rows>}
        </>
      )}
    </>
  );
}

function Empty() {
  return (
    <section className="border-t border-line pt-9 grid lg:grid-cols-[1fr_1.2fr] gap-10">
      <div>
        <h2 className="text-2xl mb-3">Start with something you already have</h2>
        <p className="max-w-[46ch] mb-6">A caption that did well, a blog article, a note on your phone. You choose the formats, and each one is written for its own place, with your message unchanged.</p>
        <Link href="/repurpose/new" className="btn">Add your first content</Link>
      </div>
      <ul className="grid sm:grid-cols-2 gap-x-8">
        {FORMATS.map((f) => { const I = ICON[f.id]; return <li key={f.id} className="flex gap-3 py-3 border-b border-line"><I size={19} strokeWidth={1.7} className="text-roseink mt-0.5 shrink-0" /><span><strong className="block">{f.label}</strong><span className="hint">{f.hint}</span></span></li>; })}
      </ul>
    </section>
  );
}
const Head = ({ title, more }: { title: string; more?: React.ReactNode }) => <div className="flex items-baseline justify-between gap-4 mb-2"><h2 className="text-2xl">{title}</h2>{more}</div>;
const Rows = ({ children, empty }: { children: React.ReactNode[]; empty: string }) => (children.length ? <ul>{children}</ul> : <p className="text-soft">{empty}</p>);
const Block = ({ title, more, children, empty }: { title: string; more: React.ReactNode; children: React.ReactNode[]; empty: string }) => <section><Head title={title} more={more} /><Rows empty={empty}>{children}</Rows></section>;
function Row({ href, title, note, format }: { href: string; title: string; note: string; format?: Variation["format"] }) {
  const I = format && ICON[format];
  return (
    <li className="border-b border-line">
      <Link href={href} className="flex items-center gap-3 py-3 group">
        {I && <I size={18} strokeWidth={1.7} className="text-roseink shrink-0" />}
        <span className="min-w-0"><span className="block font-semibold line-clamp-1 group-hover:underline underline-offset-4">{title}</span><span className="hint line-clamp-1">{note}</span></span>
      </Link>
    </li>
  );
}

function Projects({ list, reload }: { list: RepurposeProject[]; reload: () => void }) {
  const [q, setQ] = useState(""), [status, setStatus] = useState("All"), [format, setFormat] = useState("All"), [fav, setFav] = useState(false);
  const needle = q.trim().toLowerCase();
  const found = list.filter((p) => (status === "All" || p.status === status) && (format === "All" || p.variations.some((v) => v.format === format)) && (!fav || p.fav)
    && (!needle || [p.title, p.brief.topic, p.source.text, ...p.variations.flatMap((v) => [v.title, ...v.sections.flatMap((s) => Object.values(s.fields))])].join("\n").toLowerCase().includes(needle)));
  return (
    <>
      <div className="flex flex-wrap items-center gap-2 mb-6">
        <input type="search" className="field sm:!w-64" placeholder="Search projects and texts" aria-label="Search projects" value={q} onChange={(e) => setQ(e.target.value)} />
        <select className="field !w-auto" aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value)}><option value="All">Every status</option>{PROJECT_STATUSES.map((s) => <option key={s}>{s}</option>)}</select>
        <select className="field !w-auto" aria-label="Format" value={format} onChange={(e) => setFormat(e.target.value)}><option value="All">Every format</option>{FORMATS.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}</select>
        <button className="chip inline-flex items-center gap-1.5" aria-pressed={fav} onClick={() => setFav(!fav)}><Heart size={14} />Favorites</button>
      </div>
      {found.length ? <ul>{found.map((p) => <ProjectRow key={p.id} p={p} reload={reload} />)}</ul> : <p className="text-soft">No project matches. Try another search or filter.</p>}
    </>
  );
}

function ProjectRow({ p, reload }: { p: RepurposeProject; reload: () => void }) {
  const [ask, setAsk] = useState(false);
  const act = async (fn: () => Promise<unknown>, done?: string) => { try { await fn(); if (done) toast(done); reload(); } catch (e) { toast(errorText(e), true); } };
  return (
    <li className="border-b border-line py-4 flex flex-wrap items-center gap-x-6 gap-y-2">
      <Link href={url(p)} className="min-w-0 flex-1 basis-64 group">
        <span className="block font-serif font-semibold text-xl leading-snug line-clamp-2 group-hover:underline underline-offset-4">{p.title}</span>
        <span className="hint">{p.brief.objective}, edited {day(p.updatedAt)}</span>
      </Link>
      <span className="flex gap-2 text-roseink md:w-40" role="img" aria-label={p.variations.length ? p.variations.map((v) => formatOf(v.format).label).join(", ") : "No variations yet"}>
        {[...new Set(p.variations.map((v) => v.format))].map((f) => { const I = ICON[f]; return <I key={f} size={18} strokeWidth={1.7} />; })}
        {!p.variations.length && <span className="hint">No variations yet</span>}
      </span>
      <select className="field !w-36" aria-label={`Status of ${p.title}`} value={p.status} onChange={(e) => { const status = e.target.value as RepurposeProject["status"]; act(() => change(p.id, (x) => ({ ...x, status }))); }}>{PROJECT_STATUSES.map((s) => <option key={s}>{s}</option>)}</select>
      <span className="flex">
        <button className="btn btn-icon" aria-pressed={p.fav} aria-label={p.fav ? `Remove ${p.title} from favorites` : `Add ${p.title} to favorites`} onClick={() => act(() => change(p.id, (x) => ({ ...x, fav: !x.fav })))}><Heart size={17} className={p.fav ? "fill-rose text-rose" : ""} /></button>
        <button className="btn btn-icon" title="Duplicate" aria-label={`Duplicate ${p.title}`} onClick={() => act(() => duplicateRepurpose(p), "Project duplicated")}><Copy size={17} /></button>
        <button className="btn btn-icon" title="Delete" aria-label={`Delete ${p.title}`} onClick={() => setAsk(true)}><Trash2 size={17} /></button>
      </span>
      {ask && <Confirm title="Delete project?" action="Delete project" text={`“${p.title}”, its original content and ${p.variations.length} ${p.variations.length === 1 ? "variation" : "variations"} will be gone for good. Anything already sent to a studio or the calendar stays there.`} onClose={() => setAsk(false)} onYes={() => act(() => removeRepurpose(p.id), "Project deleted")} />}
    </li>
  );
}

/** Which pillars the variations support, and which are left out. */
function PillarShare({ made }: { made: Made[] }) {
  const [pillars, set] = useState<Pillar[] | null>(null);
  useEffect(() => { planner().then((s) => set(s.pillars)); }, []);
  if (!pillars?.length) return null;
  const of = (id: string) => made.filter(({ p, v }) => (v.pillarId ?? p.pillarId) === id).length;
  const max = Math.max(1, ...pillars.map((x) => of(x.id))), none = made.filter(({ p, v }) => !pillars.some((x) => x.id === (v.pillarId ?? p.pillarId))).length;
  return (
    <section>
      <Head title="Content pillars you support" more={<Link href="/strategy" className="underline underline-offset-4">Open strategy</Link>} />
      <ul className="grid md:grid-cols-2 gap-x-14">
        {pillars.map((x) => (
          <li key={x.id} className="grid grid-cols-[minmax(0,1fr)_96px_28px] items-center gap-4 py-2.5 border-b border-line">
            <span className="truncate">{x.name}</span>
            <span className="h-1.5 rounded-full bg-cream overflow-hidden"><span className="block h-full rounded-full" style={{ width: `${(of(x.id) / max) * 100}%`, background: x.color }} /></span>
            <span className="text-right tabular-nums">{of(x.id)}</span>
          </li>
        ))}
      </ul>
      {none > 0 && <p className="hint mt-3">{none} {none === 1 ? "variation has" : "variations have"} no pillar yet.</p>}
    </section>
  );
}
