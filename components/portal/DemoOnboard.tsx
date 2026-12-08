'use client';
/**
 * "Try as a graduate" in four taps: you are (graduate / graduate-woman) → your college → your degree → start.
 * The ID card at the top fills in as you answer, and a 4-part bar turns green with each answer.
 * It then opens a FICTIONAL demo graduate that matches the answers (never a real record).
 */
import { useMemo, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { tx, type Lang } from '@/lib/i18n';
import { nameIn } from '@/lib/en';
import type { DemoPick } from '@/lib/demo';
import type { CollegesDoc } from '@/lib/stadium';
import { GradAvatar } from '../journey/GradId';

export default function DemoOnboard({ lang, pool, colleges, onPick, onClose }: { lang: Lang; pool: DemoPick[]; colleges: CollegesDoc; onPick: (id: string) => void; onClose: () => void }) {
  const ar = lang === 'ar';
  const L = (a: string, e: string) => (ar ? a : e);
  const reduce = useReducedMotion();
  const [female, setFemale] = useState<boolean | null>(null);
  const [college, setCollege] = useState<string | null>(null);
  const [post, setPost] = useState<boolean | null>(null);
  const step = female === null ? 0 : college === null ? 1 : post === null ? 2 : 3;
  const col = colleges.colleges.find((c) => c.code === college);
  const cols = useMemo(() => colleges.colleges.filter((c) => pool.some((g) => g.female === female && g.college === c.code)), [colleges, pool, female]);
  const levels = [false, true].filter((pp) => pool.some((g) => g.female === female && g.college === college && g.post === pp));
  const match = pool.find((g) => g.female === female && g.college === college && g.post === post);
  // In the real site housing comes from the university record; the demo lets you try both journeys.
  const pickYou = (f: boolean, res: boolean) => { try { localStorage.setItem('gc-housing', res ? '1' : '0'); } catch { /* blocked */ } setFemale(f); };
  const back = () => { if (step === 3) setPost(null); else if (step === 2) setCollege(null); else if (step === 1) setFemale(null); else onClose(); };
  const Back = ar ? ChevronRight : ChevronLeft;
  const tile = 'flex min-h-14 items-center justify-center gap-2 rounded-2xl bg-card px-3 py-3 text-center text-base font-bold shadow-sm ring-1 ring-black/10 transition hover:ring-brand-600 active:scale-[.98]';
  const off = reduce ? 0 : (ar ? -40 : 40);

  return (
    <motion.div role="dialog" aria-modal="true" aria-label={L('جرّب كخريج', 'Try as a graduate')} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      className="fixed inset-0 z-[90] overflow-y-auto bg-sand-50 text-ink-900">
      <div className="mx-auto max-w-md px-4 pb-10 pt-4">
        <div className="flex items-center justify-between">
          <button onClick={back} className="inline-flex min-h-11 items-center gap-1 rounded-xl px-2 text-sm font-bold text-ink-600"><Back className="size-4" aria-hidden />{L('رجوع', 'Back')}</button>
          <button onClick={onClose} aria-label={L('إغلاق', 'Close')} className="grid size-11 place-items-center rounded-full bg-card ring-1 ring-black/5"><X className="size-5" /></button>
        </div>
        <h1 className="mt-1 text-2xl font-extrabold">{L('رحلة الخريج · الدفعة ٥٧', 'Graduate journey · Class of 57')}</h1>
        <p className="text-sm text-ink-600">{L('أربع نقرات، وتصير رحلتك كلها جاهزة لك.', 'Four taps and your whole journey is ready.')}</p>

        {/* The card fills in as you answer */}
        <div className="mt-4 overflow-hidden rounded-3xl bg-brand-800 text-white shadow-md">
          <div className="h-1.5 transition-colors" style={{ background: col?.color ?? 'rgb(255 255 255 / .15)' }} />
          <div className="flex items-center gap-3 p-4">
            <span className="size-20 shrink-0 overflow-hidden rounded-2xl bg-white/10 ring-2 ring-gold-400"><GradAvatar badge={false} stole={col?.color} /></span>
            <div className="min-w-0 flex-1">
              <p className="text-xs text-white/70">{L('بطاقة خريج · الدفعة ٥٧', 'Graduate card · Class of 57')}</p>
              <p className={`mt-0.5 truncate text-xl font-extrabold ${match ? 'gc-shine-dark' : 'text-white/70'}`}>{match ? nameIn(match.name, lang) : L('اسمك هنا', 'Your name here')}</p>
              <p className={`truncate text-sm ${col ? 'text-white' : 'text-white/70'}`}>{col ? tx(col.name, lang) : L('كليتك', 'Your college')}</p>
              <p className={`text-sm ${post !== null ? 'text-gold-400' : 'text-white/70'}`}>{post === null ? L('درجتك', 'Your degree') : post ? L('دراسات عليا', 'Postgraduate') : L('بكالوريوس', "Bachelor's")}{female !== null && <span className="text-white/70"> · {female ? L('خريجة', 'Graduate (f)') : L('خريج', 'Graduate (m)')}</span>}</p>
            </div>
          </div>
        </div>

        {/* 4-part progress */}
        <ol className="mt-3 grid grid-cols-4 gap-1.5" aria-label={L('التقدّم', 'Progress')}>
          {[L('أنت', 'You'), L('كليتك', 'College'), L('درجتك', 'Degree'), L('ابدأ', 'Start')].map((t, k) => (
            <li key={t} aria-current={k === step ? 'step' : undefined} className="text-center">
              <span className={`block h-1.5 rounded-full transition-colors ${k < step ? 'bg-emerald-600' : k === step ? 'bg-brand-700' : 'bg-ink-400/25'}`} />
              <span className={`mt-1 block text-xs font-bold ${k <= step ? 'text-ink-900' : 'text-ink-400'}`}>{t}</span>
            </li>
          ))}
        </ol>

        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={step} initial={{ opacity: 0, x: off }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -off }} transition={{ duration: 0.2 }} className="mt-5">
            {step === 0 && (<>
              <h2 className="text-xl font-extrabold">{L('أنت…', 'You are…')}</h2>
              <div className="mt-3 grid grid-cols-2 gap-2.5">
                <button className={`${tile} min-h-24 flex-col`} onClick={() => pickYou(false, false)}><span className="text-3xl" aria-hidden>🎓</span>{L('خريج', 'A graduate (m)')}<span className="text-sm font-semibold text-ink-600">{L('يسكن خارج الجامعة', 'Lives off campus')}</span></button>
                <button className={`${tile} min-h-24 flex-col`} onClick={() => pickYou(false, true)}><span className="text-3xl" aria-hidden>🏠</span>{L('خريج', 'A graduate (m)')}<span className="text-sm font-semibold text-ink-600">{L('في السكن الجامعي', 'In university housing')}</span></button>
                <button className={`${tile} col-span-2 min-h-16`} onClick={() => pickYou(true, false)}><span className="text-2xl" aria-hidden>🎓</span>{L('خريجة', 'A graduate (f)')}</button>
              </div>
            </>)}
            {step === 1 && (<>
              <h2 className="text-xl font-extrabold">{L('كليتك', 'Your college')}</h2>
              <div className="mt-3 grid grid-cols-2 gap-2.5">
                {cols.map((c) => (
                  <button key={c.code} className={`${tile} justify-start text-start text-sm`} onClick={() => setCollege(c.code)}>
                    <span className="size-4 shrink-0 rounded-full" style={{ background: c.color }} aria-hidden />{tx(c.name, lang).replace(/^كلية |^College of /, '')}
                  </button>
                ))}
              </div>
            </>)}
            {step === 2 && (<>
              <h2 className="text-xl font-extrabold">{L('درجتك', 'Your degree')}</h2>
              <div className="mt-3 grid grid-cols-2 gap-2.5">
                {levels.map((pp) => <button key={String(pp)} className={tile} onClick={() => setPost(pp)}>{pp ? L('دراسات عليا', 'Postgraduate') : L('بكالوريوس', "Bachelor's")}</button>)}
              </div>
            </>)}
            {step === 3 && match && (<>
              <h2 className="text-xl font-extrabold">{L('جاهز!', 'Ready!')}</h2>
              <p className="mt-1 text-sm text-ink-600">{L(`بتجرب الموقع باسم «${match.name}». الاسم والبيانات وهمية للتجربة فقط.`, `You'll try the site as “${nameIn(match.name, lang)}”. The name and data are fictional, for the demo only.`)}</p>
              <button onClick={() => onPick(match.id)} className="mt-4 min-h-13 w-full rounded-2xl bg-brand-700 py-3 text-lg font-extrabold text-white shadow-sm">{L('ابدأ رحلتك', 'Start your journey')}</button>
            </>)}
          </motion.div>
        </AnimatePresence>
      </div>
    </motion.div>
  );
}
