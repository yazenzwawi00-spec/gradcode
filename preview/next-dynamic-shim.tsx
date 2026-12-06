// Stand-in for next/dynamic in the standalone preview build.
import { lazy, Suspense, type ComponentType, type ReactNode } from 'react';
export default function dynamic<P extends object>(loader: () => Promise<{ default: ComponentType<P> }>, opts?: { loading?: () => ReactNode }) {
  const L = lazy(loader);
  return function Dyn(props: P) { return <Suspense fallback={opts?.loading?.() ?? null}><L {...props} /></Suspense>; };
}
