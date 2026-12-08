/**
 * Smooth page changes everywhere (YAZEN 8 Dec standing rule): every switch between pages or tabs fades and lifts gently.
 * Uses the browser's View Transitions API where it exists (Chrome, Edge, Safari 18+); elsewhere the change is instant.
 * Reduced-motion users get no animation.
 */
import { flushSync } from 'react-dom';

type P = { catch?: (f: () => void) => unknown } | undefined;
type VT = { startViewTransition?: (cb: () => void) => { ready?: P; finished?: P; updateCallbackDone?: P } };

export function smooth(change: () => void) {
  const d = typeof document !== 'undefined' ? (document as unknown as VT) : null;
  const reduce = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  if (!d?.startViewTransition || reduce) { change(); return; }
  try {
    const t = d.startViewTransition(() => flushSync(change));
    // A new transition skips the running one; that is expected, so its rejected promises are not errors.
    for (const p of [t?.ready, t?.finished, t?.updateCallbackDone]) p?.catch?.(() => {});
  } catch { change(); }
}
