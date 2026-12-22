import type { AppState } from '../types';
import { defaultState } from './defaults';
import type { SaveStatus } from './store';

/**
 * Optionale Speicherung im privaten Bereich des Nutzers, wenn die App als Claude-Artefakt läuft.
 * Aufteilung: ein Dokument für Stammdaten, je eines pro Monat für Plan, Tagebuch und Einkauf.
 */
interface Snap { id: string; data(): { json?: string } | undefined; metadata: { fromCache: boolean; hasPendingWrites: boolean } }
interface QuerySnap { docs: Snap[]; metadata: { fromCache: boolean } }
interface Collection {
  doc(id: string): { set(d: object): Promise<void> };
  onSnapshot(next: (s: QuerySnap) => void, err: (e: { code: string }) => void): () => void;
}
interface ClaudeRuntime { use(n: 'db'): Promise<{ collection(p: string): Collection } | null>; use(n: 'user'): Promise<{ id(): Promise<string | null> } | null> }
declare global { interface Window { claude?: ClaudeRuntime & { use(n: string): Promise<unknown> } } }

export interface Cloud { push(s: AppState): void }
interface Hooks { onRemote(patch: (s: AppState) => AppState): void; onStatus(s: SaveStatus): void }

const MONTHLY = ['plans', 'log', 'shop'] as const;

export function toShards(s: AppState): Record<string, string> {
  const { plans: _p, log: _l, shop: _s, ...core } = s;
  const months: Record<string, Record<string, Record<string, unknown>>> = {};
  for (const k of MONTHLY) for (const [date, v] of Object.entries(s[k])) {
    ((months[`m-${date.slice(0, 7)}`] ??= { plans: {}, log: {}, shop: {} })[k])[date] = v;
  }
  return { core: JSON.stringify(core), ...Object.fromEntries(Object.entries(months).map(([k, v]) => [k, JSON.stringify(v)])) };
}

export function applyShard(s: AppState, id: string, json: string): AppState {
  const data = JSON.parse(json);
  if (id === 'core') return { ...s, ...data, plans: s.plans, log: s.log, shop: s.shop };
  const month = id.slice(2);
  const next = { ...s };
  for (const k of MONTHLY) {
    (next[k] as Record<string, unknown>) = { ...Object.fromEntries(Object.entries(s[k]).filter(([d]) => !d.startsWith(month))), ...data[k] };
  }
  return next;
}

const timeout = <T,>(p: Promise<T>, ms: number) =>
  Promise.race([p, new Promise<never>((_, rej) => setTimeout(() => rej(new Error('Zeitüberschreitung')), ms))]);

export async function connectCloud(h: Hooks): Promise<{ cloud: Cloud; initial: AppState | null } | null> {
  if (!window.claude?.use) return null;
  const [db, user] = await timeout(Promise.all([window.claude.use('db'), window.claude.use('user')]), 20000);
  const uid = await user?.id();
  if (!db || !uid) return null;
  const col = db.collection(`data/users/${uid}`);

  const known = new Map<string, string>(); // zuletzt bestätigter Stand
  const wanted = new Map<string, string>(); // noch zu schreiben
  const busy = new Set<string>();
  const timers = new Map<string, ReturnType<typeof setTimeout>>();

  async function flush(id: string) {
    clearTimeout(timers.get(id));
    const json = wanted.get(id);
    if (json == null || busy.has(id)) return;
    busy.add(id);
    let wait = 0;
    try {
      await col.doc(id).set({ json });
      known.set(id, json);
      if (wanted.get(id) === json) wanted.delete(id);
      h.onStatus(wanted.size ? 'speichert' : 'ok');
    } catch {
      h.onStatus('fehler');
      wait = 5000;
    }
    busy.delete(id);
    if (wanted.has(id)) timers.set(id, setTimeout(() => flush(id), wait));
  }
  const cloud: Cloud = {
    push(s) {
      const shards = toShards(s);
      for (const [id, json] of Object.entries(shards)) {
        if ((wanted.get(id) ?? known.get(id)) === json) continue;
        wanted.set(id, json);
        h.onStatus('speichert');
        clearTimeout(timers.get(id));
        timers.set(id, setTimeout(() => flush(id), 400));
      }
    },
  };
  document.addEventListener('visibilitychange', () => { if (document.hidden) [...wanted.keys()].forEach(flush); });

  const first = new Promise<AppState | null>((resolve, reject) => {
    let ready = false;
    col.onSnapshot((q) => {
      if (!ready) {
        if (q.metadata.fromCache) return;
        ready = true;
        let s = defaultState(), found = false;
        for (const d of q.docs) { const j = d.data()?.json; if (j) { known.set(d.id, j); s = applyShard(s, d.id, j); found = true; } }
        resolve(found ? s : null);
        return;
      }
      for (const d of q.docs) {
        const j = d.data()?.json;
        if (!j || d.metadata.hasPendingWrites || d.metadata.fromCache || wanted.has(d.id) || busy.has(d.id) || known.get(d.id) === j) continue;
        known.set(d.id, j);
        h.onRemote((s) => applyShard(s, d.id, j));
      }
    }, (e) => { h.onStatus('fehler'); reject(new Error(e.code)); });
  });
  return { cloud, initial: await timeout(first, 20000) };
}
