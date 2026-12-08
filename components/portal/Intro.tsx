'use client';
import LangButton from '@/components/ui/LangButton';
import { motion, useReducedMotion } from 'motion/react';
import { useEffect, useRef } from 'react';
import { UniWordmark } from '../journey/GradId';
import GradSky from '../ui/GradSky';
import { sfx } from '@/lib/sound';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { type Lang, type Text } from '@/lib/i18n';

export interface FlowDoc { phases: { id: string; name: Text; color: string; steps: { icon: string; when: string; title: Text; sub: Text }[] }[] }

/**
 * First visit: one calm welcome screen, centred. Only what matters: who, what, when, and one button in.
 * (YAZEN 8 Dec: no tour slides, no dots, no extra lines.)
 */
export default function Intro({ lang, setLang, onDone, doc }: { lang: Lang; setLang: (l: Lang) => void; onDone: () => void; doc: FlowDoc }) {
  const reduce = useReducedMotion();
  const L = (a: string, e: string) => (lang === 'ar' ? a : e);
  void doc;
  const go = () => { sfx.tick(); onDone(); };
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Enter' && !(e.target instanceof HTMLButtonElement)) go(); };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  });
  // Swipe up also enters.
  const touchY = useRef<number | null>(null);
  const rise = (i: number) => (reduce ? {} : { initial: { opacity: 0, y: 14 }, animate: { opacity: 1, y: 0 }, transition: { delay: 0.1 + i * 0.12, duration: 0.5 } });

  return (
    <motion.div className="fixed inset-0 z-50 flex flex-col overflow-hidden bg-brand-900 text-white" exit={{ opacity: 0 }} role="dialog" aria-modal="true" aria-labelledby="flow-title"
      onTouchStart={(e) => { touchY.current = e.touches[0].clientY; }}
      onTouchEnd={(e) => { const y0 = touchY.current; touchY.current = null; if (y0 !== null && y0 - e.changedTouches[0].clientY > 70) go(); }}>
      <GradSky />
      <div className="relative mx-auto flex w-full max-w-md justify-end px-5 pt-4"><LangButton lang={lang} setLang={setLang} onDark /></div>
      <div className="relative mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center px-6 text-center">
        <motion.div initial={reduce ? false : { scale: 0.85, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 140, damping: 14 }}>
          <UniWordmark className="h-11" />
        </motion.div>
        <motion.h1 {...rise(1)} id="flow-title" className="mt-7 text-4xl font-extrabold leading-tight">{L('حفل تخرج الدفعة ٥٧', 'Class of 57 Graduation')}</motion.h1>
        <motion.p {...rise(2)} className="mt-3 text-lg font-bold text-gold-400">{L('الخميس ١٥ أبريل ٢٠٢٧ · ٨:٠٠ مساءً', 'Thursday 15 April 2027 · 8:00 PM')}</motion.p>
        <motion.p {...rise(3)} className="mt-2 text-base text-white/80">{L('استاد الجامعة · الظهران', 'University stadium · Dhahran')}</motion.p>
      </div>
      <div className="relative mx-auto w-full max-w-md px-5 pb-8 pt-3">
        <motion.button onClick={go} whileTap={{ scale: 0.97 }} autoFocus
          className="flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-gold-500 text-lg font-extrabold text-brand-900 shadow-xl">
          {L('ابدأ', 'Start')}{lang === 'ar' ? <ChevronLeft className="size-5" /> : <ChevronRight className="size-5" />}
        </motion.button>
      </div>
    </motion.div>
  );
}
