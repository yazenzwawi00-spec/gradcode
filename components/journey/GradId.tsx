'use client';
import { Camera } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { en, nameIn } from '@/lib/en';
import { num, type Lang } from '@/lib/i18n';
import type { Grad } from '@/lib/personalize';

/** University mark. A drawn placeholder: swap it for the official KFUPM logo before launch. */
export function UniMark({ className = 'size-10' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} role="img" aria-label="KFUPM">
      <circle cx="32" cy="32" r="30" fill="#00843d" stroke="#d4af37" strokeWidth="3" />
      <circle cx="32" cy="32" r="23" fill="none" stroke="#ffffff55" strokeWidth="1" />
      <path d="M32 15 L44 21 V33 C44 41 38 46 32 49 C26 46 20 41 20 33 V21 Z" fill="#fff" />
      <path d="M26 34 L32 22 L38 34 M28 30 H36" fill="none" stroke="#00843d" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M24 40 H40" stroke="#d4af37" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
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
  const file = useRef<HTMLInputElement>(null);
  useEffect(() => { try { setPhoto(localStorage.getItem(PHOTO_KEY(grad.graduate_id))); } catch { /* blocked */ } }, [grad.graduate_id]);
  const pick = async (f?: File) => {
    if (!f) return;
    try { const d = await shrink(f); setPhoto(d); localStorage.setItem(PHOTO_KEY(grad.graduate_id), d); } catch { /* too big or blocked */ }
  };
  const name = ar ? grad.name : nameIn(grad.name, lang);
  const initials = name.split(/\s+/).slice(0, 2).map((w) => w.replace(/^ال/, '')[0]).join(ar ? ' ' : '');
  const major = ar ? grad.major : grad.major_en ?? grad.major;
  const degree = ar ? grad.degree : grad.degree_en ?? grad.degree;
  const pct = Math.round((done / total) * 100);

  return (
    <section aria-label={L('بطاقة الخريج', 'Graduate card')}
      className="relative overflow-hidden rounded-[28px] bg-gradient-to-br from-brand-700 via-brand-800 to-brand-900 p-5 text-white shadow-xl ring-1 ring-gold-500/40">
      {/* soft pattern + gold band */}
      <svg className="pointer-events-none absolute -end-10 -top-10 size-48 opacity-[0.08]" viewBox="0 0 100 100" aria-hidden>
        {[10, 22, 34, 46].map((r) => <circle key={r} cx="50" cy="50" r={r} fill="none" stroke="#fff" strokeWidth="1.5" />)}
      </svg>
      <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-gold-400 via-gold-500 to-gold-400" aria-hidden />

      <div className="relative flex items-center gap-2.5">
        <UniMark className="size-9 shrink-0" />
        <div className="min-w-0 flex-1 leading-tight">
          <p className="truncate text-[13px] font-bold">{L('جامعة الملك فهد للبترول والمعادن', 'King Fahd University of Petroleum & Minerals')}</p>
          <p className="text-[11px] text-white/70">{L('بطاقة خريج · الدفعة ٥٧', 'Graduate card · Class 57')}</p>
        </div>
        <span className="shrink-0 rounded-full bg-gold-500 px-2.5 py-1 text-[11px] font-extrabold text-brand-900">🎓 {L('خريج', 'Graduate')}</span>
      </div>

      <div className="relative mt-5 flex items-center gap-4">
        <button onClick={() => file.current?.click()} aria-label={photo ? L('غيّر صورتك', 'Change your photo') : L('أضف صورتك', 'Add your photo')}
          className="group relative size-24 shrink-0 overflow-hidden rounded-2xl bg-white/10 ring-2 ring-gold-400 sm:size-28">
          {photo
            ? <img src={photo} alt="" className="size-full object-cover" />
            : <span className="grid size-full place-items-center text-3xl font-extrabold text-gold-400">{initials}</span>}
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

      <dl className="relative mt-5 grid grid-cols-3 gap-2 rounded-2xl bg-white/10 p-3 text-center">
        <div><dt className="text-[10px] text-white/65">{L('الرقم الجامعي', 'Student ID')}</dt><dd className="mt-0.5 text-sm font-bold tabular-nums">{num(grad.student_id, lang)}</dd></div>
        <div><dt className="text-[10px] text-white/65">{L('المقعد', 'Seat')}</dt><dd className="mt-0.5 text-sm font-bold">{grad.seat_zone}</dd></div>
        <div><dt className="text-[10px] text-white/65">{L('يوم الحفل', 'Ceremony')}</dt><dd className="mt-0.5 text-sm font-bold">{new Intl.DateTimeFormat(ar ? 'ar-SA-u-ca-gregory-nu-arab' : 'en-GB', { day: 'numeric', month: 'short', timeZone: 'Asia/Riyadh' }).format(new Date(`${grad.ceremony_date}T12:00:00+03:00`))}</dd></div>
      </dl>

      <div className="relative mt-4">
        <div className="flex items-baseline justify-between text-xs">
          <span className="font-bold">{L(`جاهزيتك للحفل ${num(pct, lang)}٪`, `Ready for the ceremony: ${pct}%`)}</span>
          <span className="text-white/70">{L(`${num(done, lang)} من ${num(total, lang)} خطوات`, `${done} of ${total} steps`)}</span>
        </div>
        <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-white/15" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={done} aria-label={L('تقدّمك', 'Your progress')}>
          <div className="h-full rounded-full bg-gold-400 transition-all duration-700" style={{ width: `${pct}%` }} />
        </div>
        {onCard && done === total && (
          <button onClick={onCard} className="mt-3 min-h-10 w-full rounded-xl bg-gold-500 text-sm font-extrabold text-brand-900">{L('شارك بطاقة تخرجك 🎉', 'Share your graduation card 🎉')}</button>
        )}
      </div>
    </section>
  );
}
