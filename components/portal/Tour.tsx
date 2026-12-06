'use client';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Boxes, Map, Pause, Play, Radio, Search, Sparkles, Timer, Users, X, type LucideIcon } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { Lang } from '@/lib/i18n';

const SCENES: { Icon: LucideIcon; ar: [string, string]; en: [string, string]; mock: { ar: string[]; en: string[] } }[] = [
  { Icon: Users, ar: ['اختر صفتك', 'خريج أو زائر أو منظم، وكل واحد يشوف اللي يخصه بس'], en: ['Pick your role', 'Graduate, visitor or organizer: each sees only what they need'], mock: { ar: ['🎓 أنا خريج', '👨‍👩‍👧 أنا زائر', '🧭 أنا منظم'], en: ['🎓 Graduate', '👨‍👩‍👧 Visitor', '🧭 Organizer'] } },
  { Icon: Sparkles, ar: ['رقمك الجامعي وبس', 'نتحقق من القائمة ونقول لك "ألف مبروك" باسمك، بدون ما تكتبه'], en: ['Just your student ID', 'We check the list and congratulate you by name'], mock: { ar: ['202173578', 'ألف مبروك يا عمر! 🎉'], en: ['202173578', 'Congratulations, Omar! 🎉'] } },
  { Icon: Boxes, ar: ['رحلتك واستادك', '١١ محطة تفتح على محطة اليوم، واستاد ثلاثي الأبعاد فيه مقعدك وطريقك'], en: ['Your journey and stadium', '11 steps that open on today’s, plus a 3D stadium with your seat'], mock: { ar: ['١ ✓', '٢ ✓', '٣ ●', '٤', '٥'], en: ['1 ✓', '2 ✓', '3 ●', '4', '5'] } },
  { Icon: Timer, ar: ['يوم الحفل مباشرة', '"كليتك تمشي بعد ٨ دقايق" ثم "دورك الآن!"'], en: ['Live on the day', '“Your college walks in 8 min”, then “It’s your turn!”'], mock: { ar: ['⏱️ بعد ٨ دقايق', '🎉 دورك الآن!'], en: ['⏱️ in 8 min', '🎉 Your turn!'] } },
  { Icon: Search, ar: ['الأهالي', 'وين خريجي؟ وين أجلس؟ وين أوقف؟ والزحام لحظة بلحظة'], en: ['Families', 'Where is my graduate, where to sit, where to park, live crowds'], mock: { ar: ['اجلس في القسم C', '🟢 البوابة ٢ هادئة'], en: ['Sit in Section C', '🟢 Gate 2 quiet'] } },
  { Icon: Radio, ar: ['المنظمون', 'تنبيه، ومن على المنصة، والزحام، ويظهر عند الجميع فوراً'], en: ['Organizers', 'Alerts, who is on stage, crowd levels: everyone sees it at once'], mock: { ar: ['📢 تأخر ١٥ دقيقة', '🔴 البوابة ١ مزدحمة'], en: ['📢 15 min delay', '🔴 Gate 1 busy'] } },
  { Icon: Map, ar: ['وكل شي في مكانه', 'خريطة الجامعة والمواقف والخدمات، والوضع الليلي، ويشتغل بدون نت'], en: ['Everything in its place', 'Campus map, parking, services, night mode, works offline'], mock: { ar: ['🅿️ P59', '🕌', '☕', '🚌'], en: ['🅿️ P59', '🕌', '☕', '🚌'] } },
];

/** Explainer: plays a recorded walkthrough video if the site has one, otherwise an animated tour (about 30 s). */
export default function Tour({ lang, onClose }: { lang: Lang; onClose: () => void }) {
  const reduce = useReducedMotion();
  const [i, setI] = useState(0);
  const [play, setPlay] = useState(true);
  const [video, setVideo] = useState<boolean | null>(null);
  const ar = lang === 'ar';
  useEffect(() => { fetch('tour.mp4', { method: 'HEAD' }).then((r) => setVideo(r.ok && (r.headers.get('content-type') ?? '').startsWith('video'))).catch(() => setVideo(false)); }, []);
  useEffect(() => {
    if (!play || video) return;
    const tm = setTimeout(() => setI((x) => (x + 1) % SCENES.length), 4200);
    return () => clearTimeout(tm);
  }, [i, play, video]);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', esc); return () => window.removeEventListener('keydown', esc);
  }, [onClose]);
  const s = SCENES[i];
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4 backdrop-blur" role="dialog" aria-modal="true" aria-label={ar ? 'جولة توضيحية' : 'Walkthrough'}>
      <div className="relative w-full max-w-sm overflow-hidden rounded-[32px] bg-brand-900 text-white shadow-2xl">
        <button onClick={onClose} aria-label={ar ? 'إغلاق' : 'Close'} className="absolute end-3 top-3 z-10 grid size-9 place-items-center rounded-full bg-white/10"><X className="size-4" /></button>
        {video ? (
          <video src="tour.mp4" controls autoPlay muted playsInline className="aspect-[9/16] w-full bg-black" />
        ) : (
          <div className="aspect-[9/14] p-6 pt-12">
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
          <div className="flex items-center gap-3 px-6 pb-6">
            <button onClick={() => setPlay(!play)} aria-label={play ? (ar ? 'إيقاف مؤقت' : 'Pause') : (ar ? 'تشغيل' : 'Play')} className="grid size-10 place-items-center rounded-full bg-white/10">{play ? <Pause className="size-4" /> : <Play className="size-4" />}</button>
            <div className="flex flex-1 gap-1">{SCENES.map((_, k) => (
              <button key={k} onClick={() => setI(k)} aria-label={`${k + 1}`} className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/20">
                {k < i && <span className="block h-full w-full bg-gold-500" />}
                {k === i && <motion.span key={`${i}${play}`} className="block h-full bg-gold-500" initial={{ width: '0%' }} animate={{ width: play ? '100%' : '0%' }} transition={{ duration: play ? 4.2 : 0, ease: 'linear' }} />}
              </button>
            ))}</div>
          </div>
        )}
      </div>
    </div>
  );
}
