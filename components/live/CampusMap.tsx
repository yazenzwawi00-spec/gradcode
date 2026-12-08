'use client';
import { ArrowLeft, ArrowRight, Maximize2, RefreshCw, WifiOff } from 'lucide-react';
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
/**
 * One frame for every embedded map: loading, a clear error with retry (offline or too slow), and a full screen
 * that keeps the same map (same frame, nothing reloads) under a fixed header with a back button.
 */
function MapFrame({ lang, title, hint, src, frame, onReady, loadingText, footer, compact }: {
  compact?: boolean; lang: Lang; title: string; hint: string; src: string; frame: React.RefObject<HTMLIFrameElement | null>; onReady: () => void; loadingText: string; footer?: React.ReactNode;
}) {
  const t = (ar: string, en: string) => (lang === 'ar' ? ar : en);
  const [full, setFull] = useState(false);
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading');
  const [tries, setTries] = useState(0);
  useEffect(() => {
    if (state !== 'loading') return;
    if (typeof navigator !== 'undefined' && !navigator.onLine) { setState('failed'); return; }
    const tm = setTimeout(() => setState((s) => (s === 'loading' ? 'failed' : s)), 20_000);
    return () => clearTimeout(tm);
  }, [state, tries]);
  useEffect(() => {
    if (!full) return;
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setFull(false);
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [full]);
  const Back = lang === 'ar' ? ArrowRight : ArrowLeft;
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-ink-600">{hint}</p>
        <button onClick={() => setFull(true)} className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full bg-card px-3 text-sm font-bold shadow-sm ring-1 ring-black/5">
          <Maximize2 className="size-4" aria-hidden />{t('ملء الشاشة', 'Full screen')}
        </button>
      </div>
      <div role={full ? 'dialog' : undefined} aria-modal={full || undefined} aria-label={full ? title : undefined}
        className={full ? 'fixed inset-0 z-50 flex flex-col bg-brand-900' : `relative ${compact ? 'h-[48vh] min-h-[300px]' : 'h-[68vh] min-h-[420px]'} overflow-hidden rounded-3xl ring-1 ring-black/10`}>
        {full && (
          <div className="flex h-14 shrink-0 items-center gap-2 px-3 text-white" style={{ paddingTop: 'env(safe-area-inset-top)' }}>
            <button onClick={() => setFull(false)} autoFocus className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-white/15 px-4 text-sm font-bold"><Back className="size-4" aria-hidden />{t('رجوع', 'Back')}</button>
            <p className="min-w-0 flex-1 truncate text-base font-bold">{title}</p>
          </div>
        )}
        <div className="relative min-h-0 flex-1 size-full">
          {state === 'loading' && <div className="absolute inset-0 z-10"><GradLoader variant="block" text={loadingText} /></div>}
          {state === 'failed' && (
            <div className="absolute inset-0 z-10 grid place-items-center bg-brand-900 p-6 text-center text-white" role="alert">
              <div>
                <WifiOff className="mx-auto size-8" aria-hidden />
                <p className="mt-2 text-lg font-bold">{t('ما قدرنا نحمّل الخريطة', 'The map did not load')}</p>
                <p className="mt-1 text-sm text-white/80">{t('تحقق من الاتصال ثم حاول مرة أخرى. الخريطة الرسمية متاحة في خطوة «اعرف موقف سيارتك».', 'Check your connection and try again. The official map image is in the “Know where to park” step.')}</p>
                <button onClick={() => { setState('loading'); setTries((n) => n + 1); }} className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-xl bg-white px-4 text-sm font-bold text-brand-900"><RefreshCw className="size-4" aria-hidden />{t('حاول مرة أخرى', 'Try again')}</button>
              </div>
            </div>
          )}
          <iframe key={tries} ref={frame} src={src} onLoad={() => { setState('ready'); onReady(); }} title={title} className="size-full border-0" allow="fullscreen" />
        </div>
      </div>
      {footer}
    </div>
  );
}

/** `place` opens the map on one exact place (building id like 'b68', a lot key, or part of a name). */
/** Map roles (?role=): off-campus student, on-campus resident, female student, families, VIP. Known roles skip the map's "who are you?" picker. */
export type MapRole = 'out' | 'res' | 'fem' | 'fam' | 'vip';
export default function CampusMap({ lang, group, place, compact, role }: { lang: Lang; group?: 'fam' | 'sgl' | 'vip' | 'fem' | 'fac'; place?: string; compact?: boolean; role?: MapRole }) {
  const t = (ar: string, en: string) => (lang === 'ar' ? ar : en);
  const frame = useRef<HTMLIFrameElement>(null);
  // The URL only sets the first language; later switches go by message so the map keeps its place.
  // A single place shows everything (?all=1) so the picker never covers it.
  const [src] = useState(() => `${MAP_SRC}?lang=${lang}${group ? `&g=${group}` : ''}${place ? `&place=${encodeURIComponent(place)}&all=1` : role ? `&role=${role}` : ''}`);
  const send = () => frame.current?.contentWindow?.postMessage({ type: 'gc-lang', lang }, '*');
  useEffect(send, [lang]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <MapFrame lang={lang} frame={frame} src={src} onReady={send} title={t('خريطة الجامعة ليوم الحفل', 'Ceremony day campus map')}
      hint={place ? t('المكان في وسط الخريطة. كبّر بإصبعين.', 'The place is in the middle of the map. Pinch to zoom.') : t('اختر نوع المسار وفئتك، واضغط على أي مكان لتفاصيله', 'Pick a route type and your group, then tap any place for details')}
      loadingText={t('جارٍ رسم خريطة الجامعة…', 'Drawing the campus map…')}
      footer={compact ? undefined : <GateNote lang={lang} />} compact={compact} />
  );
}

/** Campus gates and stadium gates are two different things. Said once, the same way, under every map. */
export function GateNote({ lang }: { lang: Lang }) {
  const t = (ar: string, en: string) => (lang === 'ar' ? ar : en);
  return (
    <div className="rounded-2xl bg-card p-3 text-sm leading-relaxed text-ink-600 ring-1 ring-black/5">
      <p><b className="text-ink-900">{t('بوابات الجامعة (١، ٢، ٣، ٥):', 'Campus gates (1, 2, 3, 5):')}</b> {t('تدخل منها بالسيارة إلى الجامعة وتصل إلى المواقف.', 'where your car enters the university; they lead to the parking lots.')}</p>
      <p><b className="text-ink-900">{t('بوابات الاستاد (١ إلى ٤):', 'Stadium gates (1 to 4):')}</b> {t('تدخل منها سيرًا إلى المدرج، وبوابتك مدونة على تذكرتك.', 'where you walk into the stands. Your gate is on your ticket.')}</p>
      <p className="mt-1 text-xs">{t('المصدر: خرائط لجنة الحفل ومخطط الجامعة · آخر تحديث ٧ ديسمبر ٢٠٢٦. المواقع تقريبية، والمرجع النهائي هو اللوحات الإرشادية ورجال الأمن.', 'Source: ceremony committee maps and the campus plan · updated 7 Dec 2026. Positions are approximate; field signs and security staff are the final reference.')}</p>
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
  // The address is fixed on first render; later wave changes go by message so the map keeps its place.
  const [src] = useState(() => {
    const q = new URLSearchParams();
    if (exit) { q.set('mode', 'exit'); if (college) q.set('college', college); } else if (who) q.set('who', who);
    if (wave) q.set('wave', String(wave));
    return `stadium-map/index.html${q.size ? `?${q}` : ''}`;
  });
  const sendWave = () => frame.current?.contentWindow?.postMessage({ type: 'exit-wave', n: wave ?? 0 }, '*');
  useEffect(sendWave, [wave]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <MapFrame lang={lang} frame={frame} src={src} onReady={sendWave} title={t('خريطة الاستاد للحضور', 'Stadium map for attendees')}
      hint={t('اختر فئتك لتعرف بوابتك ومكانك وطريق الخروج', 'Pick your group to see your gate, your place and the way out (this map is in Arabic only)')}
      loadingText={t('جارٍ تجهيز خريطة الاستاد…', 'Getting the stadium map ready…')}
      footer={<GateNote lang={lang} />} />
  );
}
