import { useSyncExternalStore } from 'react';
import type { AppState } from '../types';
import { defaultState } from './defaults';
import { connectCloud, type Cloud } from './cloud';

/** Zentraler Zustand mit automatischer Speicherung (Browser, in Claude zusätzlich geräteübergreifend). */
const KEY = 'keto-app-v1';
export type SaveMode = 'lokal' | 'cloud';
export type SaveStatus = 'ok' | 'speichert' | 'fehler';

let state: AppState = defaultState();
let status: SaveStatus = 'ok';
let mode: SaveMode = 'lokal';
let cloud: Cloud | null = null;
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());
const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };

/** Ergänzt fehlende Felder, damit ältere Stände und Sicherungen lesbar bleiben. */
export function normalize(raw: unknown): AppState {
  const d = defaultState();
  if (!raw || typeof raw !== 'object') return d;
  const r = raw as Partial<AppState>;
  return {
    ...d, ...r,
    profile: { ...d.profile, ...r.profile, medical: { ...d.profile.medical, ...r.profile?.medical } },
  };
}

function readLocal(): AppState | null {
  try { const t = localStorage.getItem(KEY); return t ? normalize(JSON.parse(t)) : null; } catch { return null; }
}
function writeLocal(): boolean {
  try { localStorage.setItem(KEY, JSON.stringify(state)); return true; } catch { return false; }
}
function setStatus(s: SaveStatus) { if (s !== status) { status = s; emit(); } }

function commit(next: AppState) {
  state = next;
  const ok = writeLocal();
  if (cloud) cloud.push(state); else setStatus(ok ? 'ok' : 'fehler');
  emit();
}

/** Ändert den Zustand über einen Entwurf. Gibt eine Funktion zum Rückgängigmachen zurück. */
export function update(fn: (draft: AppState) => void): () => void {
  const prev = state;
  const draft = structuredClone(state);
  fn(draft);
  commit(draft);
  return () => commit(prev);
}
export const replaceAll = (s: AppState) => commit(s);
export const getState = () => state;
export const useApp = () => useSyncExternalStore(subscribe, () => state);
export const useSaveStatus = () => useSyncExternalStore(subscribe, () => status);
export const getMode = () => mode;

export async function initStore(): Promise<void> {
  const local = readLocal();
  if (local) state = local;
  const c = await connectCloud({
    onRemote: (patch) => { state = normalize(patch(state)); writeLocal(); emit(); },
    onStatus: setStatus,
  });
  if (c) {
    cloud = c.cloud; mode = 'cloud';
    if (c.initial) { state = normalize(c.initial); writeLocal(); } else if (local) c.cloud.push(state);
  }
  emit();
}

// Zweites Fenster im selben Browser
addEventListener('storage', (e) => {
  if (e.key === KEY && !cloud) { const s = readLocal(); if (s) { state = s; emit(); } }
});
