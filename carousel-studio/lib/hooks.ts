"use client";
import { useCallback, useEffect, useState } from "react";
import { getBrand, listProjects } from "./storage";
import type { BrandKit, Project } from "./types";

export interface Status { mode: "ai" | "demo" | "locked"; model: string | null; password: boolean }
let statusReq: Promise<Status | null> | null = null;
export function useStatus() {
  const [s, set] = useState<Status | null>(null);
  useEffect(() => {
    statusReq ??= fetch("/api/status").then((r) => (r.ok ? r.json() : null)).catch(() => { statusReq = null; return null; });
    statusReq.then(set);
  }, []);
  return s;
}

export function useBrand() {
  const [b, set] = useState<BrandKit | null>(null);
  useEffect(() => { getBrand().then(set); }, []);
  return b;
}

export function useProjects() {
  const [projects, set] = useState<Project[] | null>(null);
  const reload = useCallback(() => listProjects().then(set), []);
  useEffect(() => { reload(); }, [reload]);
  return { projects, reload };
}

export async function api<T>(path: string, body: unknown): Promise<T> {
  const r = await fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })
    .catch(() => { throw new Error("No connection to the server. Check the internet and try again."); });
  const data = await r.json().catch(() => null);
  if (!r.ok || !data) throw new Error(data?.error ?? "The server took too long. Try again.");
  return data;
}

export const errorText = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong. Try again.");
