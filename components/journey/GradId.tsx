'use client';
import Count from '../motion/Count';
import { Camera } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import FastMatrix from '../ui/FastMatrix';
import { useEffect, useRef, useState } from 'react';
import { en, nameIn } from '@/lib/en';
import { num, type Lang } from '@/lib/i18n';
import type { Grad } from '@/lib/personalize';
import { COLLEGE_COLOR, EMBLEM_TEAL, EMBLEM_WHITE, HILL_PHOTO, PAINTED_ART, VISION_ART, WORD_TEAL, WORD_WHITE } from '@/lib/brand';

/** KFUPM emblem. `auto` = teal in light mode, white in dark mode; `white` for green backgrounds. */
export function UniMark({ className = 'h-9', tone = 'auto' }: { className?: string; tone?: 'auto' | 'white' }) {
  if (tone === 'white') return <img src={EMBLEM_WHITE} alt="KFUPM" className={`w-auto ${className}`} />;
  return (<>
    <img src={EMBLEM_TEAL} alt="KFUPM" className={`w-auto dark:hidden ${className}`} />
    <img src={EMBLEM_WHITE} alt="KFUPM" className={`hidden w-auto dark:block ${className}`} />
  </>);
}
/** KFUPM emblem + wordmark. */
export function UniWordmark({ className = 'h-7', tone = 'white' }: { className?: string; tone?: 'teal' | 'white' }) {
  return <img src={tone === 'white' ? WORD_WHITE : WORD_TEAL} alt="KFUPM" className={`w-auto ${className}`} />;
}

/** Four card designs from KFUPM artwork. They take turns by themselves every few seconds with a soft crossfade (YAZEN 8 Dec). */
export const THEMES = [
  { stops: ['#115f66', '#0b4b51', '#08363a'], bg: 'from-brand-700 via-brand-800 to-brand-900', name: { ar: 'احلم وأنجز', en: 'Dream Big & Accomplish' } },
  { stops: ['#0f5a60', '#0b4b51', '#06343a'], bg: 'from-[#0f5a60] via-[#0b4b51] to-[#06343a]', name: { ar: 'رؤية الجامعة', en: 'University vision' } },
  { stops: ['#10474d', '#0a3236', '#051b1e'], bg: 'from-[#10474d] via-[#0a3236] to-[#051b1e]', name: { ar: 'تلة KFUPM', en: 'KFUPM hill' } },
  { stops: ['#11666d', '#0b4b51', '#062f33'], bg: 'from-[#11666d] via-[#0b4b51] to-[#062f33]', name: { ar: 'نمط KFUPM يتعبّى مع جاهزيتك', en: 'KFUPM matrix, fills as you get ready' } },
] as const;
const pickTheme = (id: string) => [...id].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 7) % THEMES.length;

/**
 * Every design has the same layout: the card's details on top, and one picture strip of the same size at the bottom.
 * 0: painted Dream Big tile, 1: the Vision-page campus cut-out, 2: the KFUPM hill sign, 3: the FAST Matrix lit by readiness.
 */
const STRIP = 'pointer-events-none relative -mx-5 -mb-5 mt-3 block aspect-[21/7] w-[calc(100%+2.5rem)] max-w-none';
function CardStrip({ t, pct }: { t: number; pct: number }) {
  // KFUPM FAST Matrix (brand 8.x): its lit units follow your readiness, so the pattern fills as you finish steps.
  if (t === 0) return <img src={PAINTED_ART} alt="" aria-hidden className={`${STRIP} object-cover object-[50%_70%] [mask-image:linear-gradient(to_bottom,transparent,black_35%)]`} />;
  if (t === 1) return <img src={VISION_ART} alt="" aria-hidden className={`${STRIP} object-cover object-bottom`} />;
  if (t === 3) return (
    <span aria-hidden className={`${STRIP} overflow-hidden`}>
      <FastMatrix cols={34} rows={3} fill={pct / 100} on="#f0ba4f" off="rgb(255 255 255 / .16)" className="absolute inset-0 size-full" seed={7} />
    </span>
  );
  return <img src={HILL_PHOTO} alt="" aria-hidden className={`${STRIP} mix-blend-screen ${t === 0 ? "object-contain object-bottom opacity-95 [mask-image:linear-gradient(to_right,transparent,black_22%,black_78%,transparent)]" : "object-cover object-bottom opacity-85 [mask-image:linear-gradient(to_bottom,transparent,black_25%)]"}`} />;
}

/** Default photo until the graduate adds one: a graduate in cap and gown with a small KFUPM badge. */
export function GradAvatar({ badge = true, stole }: { badge?: boolean; stole?: string }) {
  return (
    <span className="relative grid size-full place-items-center bg-gradient-to-b from-white/15 to-white/5">
      <svg viewBox="0 0 64 64" className="size-[78%]" aria-hidden>
        <path d="M10 64 C10 48 20 42 32 42 C44 42 54 48 54 64 Z" fill="#f2c56c" opacity=".9" />
        <path d="M26 42 L32 54 L38 42 Z" fill="#fff" opacity=".85" />
        {/* The college stole in its official colour */}
        {stole && <><path d="M22 43.5 L27 42 L31 64 L25 64 Z" fill={stole} /><path d="M42 43.5 L37 42 L33 64 L39 64 Z" fill={stole} /></>}
        <circle cx="32" cy="29" r="10" fill="#f4efe2" />
        <path d="M32 8 L52 16 L32 24 L12 16 Z" fill="#0b2a1c" stroke="#f2c56c" strokeWidth="1.2" strokeLinejoin="round" />
        <path d="M21 19.5 V24 C21 25.5 26 27 32 27 C38 27 43 25.5 43 24 V19.5 L32 24 Z" fill="#103d29" />
        <path d="M32 16 L47 19.5 V27" fill="none" stroke="#f2c56c" strokeWidth="1.2" strokeLinecap="round" />
      </svg>
      {badge && <img src={EMBLEM_WHITE} alt="" className="absolute end-1.5 top-1.5 h-5 w-auto opacity-90" />}
    </span>
  );
}

const PHOTO_KEY = (id: string) => `gc-photo-${id}`;

/** Shrinks a picked photo to a small square so it fits in the browser's storage. */
function shrink(file: File): Promise<string> {
  return new Promise((ok, fail) => {
    const img = new Image();
    img.onload = () => {
      // 400 px square keeps the bigger ID photo sharp on 2x screens and still small enough for localStorage.
      const S = 400, c = document.createElement('canvas'); c.width = c.height = S;
      const m = Math.min(img.width, img.height);
      c.getContext('2d')!.drawImage(img, (img.width - m) / 2, (img.height - m) / 2, m, m, 0, 0, S, S);
      URL.revokeObjectURL(img.src); ok(c.toDataURL('image/jpeg', 0.82));
    };
    img.onerror = fail; img.src = URL.createObjectURL(file);
  });
}

/**
 * The graduate's "ID card": the first thing on their home page. Photo, big name, college, major,
 * degree, batch and ID, on a green and gold card, so it feels like "this is me, and I graduated".
 */
export default function GradId({ grad, lang, done, total, onCard }: { grad: Grad; lang: Lang; done: number; total: number; onCard?: () => void }) {
  const ar = lang === 'ar';
  const L = (a: string, e: string) => (ar ? a : e);
  const [photo, setPhoto] = useState<string | null>(null);
  const [theme, setTheme] = useState(() => pickTheme(grad.student_id));
  const reduce = useReducedMotion();
  // The designs take turns by themselves (paused for reduced motion).
  useEffect(() => { if (reduce) return; const id = setInterval(() => setTheme((v) => (v + 1) % THEMES.length), 7000); return () => clearInterval(id); }, [reduce]);
  const file = useRef<HTMLInputElement>(null);
  useEffect(() => { try { setPhoto(localStorage.getItem(PHOTO_KEY(grad.graduate_id))); } catch { /* blocked */ } }, [grad.graduate_id]);
  const pick = async (f?: File) => {
    if (!f) return;
    try { const d = await shrink(f); setPhoto(d); localStorage.setItem(PHOTO_KEY(grad.graduate_id), d); } catch { /* too big or blocked */ }
  };
  const name = ar ? grad.name : nameIn(grad.name, lang);
  const major = ar ? grad.major : grad.major_en ?? grad.major;
  const degree = ar ? grad.degree : grad.degree_en ?? grad.degree;
  const pct = Math.round((done / total) * 100);

  return (
    <section aria-label={L('بطاقة الخريج', 'Graduate card')}
      className="relative overflow-hidden rounded-[28px] bg-brand-900 p-5 text-white shadow-xl ring-1 ring-gold-500/40">
      {THEMES.map((th, k) => <div key={k} aria-hidden className={`absolute inset-0 bg-gradient-to-br ${th.bg} transition-opacity duration-1000 ${k === theme ? 'opacity-100' : 'opacity-0'}`} />)}
      <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-gold-400 via-gold-500 to-gold-400" aria-hidden />

      <div className="relative flex items-center gap-3">
        <span className="shrink-0 ltr:order-last"><UniWordmark className="h-6 sm:h-7" /></span>
        <div className="min-w-0 flex-1 border-s border-white/25 ps-3 leading-tight ltr:border-s-0 ltr:border-e ltr:ps-0 ltr:pe-3">
          <p className="text-xs font-bold leading-snug">{L('جامعة الملك فهد للبترول والمعادن', 'King Fahd University of Petroleum & Minerals')}</p>
          <p className="text-xs text-white/70">{L('بطاقة خريج · الدفعة ٥٧', 'Graduate card · Class 57')}</p>
        </div>
      </div>

      <div className="relative mt-4 flex items-center gap-4">
        <button onClick={() => file.current?.click()} aria-label={photo ? L('غيّر صورتك', 'Change your photo') : L('أضف صورتك', 'Add your photo')}
          className="group relative h-36 w-28 shrink-0 overflow-hidden rounded-2xl bg-white/10 ring-2 ring-gold-400 sm:h-44 sm:w-36">
          {photo
            ? <img src={photo} alt="" className="size-full object-cover" />
            : <GradAvatar stole={COLLEGE_COLOR[grad.college_code]} />}
          <span className="absolute inset-x-0 bottom-0 flex items-center justify-center gap-1 bg-black/45 py-1 text-xs font-bold">
            <Camera className="size-3" />{photo ? L('غيّر', 'Change') : L('أضف صورتك', 'Add photo')}
          </span>
        </button>
        <input ref={file} type="file" accept="image/*" className="hidden" onChange={(e) => pick(e.target.files?.[0])} />
        <div className="min-w-0 flex-1">
          <h2 className="text-2xl font-extrabold leading-tight sm:text-3xl"><span className="gc-shine-dark">{name}</span></h2>
          <p className="mt-1.5 text-sm font-semibold text-gold-400">{major}</p>
          <p className="mt-0.5 text-xs leading-snug text-white/80">{degree} · {en(grad.college, lang)}</p>
        </div>
      </div>

      <dl className="relative mt-4 grid grid-cols-3 gap-2 rounded-2xl bg-white/10 p-3 text-center">
        <div><dt className="text-xs text-white/65">{L('الرقم الجامعي', 'Student ID')}</dt><dd className="mt-0.5 text-sm font-bold tabular-nums">{num(grad.student_id, lang)}</dd></div>
        <div><dt className="text-xs text-white/65">{L('بوابة الدخول', 'Your gate')}</dt><dd className="mt-0.5 text-sm font-bold">{en(grad.stadium_gate, lang).replace(/\s*\(.*\)/, '')}</dd></div>
        <div><dt className="text-xs text-white/65">{L('يوم الحفل', 'Ceremony')}</dt><dd className="mt-0.5 text-sm font-bold">{new Intl.DateTimeFormat(ar ? 'ar-SA-u-ca-gregory-nu-arab' : 'en-GB', { day: 'numeric', month: 'short', timeZone: 'Asia/Riyadh' }).format(new Date(`${grad.ceremony_date}T12:00:00+03:00`))}</dd></div>
      </dl>

      <div className="relative mt-3.5">
        <div className="flex items-baseline justify-between text-xs">
          <span className="font-bold">{ar ? <>جاهزيتك للحفل <Count value={pct} lang={lang} />٪</> : <>Ready for the ceremony: <Count value={pct} lang={lang} />%</>}</span>
          <span className="text-white/70">{ar ? <><Count value={done} lang={lang} /> من {num(total, lang)} خطوات</> : <><Count value={done} lang={lang} /> of {total} steps</>}</span>
        </div>
        <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-white/15" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={done} aria-label={L('تقدّمك', 'Your progress')}>
          <div className="h-full rounded-full bg-gold-400 transition-all duration-700" style={{ width: `${pct}%` }} />
        </div>
        {onCard && done === total && (
          <button onClick={onCard} className="mt-3 min-h-10 w-full rounded-xl bg-gold-500 text-sm font-extrabold text-brand-900">{L('شارك بطاقة تخرجك 🎉', 'Share your graduation card 🎉')}</button>
        )}
      </div>
      <div className="relative">
        <AnimatePresence initial={false}>
          <motion.div key={theme} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, position: 'absolute', inset: 0 } as never} transition={{ duration: 1 }}><CardStrip t={theme} pct={pct} /></motion.div>
        </AnimatePresence>
      </div>
    </section>
  );
}
