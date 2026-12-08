'use client';
/** Ceremony-day offline pack (like Nusuk): the stadium network jams, so save the route, maps and icons on the phone ahead of time.
 *  Ticket, seats and steps already live on the phone (localStorage). */
import { CloudDownload, CheckCircle2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { num, type Lang } from '@/lib/i18n';

const PACK = ['grad-route/index.html', 'grad-route/map.jpg', 'official/parking-buses.jpg', 'stadium-map/index.html', 'exit-plan/poster.jpg',
  ...['status', 'gown-appointment', 'gown-pickup', 'invitations', 'rehearsal', 'parking', 'buses', 'route-to-gate', 'seating', 'march', 'after'].map((id) => `step-icons/${id}-96.webp`)];
const KEY = 'gc-offline';

export default function OfflinePack({ lang }: { lang: Lang }) {
  const ar = lang === 'ar';
  const [saved, setSaved] = useState<string | null>(null);
  const [busy, setBusy] = useState(0);
  useEffect(() => { try { setSaved(localStorage.getItem(KEY)); } catch { /* blocked */ } }, []);
  const save = async () => {
    setBusy(1);
    let ok = 0;
    try {
      const c = 'caches' in window ? await caches.open('gc-v1') : null;
      for (const u of PACK) {
        try { const r = await fetch(u, { cache: 'reload' }); if (r.ok) { await c?.put(u, r.clone()); ok++; } } catch { /* skip */ }
        setBusy((b) => b + 1);
      }
    } catch { /* storage blocked */ }
    const at = new Date().toISOString();
    if (ok) { try { localStorage.setItem(KEY, at); } catch { /* blocked */ } setSaved(at); }
    setBusy(0);
  };
  const pct = busy ? Math.round((100 * (busy - 1)) / PACK.length) : 0;
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  // The popover closes on any tap outside it, on scroll, or on Escape.
  useEffect(() => {
    if (!open) return;
    const away = (e: Event) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const shut = () => setOpen(false);
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', away, true);
    window.addEventListener('scroll', shut, { capture: true, passive: true });
    window.addEventListener('wheel', shut, { passive: true });
    window.addEventListener('keydown', key);
    return () => { document.removeEventListener('pointerdown', away, true); window.removeEventListener('scroll', shut, true); window.removeEventListener('wheel', shut); window.removeEventListener('keydown', key); };
  }, [open]);
  // Collapsed: just a cloud with an arrow. Tap it to read what it does and save.
  return (
    <div ref={box} className="relative">
      <button onClick={() => setOpen(!open)} aria-expanded={open} aria-label={ar ? 'الحفظ للاستخدام دون إنترنت' : 'Save for offline use'} title={ar ? 'الحفظ دون إنترنت' : 'Offline'}
        className={`grid size-11 place-items-center rounded-full ring-1 ${saved ? 'bg-brand-50 text-brand-700 ring-brand-100' : 'bg-card text-brand-700 shadow-sm ring-black/5'}`}>
        {saved ? <CheckCircle2 className="size-5" aria-hidden /> : <CloudDownload className="size-5" aria-hidden />}
      </button>
      {open && (
        <div className="absolute end-0 top-12 z-20 w-72 max-w-[calc(100vw-24px)] rounded-2xl bg-card p-3.5 shadow-lg ring-1 ring-black/10">
          <p className="text-sm font-extrabold">{saved ? (ar ? 'محفوظ للاستخدام دون إنترنت ✓' : 'Saved for offline use ✓') : ar ? 'الحفظ للاستخدام دون إنترنت' : 'Save for offline use'}</p>
          <p className="mt-1 text-sm text-ink-600">{ar ? 'قد تضعف الشبكة داخل الاستاد. احفظ التذكرة والمسار والخرائط على جهازك مسبقًا.' : 'The network may be weak in the stadium. Save your ticket, route and maps on your phone in advance.'}</p>
          <button onClick={save} disabled={!!busy} aria-live="polite" className="mt-2.5 min-h-11 w-full rounded-xl bg-brand-700 text-sm font-extrabold text-white">
            {busy ? `${num(pct, lang)}٪` : saved ? (ar ? 'تحديث' : 'Refresh') : ar ? 'حفظ' : 'Save'}
          </button>
        </div>
      )}
    </div>
  );
}
