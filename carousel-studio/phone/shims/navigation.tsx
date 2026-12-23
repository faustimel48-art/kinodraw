import { useSyncExternalStore, type AnchorHTMLAttributes } from "react";

/** Stands in for next/link and next/navigation: the phone app is one page and keeps its place in the history state. */
let path = history.state?.path ?? "/";
const subs = new Set<() => void>();
const show = (p: string) => { path = p; subs.forEach((f) => f()); scrollTo(0, 0); };
addEventListener("popstate", (e) => show(e.state?.path ?? "/"));
export function go(p: string, replace = false) {
  try { history[replace ? "replaceState" : "pushState"]({ path: p }, ""); } catch { /* the page still changes */ }
  show(p);
}
const useFull = () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => path);
export const usePathname = () => useFull().split("?")[0];
export const useSearchParams = () => new URLSearchParams(useFull().split("?")[1] ?? "");
const router = { push: (p: string) => go(p), replace: (p: string) => go(p, true) };
export const useRouter = () => router;

export default function Link({ href, onClick, ...rest }: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) {
  return <a href="#" {...rest} onClick={(e) => { e.preventDefault(); onClick?.(e); go(href); }} />;
}
