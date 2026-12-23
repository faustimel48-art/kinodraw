import { lazy, Suspense, type ComponentType } from "react";

export default function dynamic<P extends object>(load: () => Promise<{ default: ComponentType<P> }>, o?: { loading?: () => React.ReactNode }) {
  const C = lazy(load) as unknown as ComponentType<P>;
  return function Dynamic(p: P) { return <Suspense fallback={o?.loading?.() ?? null}><C {...p} /></Suspense>; };
}
