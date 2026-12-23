"use client";
import { useCallback, useEffect, useState } from "react";
import { getStatus, type Status } from "@/lib/platform";
import { getBrand, listProjects } from "./storage";
import type { BrandKit, Project } from "./types";

let statusReq: Promise<Status | null> | null = null;
export function useStatus() {
  const [s, set] = useState<Status | null>(null);
  useEffect(() => {
    statusReq ??= getStatus().catch(() => { statusReq = null; return null; });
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

export { api } from "@/lib/platform";

export const errorText = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong. Try again.");
