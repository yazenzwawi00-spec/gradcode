'use client';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Boxes, Map, Pause, Play, Radio, Search, Sparkles, Timer, Users, X, type LucideIcon } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { Lang } from '@/lib/i18n';

const SCENES: { Icon: LucideIcon; ar: [string, string]; en: [string, string]; mock: { ar: string[]; en: string[] } }[] = [
  { Icon: Users, ar: ['اختر صفتك', 'خريج أو زائر أو منظم، ويرى كلٌّ ما يخصه فقط'], en: ['Pick your role', 'Graduate, visitor or organizer: each sees only what they need'], mock: { ar: ['🎓 أنا خريج', '👨‍👩‍👧 أنا زائر', '🧭 أنا منظم'], en: ['🎓 Graduate', '👨‍👩‍👧 Visitor', '🧭 Organizer'] } },
  { Icon: Sparkles, ar: ['رقمك الجامعي وبس', 'نتحقق من القائمة ونهنئك باسمك دون الحاجة إلى كتابته'], en: ['Just your student ID', 'We check the list and congratulate you by name'], mock: { ar: ['202173578', 'ألف مبروك يا عمر! 🎉'], en: ['202173578', 'Congratulations, Omar! 🎉'] } },
  { Icon: Boxes, ar: ['رحلتك واستادك', '١١ خطوة تبدأ بخطوة اليوم، واستاد ثلاثي الأبعاد يعرض قسم كليتك ومسارك'], en: ['Your journey and stadium', '11 steps that open on today’s, plus a 3D stadium with your seat'], mock: { ar: ['١ ✓', '٢ ✓', '٣ ●', '٤', '٥'], en: ['1 ✓', '2 ✓', '3 ●', '4', '5'] } },
  { Icon: Timer, ar: ['يوم الحفل لحظة بلحظة', '"تبدأ مسيرة كليتك بعد ٨ دقائق" ثم "حان دورك الآن"'], en: ['Live on the day', '“Your college walks in 8 min”, then “It’s your turn!”'], mock: { ar: ['⏱️ بعد ٨ دقائق', '🎉 دورك الآن!'], en: ['⏱️ in 8 min', '🎉 Your turn!'] } },
  { Icon: Search, ar: ['الأهالي', 'أين خريجي؟ أين أجلس؟ أين أوقف سيارتي؟ والازدحام لحظة بلحظة'], en: ['Families', 'Where is my graduate, where to sit, where to park, live crowds'], mock: { ar: ['اجلس في القسم C', '🟢 البوابة ٢ هادئة'], en: ['Sit in Section C', '🟢 Gate 2 quiet'] } },
  { Icon: Radio, ar: ['المنظمون', 'التنبيهات، ومن على المنصة، والازدحام، وتظهر للجميع فورًا'], en: ['Organizers', 'Alerts, who is on stage, crowd levels: everyone sees it at once'], mock: { ar: ['📢 تأخر ١٥ دقيقة', '🔴 البوابة ١ مزدحمة'], en: ['📢 15 min delay', '🔴 Gate 1 busy'] } },
  { Icon: Map, ar: ['وكل شيء في مكانه', 'خريطة الجامعة والمواقف والخدمات، والوضع الليلي، ويعمل دون إنترنت'], en: ['Everything in its place', 'Campus map, parking, services, night mode, works offline'], mock: { ar: ['🅿️ P59', '🕌', '☕', '🚌'], en: ['🅿️ P59', '🕌', '☕', '🚌'] } },
];

/** Explainer: plays a recorded walkthrough video if the site has one, otherwise an animated tour (about 30 s). */
export default function Tour({ lang, onClose }: { lang: Lang; onClose: () => void }) {
  const reduce = useReducedMotion();
  const [i, setI] = useState(0);
  const [play, setPlay] = useState(true);
  const [video, setVideo] = useState<boolean | null>(null);
  const ar = lang === 'ar';
  useEffect(() => { fetch('tour.mp4', { method: 'HEAD' }).then((r) => setVideo(r.ok && (r.headers.get('content-type') ?? '').startsWith('video'))).catch(() => setVideo(false)); }, []);
  // One clock for the scene: pause freezes it where it is, next/back/dots reset it. Stops on the last scene (no silent loop).
  const DUR = 4200;
  const [t, setT] = useState(0);
  const go = (k: number) => { setI(Math.max(0, Math.min(SCENES.length - 1, k))); setT(0); };
  useEffect(() => {
    if (!play || video) return;
    const id = setInterval(() => setT((x) => x + 100), 100);
    return () => clearInterval(id);
  }, [play, video]);
  useEffect(() => {
    if (t < DUR) return;
    if (i < SCENES.length - 1) go(i + 1); else { setPlay(false); setT(DUR); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [t]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === ' ' && !(e.target instanceof HTMLButtonElement)) { e.preventDefault(); setPlay((p) => !p); }
      else if (e.key === (ar ? 'ArrowLeft' : 'ArrowRight')) go(i + 1);
      else if (e.key === (ar ? 'ArrowRight' : 'ArrowLeft')) go(i - 1);
    };
    window.addEventListener('keydown', key); return () => window.removeEventListener('keydown', key);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onClose, i, ar]);
  // Touch: swipe sideways to move between scenes.
  const [x0, setX0] = useState<number | null>(null);
  const onTouchEnd = (e: React.TouchEvent) => {
    if (x0 === null) return; const dx = e.changedTouches[0].clientX - x0; setX0(null);
    if (Math.abs(dx) < 40) return; go(i + ((dx < 0) !== ar ? 1 : -1));
  };
  const s = SCENES[i];
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4 backdrop-blur" role="dialog" aria-modal="true" aria-label={ar ? 'جولة توضيحية' : 'Walkthrough'}>
      <div className="relative w-full max-w-sm overflow-hidden rounded-[32px] bg-brand-900 text-white shadow-2xl">
        <button onClick={onClose} autoFocus aria-label={ar ? 'إغلاق الجولة' : 'Close tour'} className="absolute end-3 top-3 z-10 grid size-11 place-items-center rounded-full bg-white/15"><X className="size-4" /></button>
        {video ? (
          <video src="tour.mp4" controls autoPlay muted playsInline className="aspect-[9/16] w-full bg-black" />
        ) : (
          <div className="aspect-[9/14] p-6 pt-12" onTouchStart={(e) => setX0(e.touches[0].clientX)} onTouchEnd={onTouchEnd}>
            <AnimatePresence mode="wait">
              <motion.div key={i} initial={{ opacity: 0, x: reduce ? 0 : ar ? -30 : 30 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: reduce ? 0 : ar ? 30 : -30 }} transition={{ duration: 0.35 }} className="flex h-full flex-col">
                <div className="mx-auto grid size-20 place-items-center rounded-3xl bg-gold-500 text-brand-900 shadow-xl"><s.Icon className="size-10" strokeWidth={1.8} /></div>
                <p className="mt-5 text-center text-2xl font-bold">{(ar ? s.ar : s.en)[0]}</p>
                <p className="mt-2 text-center text-white/75">{(ar ? s.ar : s.en)[1]}</p>
                <div className="mt-auto space-y-2 rounded-3xl bg-white/[.07] p-4 ring-1 ring-white/10">
                  {(ar ? s.mock.ar : s.mock.en).map((m, k) => (
                    <motion.div key={k} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: reduce ? 0 : 0.4 + k * 0.35 }}
                      className={`rounded-2xl px-4 py-3 text-center font-semibold ${k === (ar ? s.mock.ar : s.mock.en).length - 1 ? 'bg-gold-500 text-brand-900' : 'bg-white/10'}`}>{m}</motion.div>
                  ))}
                </div>
              </motion.div>
            </AnimatePresence>
          </div>
        )}
        {!video && (
          <div className="px-6 pb-6">
            <div className="flex gap-1" role="group" aria-label={ar ? 'مشاهد الجولة' : 'Tour scenes'}>{SCENES.map((_, k) => (
              <button key={k} onClick={() => go(k)} aria-label={ar ? `المشهد ${k + 1}` : `Scene ${k + 1}`} aria-current={k === i ? 'step' : undefined} className="flex h-6 flex-1 items-center">
                <span className="block h-1.5 w-full overflow-hidden rounded-full bg-white/20"><span className="block h-full bg-gold-500" style={{ width: k < i ? '100%' : k === i ? `${Math.min(100, (t / DUR) * 100)}%` : '0%' }} /></span>
              </button>
            ))}</div>
            <div className="mt-2 flex items-center justify-between gap-2">
              <button onClick={() => go(i - 1)} disabled={i === 0} className="min-h-11 rounded-xl px-3 text-sm font-bold text-white/85 disabled:opacity-40">{ar ? 'السابق' : 'Back'}</button>
              <button onClick={() => { if (!play && i === SCENES.length - 1 && t >= DUR) go(0); setPlay(!play); }} aria-label={play ? (ar ? 'إيقاف مؤقت' : 'Pause') : (ar ? 'تشغيل' : 'Play')} className="grid size-11 place-items-center rounded-full bg-white/15">{play ? <Pause className="size-4" /> : <Play className="size-4" />}</button>
              <span className="text-xs text-white/75" aria-live="polite">{ar ? `${i + 1} من ${SCENES.length}` : `${i + 1} of ${SCENES.length}`}</span>
              {i < SCENES.length - 1
                ? <button onClick={() => go(i + 1)} className="min-h-11 rounded-xl bg-white/15 px-3 text-sm font-bold">{ar ? 'التالي' : 'Next'}</button>
                : <button onClick={onClose} className="min-h-11 rounded-xl bg-gold-500 px-3 text-sm font-bold text-brand-900">{ar ? 'تم' : 'Done'}</button>}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
