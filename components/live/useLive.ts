'use client';
import { useCallback, useEffect, useState } from 'react';
import { EMPTY_LIVE, type LiveAction, type LiveState } from '@/lib/live';

/**
 * Polls /api/live every 4 s (serverless friendly). A change made in another tab of the same browser
 * arrives at once through BroadcastChannel, which makes the two-screen pitch demo instant.
 */
export function useLive() {
  const [live, setLive] = useState<LiveState>(EMPTY_LIVE);
  const pull = useCallback(async () => {
    try {
      const r = await fetch('/api/live', { cache: 'no-store' });
      if (r.ok) { const s = (await r.json()) as LiveState; setLive((cur) => (s.version !== cur.version || s.updated_at !== cur.updated_at ? s : cur)); }
    } catch { /* offline: keep the last state */ }
  }, []);
  useEffect(() => {
    pull();
    const t = setInterval(pull, 4000);
    const ch = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('gc-live') : null;
    if (ch) ch.onmessage = () => pull();
    const onStorage = (e: StorageEvent) => { if (e.key === 'gc-live-ping') pull(); };
    const onVis = () => { if (document.visibilityState === 'visible') pull(); };
    window.addEventListener('storage', onStorage);
    document.addEventListener('visibilitychange', onVis);
    return () => { clearInterval(t); ch?.close(); window.removeEventListener('storage', onStorage); document.removeEventListener('visibilitychange', onVis); };
  }, [pull]);
  const act = useCallback(async (a: LiveAction) => {
    const r = await fetch('/api/live', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(a) });
    if (r.ok) setLive(await r.json());
    try { new BroadcastChannel('gc-live').postMessage(1); } catch { /* old browser */ }
    try { localStorage.setItem('gc-live-ping', String(Date.now())); } catch { /* storage blocked */ }
    return r.ok;
  }, []);
  return { live, act };
}
