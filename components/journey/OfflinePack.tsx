'use client';
/** Ceremony-day offline pack (like Nusuk): the stadium network jams, so save the route, maps and icons on the phone ahead of time.
 *  Ticket, seats and steps already live on the phone (localStorage). */
import { CloudDownload, CheckCircle2 } from 'lucide-react';
import { useEffect, useState } from 'react';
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
  return (
    <div className={`mt-4 flex items-center gap-3 rounded-2xl p-3.5 ring-1 ${saved ? 'bg-brand-50 ring-brand-100' : 'bg-card ring-black/5 shadow-sm'}`}>
      {saved ? <CheckCircle2 className="size-7 shrink-0 text-brand-700" aria-hidden /> : <CloudDownload className="size-7 shrink-0 text-brand-700" aria-hidden />}
      <div className="min-w-0 flex-1">
        <p className="text-sm font-extrabold">{saved ? (ar ? 'يشتغل بدون نت ✓' : 'Works offline ✓') : ar ? 'حزمة يوم الحفل بدون نت' : 'Ceremony-day offline pack'}</p>
        <p className="text-xs text-ink-600">{saved
          ? (ar ? 'تذكرتك، كرسيك، طريقك والخرائط محفوظة في جوالك.' : 'Your ticket, seat, route and maps are saved on your phone.')
          : ar ? 'النت يثقل في الاستاد. احفظ التذكرة والطريق والخرائط في جوالك من الحين.' : 'The network jams in the stadium. Save your ticket, route and maps now.'}</p>
      </div>
      <button onClick={save} disabled={!!busy} aria-live="polite" className={`min-h-11 shrink-0 rounded-xl px-3.5 text-sm font-extrabold ${saved ? 'bg-card text-brand-700 ring-1 ring-brand-100' : 'bg-brand-700 text-white'}`}>
        {busy ? `${num(pct, lang)}٪` : saved ? (ar ? 'حدّثها' : 'Refresh') : ar ? 'احفظها' : 'Save'}
      </button>
    </div>
  );
}
