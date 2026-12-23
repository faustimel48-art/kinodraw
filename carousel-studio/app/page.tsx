"use client";
import { SquarePlus } from "lucide-react";
import Link from "next/link";
import { ProjectActions } from "@/components/ProjectActions";
import { Strip } from "@/components/SlideThumb";
import { TemplatePreview, TemplateStrip } from "@/components/TemplatePreview";
import { useBrand, useProjects } from "@/lib/hooks";
import { STATUSES } from "@/lib/options";
import { TEMPLATES } from "@/lib/templates";

export default function Dashboard() {
  const { projects, reload } = useProjects();
  const brand = useBrand();
  if (!projects || !brand) return null;
  const [latest, ...rest] = projects;
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-5 mb-8">
        <div>
          <h1 className="text-[44px]">{latest ? "Welcome back" : "Welcome to your studio"}</h1>
          <p className="text-soft mt-1">{latest ? "Pick up where you left off, or start something new." : "Give it a topic, get a carousel, make it yours."}</p>
        </div>
        <Link href="/create" className="btn btn-main !min-h-12 !px-6 !text-base"><SquarePlus size={18} />Create New Carousel</Link>
      </div>

      {latest ? (
        <Link href={`/projects/${latest.id}`} className="block group mb-4">
          <div className="shadow-slide"><Strip slides={latest.slides} height={330} /></div>
          <p className="mt-4 flex flex-wrap items-baseline gap-x-4"><span className="font-serif font-semibold text-2xl group-hover:underline underline-offset-4">{latest.name}</span><span className="text-soft">{latest.status}, {latest.slides.length} slides</span></p>
        </Link>
      ) : (
        <div className="shadow-slide mb-4"><TemplateStrip id={brand.templateId} brand={brand} height={330} /></div>
      )}

      {latest && (
        <dl className="flex flex-wrap gap-x-10 gap-y-3 border-y border-line py-4 my-8">
          <div className="flex items-baseline gap-2"><dd className="font-serif font-semibold text-2xl">{projects.length}</dd><dt>{projects.length === 1 ? "carousel" : "carousels"} created</dt></div>
          {STATUSES.map((s) => (
            <Link key={s} href={`/projects?status=${encodeURIComponent(s)}`} className="flex items-baseline gap-2 text-soft hover:text-mocha hover:underline underline-offset-4">
              <dd className="font-serif font-semibold text-2xl text-mocha">{projects.filter((p) => p.status === s).length}</dd><dt>{s}</dt>
            </Link>
          ))}
        </dl>
      )}

      {rest.length > 0 && (
        <section className="mb-12">
          <div className="flex items-baseline justify-between mb-3"><h2 className="text-2xl">Saved projects</h2><Link href="/projects" className="underline underline-offset-4">Show all</Link></div>
          <ul className="grid xl:grid-cols-2 gap-x-10">
            {rest.slice(0, 6).map((p) => (
              <li key={p.id} className="flex items-center gap-4 py-3 border-b border-line">
                <Link href={`/projects/${p.id}`} className="shrink-0" aria-label={`Open ${p.name}`}><Strip slides={p.slides} height={72} max={2} /></Link>
                <div className="min-w-0 flex-1">
                  <Link href={`/projects/${p.id}`} className="font-semibold hover:underline line-clamp-1">{p.name}</Link>
                  <p className="hint">{p.status}, {p.slides.length} slides</p>
                </div>
                <ProjectActions p={p} onChange={reload} />
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="mt-12">
        <div className="flex items-baseline justify-between mb-4"><h2 className="text-2xl">Start from a template</h2><Link href="/templates" className="underline underline-offset-4">See them in full</Link></div>
        <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-8 gap-4">
          {TEMPLATES.map((t) => (
            <Link key={t.id} href={`/create?template=${t.id}`} className="group text-sm leading-tight">
              <div className="border border-line mb-2"><TemplatePreview id={t.id} brand={brand} width={150} /></div>
              <span className="group-hover:underline underline-offset-4">{t.name}</span>
            </Link>
          ))}
        </div>
      </section>
    </>
  );
}
