'use client';
/** «صوري»: after the ceremony, the photo crew's pictures (shared by the organizers, e.g. a Google Drive folder) are matched to the
 *  graduate's own photo, and only the ones they appear in are shown here.
 *  PROTOTYPE: face matching is planned, not built. Nothing is uploaded; the demo shows sample frames. Matching needs explicit consent. */
import { useEffect, useState } from 'react';
import { Camera, ImageIcon, Lock, ShieldCheck, Sparkles } from 'lucide-react';
import linksDoc from '@/data/links.json';
import type { Lang } from '@/lib/i18n';
import { num } from '@/lib/i18n';
import type { Grad } from '@/lib/personalize';

const ENDS = Date.parse('2027-04-15T22:30:00+03:00'); // ceremony end (sample)
const CONSENT = 'gc-photo-consent';
const SAMPLES = [
  { ar: 'دخول المسيرة', en: 'Entering the march', at: '٨:٢٠ م', hue: 'from-brand-700 to-brand-900' },
  { ar: 'أمام المنصة', en: 'At the stage', at: '٨:٤٥ م', hue: 'from-gold-500 to-[#aa8c6d]' },
  { ar: 'مع زملاء الكلية', en: 'With your college', at: '٩:١٠ م', hue: 'from-[#009767] to-brand-700' },
  { ar: 'رمي القبعات', en: 'The cap toss', at: '١٠:١٥ م', hue: 'from-[#71b8d4] to-brand-700' },
];

export default function MyPhotos({ grad, lang, now }: { grad: Grad; lang: Lang; now: Date }) {
  const L = (a: string, e: string) => (lang === 'ar' ? a : e);
  const [hasPhoto, setHasPhoto] = useState(false);
  const [ok, setOk] = useState(false);
  const [demo, setDemo] = useState(false);
  useEffect(() => { try { setHasPhoto(!!localStorage.getItem(`gc-photo-${grad.graduate_id}`)); setOk(localStorage.getItem(CONSENT) === '1'); } catch { /* blocked */ } }, [grad.graduate_id]);
  const agree = (v: boolean) => { setOk(v); try { localStorage.setItem(CONSENT, v ? '1' : '0'); } catch { /* blocked */ } };
  const after = now.getTime() >= ENDS;
  const album = (linksDoc as { gallery_url: string }).gallery_url;

  return (
    <section aria-labelledby="ph-h">
      <h2 id="ph-h" className="text-lg font-extrabold">{L('صوري', 'My photos')}</h2>
      <p className="mt-0.5 text-sm text-ink-600">{L('صورك من الحفل، يختارها النظام لك من صور فريق التصوير.', 'Your ceremony photos, picked for you from the photo crew’s pictures.')}</p>

      {/* Status */}
      <div className="mt-3 flex items-center gap-3 rounded-2xl bg-card p-3.5 shadow-sm ring-1 ring-black/5">
        <span className="octa grid size-11 shrink-0 place-items-center bg-brand-50"><Camera className="size-5 text-brand-700" aria-hidden /></span>
        <span className="min-w-0 flex-1">
          <span className="block font-bold">{after ? L('يجري تجهيز صورك', 'Your photos are being prepared') : L('تظهر صورك هنا بعد الحفل', 'Your photos appear here after the ceremony')}</span>
          <span className="block text-sm text-ink-600">{L('خلال ٤٨ ساعة من نهاية الحفل', 'Within 48 hours of the ceremony ending')}</span>
        </span>
      </div>

      {/* Two things the graduate must do */}
      <ol className="mt-3 divide-y divide-black/5 overflow-hidden rounded-2xl bg-card shadow-sm ring-1 ring-black/5">
        <li className="flex min-h-14 items-center gap-3 px-3.5 py-2.5">
          <span className={`grid size-7 shrink-0 place-items-center rounded-full text-sm font-bold ${hasPhoto ? 'bg-brand-700 text-white' : 'bg-sand-100 text-ink-600'}`}>{hasPhoto ? '✓' : num(1, lang)}</span>
          <span className="min-w-0 flex-1"><span className="block font-semibold">{L('صورتك الشخصية', 'Your photo')}</span><span className="block text-sm text-ink-600">{hasPhoto ? L('أُضيفت من بطاقتك في الرئيسية', 'Added from your card on Home') : L('أضفها من بطاقتك في الرئيسية', 'Add it from your card on Home')}</span></span>
        </li>
        <li>
          <button role="switch" aria-checked={ok} onClick={() => agree(!ok)} className="flex min-h-14 w-full items-center gap-3 px-3.5 py-2.5 text-start">
            <span className={`grid size-7 shrink-0 place-items-center rounded-full text-sm font-bold ${ok ? 'bg-brand-700 text-white' : 'bg-sand-100 text-ink-600'}`}>{ok ? '✓' : num(2, lang)}</span>
            <span className="min-w-0 flex-1"><span className="block font-semibold">{L('الموافقة على مطابقة الوجه', 'Consent to face matching')}</span><span className="block text-sm text-ink-600">{L('تُستخدم صورتك للبحث عنك فقط، ثم تُحذف', 'Your photo is used only to find you, then deleted')}</span></span>
            <span aria-hidden className={`relative h-7 w-12 shrink-0 rounded-full transition ${ok ? 'bg-brand-700' : 'bg-ink-400/40'}`}><span className={`absolute top-1 size-5 rounded-full bg-white shadow transition-all ${ok ? 'start-6' : 'start-1'}`} /></span>
          </button>
        </li>
      </ol>

      <details className="group mt-3 rounded-2xl bg-card shadow-sm ring-1 ring-black/5">
        <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 px-3.5 font-semibold [&::-webkit-details-marker]:hidden"><ShieldCheck className="size-4 text-brand-700" aria-hidden />{L('كيف يعمل؟ وخصوصيتك', 'How it works, and your privacy')}</summary>
        <ul className="space-y-1.5 px-3.5 pb-3.5 text-sm leading-relaxed text-ink-600">
          <li>• {L('يرفع فريق التصوير صور الفقرات كلها إلى ألبوم الجامعة.', 'The photo crew uploads every photo to the university album.')}</li>
          <li>• {L('يقارن النظام صورتك بصور الألبوم، ويرسل لك الصور التي تظهر فيها فقط.', 'The system compares your photo with the album and sends you only the ones you are in.')}</li>
          <li>• {L('تتم المطابقة داخل أنظمة الجامعة، ولا تُشارك صورتك مع أي جهة.', 'Matching runs inside university systems; your photo is not shared.')}</li>
          <li>• {L('ميزة مخطط لها في النسخة الرسمية؛ هذه معاينة.', 'Planned for the official version; this is a preview.')}</li>
        </ul>
      </details>

      {/* Demo: what the result will look like */}
      <button onClick={() => setDemo(!demo)} aria-expanded={demo} disabled={!ok}
        className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-brand-700 text-sm font-extrabold text-white disabled:opacity-50">
        {ok ? <Sparkles className="size-4" aria-hidden /> : <Lock className="size-4" aria-hidden />}
        {ok ? (demo ? L('إخفاء المثال', 'Hide the example') : L('عرض مثال للنتيجة', 'Show an example result')) : L('وافق أولًا لعرض المثال', 'Consent first to see the example')}
      </button>
      {demo && ok && (
        <>
          <p className="mt-3 text-sm font-bold">{L(`وجدنا ${num(SAMPLES.length, lang)} صور تظهر فيها`, `We found ${SAMPLES.length} photos of you`)} <span className="font-normal text-ink-600">· {L('صور تجريبية', 'sample frames')}</span></p>
          <ul className="mt-2 grid grid-cols-2 gap-2">
            {SAMPLES.map((s) => (
              <li key={s.en} className={`relative grid aspect-[4/5] place-items-center overflow-hidden rounded-2xl bg-gradient-to-br ${s.hue} text-white`}>
                <ImageIcon className="size-8 opacity-60" aria-hidden />
                <span className="absolute inset-x-0 bottom-0 bg-black/45 px-2.5 py-1.5 text-xs"><b className="block text-sm">{L(s.ar, s.en)}</b>{L(s.at, s.at)}</span>
              </li>
            ))}
          </ul>
        </>
      )}
      {album && <a href={album} target="_blank" rel="noopener noreferrer" className="mt-3 grid min-h-12 place-items-center rounded-xl bg-card text-sm font-bold text-brand-700 ring-1 ring-brand-700/30">{L('ألبوم الحفل كاملًا', 'The full ceremony album')}</a>}
    </section>
  );
}
