'use client';
import Aurora from '../ui/Aurora';
import { Camera, Palette } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { en, nameIn } from '@/lib/en';
import { num, type Lang } from '@/lib/i18n';
import type { Grad } from '@/lib/personalize';
import { EMBLEM_TEAL, EMBLEM_WHITE, HILL_PHOTO, TOWER_PHOTO, WORD_TEAL, WORD_WHITE } from '@/lib/brand';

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

/** Three card designs. Each graduate gets one by chance (fixed by their ID), and can switch with the palette button. */
const THEMES = [
  { bg: 'from-brand-700 via-brand-800 to-brand-900', name: { ar: 'البرج والبحيرة', en: 'Tower and lake' } },
  { bg: 'from-[#163f2d] via-[#0d2b1f] to-[#061710]', name: { ar: 'تلة KFUPM', en: 'KFUPM hill' } },
  { bg: 'from-[#11666d] via-[#0b4b51] to-[#062f33]', name: { ar: 'نقش الشعار', en: 'Logo pattern' } },
] as const;
const pickTheme = (id: string) => [...id].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 7) % THEMES.length;

/**
 * Every design has the same layout: the card's details on top, and one picture strip of the same size at the bottom.
 * 0: the water tower, 1: the KFUPM hill sign with the tower, 2: the tower from the university logo.
 */
const STRIP = 'pointer-events-none relative -mx-5 -mb-5 mt-3 block aspect-[21/5] w-[calc(100%+2.5rem)] max-w-none';
function CardStrip({ t }: { t: number }) {
  if (t === 2) return (
    <svg aria-hidden viewBox="0 0 878 263" preserveAspectRatio="xMidYMax slice" className={STRIP}>
      <defs>
        <radialGradient id="gc-halo" cx="50%" cy="100%" r="70%"><stop offset="0" stopColor="#e0c25e" stopOpacity=".35" /><stop offset="1" stopColor="#e0c25e" stopOpacity="0" /></radialGradient>
        <linearGradient id="gc-fade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff" stopOpacity="0" /><stop offset=".35" stopColor="#fff" stopOpacity="1" /></linearGradient>
        <mask id="gc-m"><rect width="878" height="263" fill="url(#gc-fade)" /></mask>
      </defs>
      <g mask="url(#gc-m)">
        <rect width="878" height="263" fill="url(#gc-halo)" />
        {[110, 160, 210, 260].map((r, i) => <circle key={r} cx="439" cy="263" r={r} fill="none" stroke="#e0c25e" strokeOpacity={0.4 - i * 0.08} strokeWidth="2" />)}
        <image href={EMBLEM_WHITE} x="384" y="105" width="110" height="113" opacity=".85" />
        <rect x="0" y="250" width="878" height="13" fill="#e0c25e" opacity=".25" />
      </g>
    </svg>
  );
  return <img src={t === 0 ? TOWER_PHOTO : HILL_PHOTO} alt="" aria-hidden className={`${STRIP} mix-blend-screen ${t === 0 ? "object-contain object-bottom opacity-95 [mask-image:linear-gradient(to_right,transparent,black_22%,black_78%,transparent)]" : "object-cover object-bottom opacity-85 [mask-image:linear-gradient(to_bottom,transparent,black_25%)]"}`} />;
}

/** Default photo until the graduate adds one: a graduate in cap and gown with a small KFUPM badge. */
export function GradAvatar({ badge = true }: { badge?: boolean }) {
  return (
    <span className="relative grid size-full place-items-center bg-gradient-to-b from-white/15 to-white/5">
      <svg viewBox="0 0 64 64" className="size-[78%]" aria-hidden>
        <path d="M10 64 C10 48 20 42 32 42 C44 42 54 48 54 64 Z" fill="#e0c25e" opacity=".9" />
        <path d="M26 42 L32 54 L38 42 Z" fill="#fff" opacity=".85" />
        <circle cx="32" cy="29" r="10" fill="#f4efe2" />
        <path d="M32 8 L52 16 L32 24 L12 16 Z" fill="#0b2a1c" stroke="#e0c25e" strokeWidth="1.2" strokeLinejoin="round" />
        <path d="M21 19.5 V24 C21 25.5 26 27 32 27 C38 27 43 25.5 43 24 V19.5 L32 24 Z" fill="#103d29" />
        <path d="M32 16 L47 19.5 V27" fill="none" stroke="#e0c25e" strokeWidth="1.2" strokeLinecap="round" />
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
      const S = 240, c = document.createElement('canvas'); c.width = c.height = S;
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
  useEffect(() => { try { const v = localStorage.getItem(`gc-card-${grad.graduate_id}`); if (v !== null) setTheme(+v % THEMES.length); } catch { /* blocked */ } }, [grad.graduate_id]);
  const nextTheme = () => { const v = (theme + 1) % THEMES.length; setTheme(v); try { localStorage.setItem(`gc-card-${grad.graduate_id}`, String(v)); } catch { /* blocked */ } };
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
      className={`relative overflow-hidden rounded-[28px] bg-gradient-to-br ${THEMES[theme].bg} p-5 text-white shadow-xl ring-1 ring-gold-500/40`}>
      <Aurora opacity={0.75} className="mix-blend-soft-light" />
      <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-gold-400 via-gold-500 to-gold-400" aria-hidden />

      <div className="relative flex items-center gap-3">
        <UniWordmark className="h-6 shrink-0 sm:h-7" />
        <div className="min-w-0 flex-1 border-s border-white/25 ps-3 leading-tight">
          <p className="text-[12px] font-bold leading-snug">{L('جامعة الملك فهد للبترول والمعادن', 'King Fahd University of Petroleum & Minerals')}</p>
          <p className="text-[11px] text-white/70">{L('بطاقة خريج · الدفعة ٥٧', 'Graduate card · Class 57')}</p>
        </div>
      </div>

      <div className="relative mt-4 flex items-center gap-4">
        <button onClick={() => file.current?.click()} aria-label={photo ? L('غيّر صورتك', 'Change your photo') : L('أضف صورتك', 'Add your photo')}
          className="group relative size-24 shrink-0 overflow-hidden rounded-2xl bg-white/10 ring-2 ring-gold-400 sm:size-28">
          {photo
            ? <img src={photo} alt="" className="size-full object-cover" />
            : <GradAvatar />}
          <span className="absolute inset-x-0 bottom-0 flex items-center justify-center gap-1 bg-black/45 py-1 text-[10px] font-bold">
            <Camera className="size-3" />{photo ? L('غيّر', 'Change') : L('أضف صورتك', 'Add photo')}
          </span>
        </button>
        <input ref={file} type="file" accept="image/*" className="hidden" onChange={(e) => pick(e.target.files?.[0])} />
        <div className="min-w-0 flex-1">
          <h2 className="text-2xl font-extrabold leading-tight sm:text-3xl">{name}</h2>
          <p className="mt-1.5 text-sm font-semibold text-gold-400">{major}</p>
          <p className="mt-0.5 text-xs leading-snug text-white/80">{degree} · {en(grad.college, lang)}</p>
        </div>
      </div>

      <dl className="relative mt-4 grid grid-cols-3 gap-2 rounded-2xl bg-white/10 p-3 text-center">
        <div><dt className="text-[10px] text-white/65">{L('الرقم الجامعي', 'Student ID')}</dt><dd className="mt-0.5 text-sm font-bold tabular-nums">{num(grad.student_id, lang)}</dd></div>
        <div><dt className="text-[10px] text-white/65">{L('المقعد', 'Seat')}</dt><dd className="mt-0.5 text-sm font-bold">{grad.seat_zone}</dd></div>
        <div><dt className="text-[10px] text-white/65">{L('يوم الحفل', 'Ceremony')}</dt><dd className="mt-0.5 text-sm font-bold">{new Intl.DateTimeFormat(ar ? 'ar-SA-u-ca-gregory-nu-arab' : 'en-GB', { day: 'numeric', month: 'short', timeZone: 'Asia/Riyadh' }).format(new Date(`${grad.ceremony_date}T12:00:00+03:00`))}</dd></div>
      </dl>

      <div className="relative mt-3.5">
        <div className="flex items-baseline justify-between text-xs">
          <span className="font-bold">{L(`جاهزيتك للحفل ${num(pct, lang)}٪`, `Ready for the ceremony: ${pct}%`)}</span>
          <span className="flex items-center gap-2 text-white/70">{L(`${num(done, lang)} من ${num(total, lang)} خطوات`, `${done} of ${total} steps`)}
            <button onClick={nextTheme} aria-label={L(`غيّر تصميم البطاقة (الحالي: ${THEMES[theme].name.ar})`, `Change card design (now: ${THEMES[theme].name.en})`)} title={L('غيّر التصميم', 'Change design')}
              className="grid size-8 place-items-center rounded-full bg-white/15 text-white hover:bg-white/25"><Palette className="size-4" /></button>
          </span>
        </div>
        <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-white/15" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={done} aria-label={L('تقدّمك', 'Your progress')}>
          <div className="h-full rounded-full bg-gold-400 transition-all duration-700" style={{ width: `${pct}%` }} />
        </div>
        {onCard && done === total && (
          <button onClick={onCard} className="mt-3 min-h-10 w-full rounded-xl bg-gold-500 text-sm font-extrabold text-brand-900">{L('شارك بطاقة تخرجك 🎉', 'Share your graduation card 🎉')}</button>
        )}
      </div>
      <CardStrip t={theme} />
    </section>
  );
}
