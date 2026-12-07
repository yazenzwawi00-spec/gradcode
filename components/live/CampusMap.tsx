'use client';
import { Maximize2, Minimize2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import GradLoader from '../ui/GradLoader';
import type { Lang } from '@/lib/i18n';

/** Where the 3D campus map lives (public/campus-3d, imported with scripts/import-campus3d.mjs). Relative so the preview works too. */
const MAP_SRC = 'campus-3d/index.html';

/** Follow the map's own language button: when someone switches language inside the map, switch the whole site. */
export function useMapLang(setLang: (l: Lang) => void) {
  useEffect(() => {
    const on = (e: MessageEvent) => { const d = e.data; if (d?.type === 'gc-map-lang' && (d.lang === 'ar' || d.lang === 'en')) setLang(d.lang); };
    window.addEventListener('message', on);
    return () => window.removeEventListener('message', on);
  }, [setLang]);
}

/**
 * The ceremony-day campus map in 3D (with its own light 2D version for weak phones):
 * entry and exit routes per visitor group, gates, parking lots, buildings and shuttles.
 * `group` pre-selects a route group, e.g. 'fam' for families or 'vip' for guests of honor.
 */
export default function CampusMap({ lang, group }: { lang: Lang; group?: 'fam' | 'sgl' | 'vip' | 'fem' | 'fac' }) {
  const t = (ar: string, en: string) => (lang === 'ar' ? ar : en);
  const frame = useRef<HTMLIFrameElement>(null);
  const [full, setFull] = useState(false);
  // The URL only sets the first language; later switches go by message so the map keeps its place.
  const [src] = useState(() => `${MAP_SRC}?lang=${lang}${group ? `&g=${group}` : ''}`);
  const send = () => frame.current?.contentWindow?.postMessage({ type: 'gc-lang', lang }, '*');
  const [loaded, setLoaded] = useState(false);
  useEffect(send, [lang]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!full) return;
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setFull(false);
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [full]);

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-ink-600">{t('اختر نوع المسار وفئتك، واضغط على أي مكان لتفاصيله', 'Pick a route type and your group, then tap any place for details')}</p>
        <button onClick={() => setFull(true)} className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-card px-3 py-1.5 text-xs font-bold shadow-sm ring-1 ring-black/5">
          <Maximize2 className="size-3.5" />{t('ملء الشاشة', 'Full screen')}
        </button>
      </div>
      <div className={full ? 'fixed inset-0 z-50 bg-brand-900' : 'relative h-[68vh] min-h-[420px] overflow-hidden rounded-3xl ring-1 ring-black/10'}>
        {!loaded && <div className="absolute inset-0 z-10"><GradLoader variant="block" text={t('نرسم لك خريطة الجامعة…', 'Drawing the campus map…')} /></div>}
        <iframe ref={frame} src={src} onLoad={() => { setLoaded(true); send(); }} title={t('خريطة الجامعة ثلاثية الأبعاد', '3D campus map')}
          className="size-full border-0" allow="fullscreen" loading="lazy" />
        {full && (
          <button onClick={() => setFull(false)} className="absolute bottom-4 start-1/2 inline-flex -translate-x-1/2 items-center gap-1.5 rounded-full bg-brand-900 px-4 py-2 text-sm font-bold text-white shadow-lg ring-1 ring-white/20 rtl:translate-x-1/2">
            <Minimize2 className="size-4" />{t('رجوع', 'Back')}
          </button>
        )}
      </div>
      <p className="text-xs text-ink-400">{t('المواقع والارتفاعات تقريبية، مرسومة من خرائط المنظمين.', 'Positions and heights are approximate, traced from the organizers’ maps.')}</p>
    </div>
  );
}

/** Who the stadium map opens for: families, single guests, male or female graduates, or people needing access help. */
export type StadiumWho = 'fam' | 'single' | 'male' | 'female' | 'access';

/**
 * The attendees' stadium map (public/stadium-map, imported with scripts/import-stadium-map.mjs):
 * the stadium from above, gates, stands, the field by college, and each group's way in and out.
 * The page itself is in Arabic.
 */
export function StadiumMap({ lang, who, exit, college, wave }: { lang: Lang; who?: StadiumWho; exit?: boolean; college?: string; wave?: number }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const t = (ar: string, en: string) => (lang === 'ar' ? ar : en);
  const [full, setFull] = useState(false);
  const [loaded, setLoaded] = useState(false);
  // The address is fixed on first render; later wave changes go by message so the map keeps its place.
  const [src] = useState(() => {
    const q = new URLSearchParams();
    if (exit) { q.set('mode', 'exit'); if (college) q.set('college', college); } else if (who) q.set('who', who);
    if (wave) q.set('wave', String(wave));
    return `stadium-map/index.html${q.size ? `?${q}` : ''}`;
  });
  const sendWave = () => frame.current?.contentWindow?.postMessage({ type: 'exit-wave', n: wave ?? 0 }, '*');
  useEffect(sendWave, [wave]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!full) return;
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setFull(false);
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [full]);
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-ink-600">{t('اختر فئتك وتشوف بوابتك ومكانك وطريق الخروج', 'Pick your group to see your gate, your place and the way out (map in Arabic)')}</p>
        <button onClick={() => setFull(true)} className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-card px-3 py-1.5 text-xs font-bold shadow-sm ring-1 ring-black/5">
          <Maximize2 className="size-3.5" />{t('ملء الشاشة', 'Full screen')}
        </button>
      </div>
      <div className={full ? 'fixed inset-0 z-50 bg-brand-900' : 'relative h-[72vh] min-h-[460px] overflow-hidden rounded-3xl ring-1 ring-black/10'}>
        {!loaded && <div className="absolute inset-0 z-10"><GradLoader variant="block" text={t('نجهّز لك خريطة الاستاد…', 'Getting the stadium map ready…')} /></div>}
        <iframe ref={frame} src={src} onLoad={() => { setLoaded(true); sendWave(); }} title={t('خريطة الاستاد للحضور', 'Stadium map for attendees')}
          className="size-full border-0" allow="fullscreen" loading="lazy" />
        {full && (
          <button onClick={() => setFull(false)} className="absolute bottom-4 start-1/2 inline-flex -translate-x-1/2 items-center gap-1.5 rounded-full bg-brand-900 px-4 py-2 text-sm font-bold text-white shadow-lg ring-1 ring-white/20 rtl:translate-x-1/2">
            <Minimize2 className="size-4" />{t('رجوع', 'Back')}
          </button>
        )}
      </div>
    </div>
  );
}
