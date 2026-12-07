'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { EMPTY_LIVE, type LiveAction, type LiveState } from '@/lib/live';
import { ceremonyPhase, CEREMONY_START } from '@/lib/ceremony';

export type LiveHealth = 'loading' | 'ready' | 'offline' | 'stale';

/**
 * Polls /api/live. Fast (4 s) only around the ceremony, slow (60 s) on other days, paused while the tab is hidden,
 * and backs off (up to 60 s) when the server or network fails. A change made in another tab of the same browser
 * arrives at once through BroadcastChannel, which makes the two-screen pitch demo instant.
 * `health` says whether what you see is fresh: loading, ready, offline (no network) or stale (server not answering).
 */
export function useLive() {
  const [live, setLive] = useState<LiveState>(EMPTY_LIVE);
  const [health, setHealth] = useState<LiveHealth>('loading');
  const [lastOk, setLastOk] = useState<number | null>(null);
  const fails = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const pull = useCallback(async () => {
    try {
      const r = await fetch('/api/live', { cache: 'no-store' });
      if (!r.ok) throw new Error(String(r.status));
      const s = (await r.json()) as LiveState;
      setLive((cur) => (s.version !== cur.version || s.updated_at !== cur.updated_at ? s : cur));
      fails.current = 0; setHealth('ready'); setLastOk(Date.now());
    } catch {
      fails.current += 1; // keep the last state on screen, but say it may be old
      setHealth(typeof navigator !== 'undefined' && !navigator.onLine ? 'offline' : 'stale');
    }
  }, []);

  const schedule = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    const phase = ceremonyPhase(Date.now(), CEREMONY_START);
    const base = phase === 'doors' || phase === 'live' ? 4000 : 60_000;
    const wait = Math.min(60_000, base * 2 ** Math.min(fails.current, 4));
    timer.current = setTimeout(async () => { if (document.visibilityState === 'visible') await pull(); schedule(); }, wait);
  }, [pull]);

  const retry = useCallback(async () => { setHealth('loading'); await pull(); schedule(); }, [pull, schedule]);

  useEffect(() => {
    pull().then(schedule);
    const ch = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('gc-live') : null;
    if (ch) ch.onmessage = () => pull();
    const onStorage = (e: StorageEvent) => { if (e.key === 'gc-live-ping') pull(); };
    const onVis = () => { if (document.visibilityState === 'visible') pull(); };
    const onNet = () => { if (navigator.onLine) retry(); else setHealth('offline'); };
    window.addEventListener('storage', onStorage);
    window.addEventListener('online', onNet); window.addEventListener('offline', onNet);
    document.addEventListener('visibilitychange', onVis);
    return () => {
      if (timer.current) clearTimeout(timer.current); ch?.close();
      window.removeEventListener('storage', onStorage); window.removeEventListener('online', onNet); window.removeEventListener('offline', onNet);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [pull, schedule, retry]);

  const act = useCallback(async (a: LiveAction) => {
    const r = await fetch('/api/live', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(a) });
    if (r.ok) { setLive(await r.json()); setHealth('ready'); setLastOk(Date.now()); }
    try { new BroadcastChannel('gc-live').postMessage(1); } catch { /* old browser */ }
    try { localStorage.setItem('gc-live-ping', String(Date.now())); } catch { /* storage blocked */ }
    return r.ok;
  }, []);
  return { live, act, health, lastOk, retry };
}
