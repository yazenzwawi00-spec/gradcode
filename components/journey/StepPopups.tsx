'use client';
/**
 * Small sheets that open OVER a step, so the graduate never leaves the step to read a detail:
 * a place on the map, the steps behind an outside link, or their own seat / march order.
 * Each has a clear X (and Esc), and closing returns to the same spot in the step.
 */
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useRef } from 'react';
import { ExternalLink, Map as MapIcon, MapPinOff, X } from 'lucide-react';
import { placeLink } from '@/lib/dayRoute';
import { num, type Lang } from '@/lib/i18n';
import { en } from '@/lib/en';
import { seatZoneName, type Grad } from '@/lib/personalize';

export type Popup =
  | { kind: 'place'; title: string; place?: string; name?: string }
  | { kind: 'link'; title: string; url: string; how?: string }
  | { kind: 'detail'; title: string; topic: string };

export function MiniSheet({ title, lang, onClose, children }: { title: string; lang: Lang; onClose: () => void; children: React.ReactNode }) {
  const back = useRef<Element | null>(null);
  useEffect(() => {
    back.current = document.activeElement;
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); onClose(); } };
    window.addEventListener('keydown', esc, true);
    return () => { window.removeEventListener('keydown', esc, true); (back.current as HTMLElement | null)?.focus?.(); };
  }, [onClose]);
  return (<>
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} className="fixed inset-0 z-[70] bg-black/40" aria-hidden />
    <motion.div role="dialog" aria-modal="true" aria-label={title} initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }} transition={{ type: 'tween', duration: 0.22 }}
      className="fixed inset-x-0 bottom-0 z-[71] mx-auto flex max-h-[85dvh] w-full max-w-lg flex-col rounded-t-3xl bg-sand-50 shadow-2xl sm:bottom-6 sm:rounded-3xl">
      <div className="flex items-center gap-3 px-4 pb-2 pt-3">
        <h3 className="min-w-0 flex-1 text-xl font-bold leading-snug">{title}</h3>
        <button autoFocus onClick={onClose} aria-label={lang === 'ar' ? 'إغلاق والرجوع للخطوة' : 'Close and go back to the step'} className="grid size-12 shrink-0 place-items-center rounded-full bg-card ring-1 ring-black/10"><X className="size-5" /></button>
      </div>
      <div className="overflow-y-auto px-4 pb-6">{children}</div>
    </motion.div>
  </>);
}

/** A labelled value, the Flighty way: quiet label above, the value loud. */
function Fact({ k, v, big }: { k: string; v: string; big?: boolean }) {
  return <div className="rounded-2xl bg-card p-3 ring-1 ring-black/5"><dt className="text-sm text-ink-600">{k}</dt><dd className={`${big ? 'text-3xl' : 'text-lg'} font-bold leading-tight`} dir="auto">{v}</dd></div>;
}

export function StepPopup({ p, grad, lang, onClose, onMap }: { p: Popup | null; grad: Grad; lang: Lang; onClose: () => void; onMap: (place?: string) => void }) {
  const L = (a: string, e: string) => (lang === 'ar' ? a : e);
  return (
    <AnimatePresence>
      {p && (
        <MiniSheet key={p.title} title={p.title} lang={lang} onClose={onClose}>
          {p.kind === 'place' && (p.place ? (<>
            {p.name && <p className="text-lg font-bold">{p.name}</p>}
            {placeLink(p.place) && (
              <a href={placeLink(p.place)!} target="_blank" rel="noopener noreferrer" className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-brand-700 text-base font-bold text-white">
                {L('الطريق في خرائط Google', 'Directions in Google Maps')}<ExternalLink className="size-4" aria-hidden />
              </a>
            )}
            <button onClick={() => onMap(p.place)} className="mt-2 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl text-base font-bold text-brand-700 ring-1 ring-brand-700/30">
              <MapIcon className="size-4" aria-hidden />{L('اعرضه على خريطة الجامعة', 'Show it on the campus map')}
            </button>
            <p className="mt-2 text-center text-sm text-ink-600">{L('المواقع تقريبية.', 'Locations are approximate.')}</p>
          </>) : (
            <div className="rounded-2xl bg-card p-5 text-center ring-1 ring-black/5">
              <MapPinOff className="mx-auto size-8 text-ink-400" aria-hidden />
              {p.name && <p className="mt-2 text-lg font-bold">{p.name}</p>}
              <p className="mt-1 text-base text-ink-600">{L('مكانه بالضبط على الخريطة يضاف لاحقًا، أول ما تعتمده لجنة الحفل.', 'Its exact spot will be added to the map once the committee confirms it.')}</p>
              <p className="mt-1 text-sm text-ink-600">{L('حتى ذلك الحين: اتبع اللوحات الإرشادية واسأل المنظمين.', 'Until then: follow the signs and ask the staff.')}</p>
            </div>
          ))}
          {p.kind === 'link' && (<>
            {p.how && <p className="text-base leading-relaxed">{p.how}</p>}
            <a href={p.url} target="_blank" rel="noopener noreferrer" className="mt-4 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-brand-700 text-base font-bold text-white">
              {L('افتح الصفحة', 'Open the page')}<ExternalLink className="size-4" aria-hidden />
            </a>
            <p className="mt-2 text-center text-sm text-ink-600">{L('تُفتح في نافذة جديدة، وتبقى هذه الخطوة مفتوحة هنا.', 'Opens in a new tab; this step stays open here.')}</p>
          </>)}
          {p.kind === 'detail' && <Detail topic={p.topic} grad={grad} lang={lang} />}
        </MiniSheet>
      )}
    </AnimatePresence>
  );
}

/** The personal facts behind a step's [word]: seat, march order, gathering point. */
function Detail({ topic, grad: g, lang }: { topic: string; grad: Grad; lang: Lang }) {
  const L = (a: string, e: string) => (lang === 'ar' ? a : e);
  const seat = (
    <div className="text-center">
      <p className="text-sm text-ink-600">{L('تجلس في', 'You sit in')}</p>
      <p className="mt-1 text-xl font-extrabold">{seatZoneName(g, lang)}</p>
      <p className="mt-2 text-sm leading-relaxed text-ink-600">{L('لا يوجد مقعد مرقّم للخريج. اجلس في أي مقعد متاح داخل قسم كليتك على أرض الملعب.', 'Graduates have no numbered seat. Sit in any free seat within your college’s section on the field.')}</p>
    </div>
  );
  const march = (
    <dl className="grid grid-cols-2 gap-2">
      <Fact k={L('مجموعتك', 'Your group')} v={en(g.march_group, lang)} />
      <Fact k={L('ترتيب كليتك', 'College order')} v={num(g.college_order_in_march, lang)} big />
    </dl>
  );
  if (topic === 'rehearsal') return (<>
    <p className="mb-3 text-base text-ink-600">{L('في البروفة يوزعونكم على نفس المقاعد ونفس ترتيب يوم الحفل.', 'At the rehearsal you get the same seat and order as on the day.')}</p>
    {seat}<div className="mt-2">{march}</div>
  </>);
  if (topic === 'seating') return (<>
    {seat}
    <p className="mt-3 text-base text-ink-600">{L(`تدخل من ${en(g.stadium_gate, lang)}، ويرشدك المنظمون إلى قسم كليتك.`, `Enter by ${en(g.stadium_gate, lang)}; staff walk you to your row.`)}</p>
  </>);
  if (topic === 'march') return (<>
    {march}
    <p className="mt-3 text-base text-ink-600">{L('اصطفوا عند النداء على كليتكم، ثم سيروا لفة كاملة حول الملعب، وعودوا إلى أماكنكم حتى تنتهي جميع المجموعات.', 'Line up when your college is called. Walk one full lap, then go back to your seats until every group finishes.')}</p>
  </>);
  if (topic === 'gather') return (<>
    <dl className="grid grid-cols-2 gap-2"><Fact k={L('المكان', 'Where')} v={en(g.gathering_point, lang)} /><Fact k={L('قبل', 'Before')} v={L('٥:٠٠ م', '5:00 PM')} big /></dl>
    <p className="mt-3 text-base text-ink-600">{L('ابقَ داخل المبنى حتى النداء على كليتك، ثم تتوجهون معًا إلى بوابة الاستاد ٣ (الشرقية).', 'Stay inside until your college is called, then walk together to Stadium gate 3 (East).')}</p>
  </>);
  return null;
}
