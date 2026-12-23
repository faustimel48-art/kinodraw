"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { useProjects } from "@/lib/hooks";
import { STATUSES } from "@/lib/options";
import { saveProject } from "@/lib/storage";
import { followStatus } from "@/lib/strategy/handoff";
import type { Status } from "@/lib/types";
import { ProjectActions } from "./ProjectActions";
import { Strip } from "./SlideThumb";

export function Library() {
  const { projects, reload } = useProjects();
  const router = useRouter();
  const status = useSearchParams().get("status") ?? "All";
  const [q, setQ] = useState("");
  if (!projects) return null;
  const needle = q.trim().toLowerCase();
  const list = projects.filter((p) => (status === "All" || p.status === status) && `${p.name} ${p.brief.topic} ${p.brief.contentType}`.toLowerCase().includes(needle));
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4 mb-7">
        <h1 className="text-4xl">My Projects</h1>
        <Link href="/create" className="btn btn-main">Create New Carousel</Link>
      </div>
      {projects.length > 0 && (
        <div className="flex flex-wrap gap-2 mb-8">
          {["All", ...STATUSES].map((s) => (
            <button key={s} className="chip" aria-pressed={s === status} onClick={() => router.replace(s === "All" ? "/projects" : `/projects?status=${encodeURIComponent(s)}`)}>{s}</button>
          ))}
          <input type="search" className="field !w-60 sm:ml-auto" placeholder="Search projects" aria-label="Search projects" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
      )}
      {!list.length && <p className="text-soft">{projects.length ? "No project matches. Try another status or search." : "Nothing here yet. Your first carousel will be saved here automatically."}</p>}
      <ul className="divide-y divide-line">
        {list.map((p) => (
          <li key={p.id} className="py-5 flex flex-wrap lg:flex-nowrap items-center gap-6">
            <Link href={`/projects/${p.id}`} className="shrink-0 shadow-slide" aria-label={`Open ${p.name}`}><Strip slides={p.slides} height={120} max={3} /></Link>
            <div className="min-w-0 flex-1 basis-64">
              <Link href={`/projects/${p.id}`} className="font-serif font-semibold text-xl leading-snug hover:underline underline-offset-4 line-clamp-2">{p.name}</Link>
              {p.brief.topic !== p.name && <p className="text-soft line-clamp-1">{p.brief.topic}</p>}
              <p className="hint mt-1">{p.brief.contentType}, {p.slides.length} slides, created {new Date(p.createdAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}</p>
            </div>
            <select className="field !w-36" aria-label={`Status of ${p.name}`} value={p.status} onChange={async (e) => { const next = { ...p, status: e.target.value as Status, updatedAt: Date.now() }; await saveProject(next); await followStatus(next); reload(); }}>
              {STATUSES.map((s) => <option key={s}>{s}</option>)}
            </select>
            <ProjectActions p={p} onChange={reload} />
          </li>
        ))}
      </ul>
    </>
  );
}
