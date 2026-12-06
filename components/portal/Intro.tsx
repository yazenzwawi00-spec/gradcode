'use client';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Boxes, Footprints, Radio } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { Lang } from '@/lib/i18n';

/** First visit only: three quick cards (about 3 seconds), skippable. */
export default function Intro({ lang, onDone }: { lang: Lang; onDone: () => void }) {
  const reduce = useReducedMotion();
  const [i, setI] = useState(0);
  const slides = [
    { Icon: Footprints, ar: ['رحلتك خطوة بخطوة', 'من موعد الرداء حتى المنصة، نقول لك وش تسوي اليوم'], en: ['Your journey, step by step', 'From gown pickup to the stage, we tell you what to do today'] },
    { Icon: Boxes, ar: ['استادك ثلاثي الأبعاد', 'شوف مقعدك وطريقك والمسيرة قبل يوم الحفل'], en: ['Your stadium in 3D', 'See your seat, route and the march before the day'] },
    { Icon: Radio, ar: ['تحديثات مباشرة', 'تنبيهات المنظمين والزحام ودور كليتك، لحظة بلحظة'], en: ['Live updates', 'Organizer alerts, crowd levels and your college’s turn'] },
  ];
  useEffect(() => {
    if (i >= slides.length) { onDone(); return; }
    const tm = setTimeout(() => setI(i + 1), reduce ? 1600 : 1100);
    return () => clearTimeout(tm);
  }, [i]); // eslint-disable-line react-hooks/exhaustive-deps
  const s = slides[Math.min(i, slides.length - 1)];
  return (
    <motion.div className="fixed inset-0 z-50 grid place-items-center bg-brand-900 px-8 text-center text-white" exit={{ opacity: 0 }} role="dialog" aria-label={lang === 'ar' ? 'مقدمة' : 'Intro'}>
      <AnimatePresence mode="wait">
        <motion.div key={i} initial={{ opacity: 0, y: reduce ? 0 : 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: reduce ? 0 : -16 }} transition={{ duration: 0.3 }} className="max-w-xs">
          <div className="mx-auto mb-5 grid size-20 place-items-center rounded-3xl bg-gold-500 text-brand-900 shadow-2xl"><s.Icon className="size-10" strokeWidth={1.8} /></div>
          <p className="text-2xl font-bold">{s[lang][0]}</p>
          <p className="mt-2 text-white/75">{s[lang][1]}</p>
        </motion.div>
      </AnimatePresence>
      <div className="absolute bottom-10 flex w-full flex-col items-center gap-4">
        <div className="flex gap-2">{slides.map((_, k) => <span key={k} className={`h-1.5 rounded-full transition-all ${k === Math.min(i, 2) ? 'w-6 bg-gold-500' : 'w-1.5 bg-white/30'}`} />)}</div>
        <button onClick={onDone} className="rounded-full px-5 py-2 text-sm text-white/80 ring-1 ring-white/20">{lang === 'ar' ? 'تخطي' : 'Skip'}</button>
      </div>
    </motion.div>
  );
}
