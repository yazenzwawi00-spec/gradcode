'use client';
/** University and graduation news, the university's social accounts, and the ceremony photo album (data/links.json). */
import { ExternalLink, Images , ChevronDown } from 'lucide-react';
import linksDoc from '@/data/links.json';
import { tx, type Lang, type Text } from '@/lib/i18n';

const DOC = linksDoc as { gallery_url: string; social: { id: string; icon: string; name: Text; url: string }[]; news: { at: string; title: Text; body: Text }[] };

export default function News({ lang, now, ceremony, onSoon, extra = [] }: { lang: Lang; now: Date; ceremony: string; onSoon: (msg: string) => void; extra?: { title: string; body: string; at: string }[] }) {
  const ar = lang === 'ar';
  const L = (a: string, e: string) => (ar ? a : e);
  const fmt = (iso: string) => new Intl.DateTimeFormat(ar ? 'ar-SA-u-ca-gregory-nu-arab' : 'en-GB', { day: 'numeric', month: 'long' }).format(new Date(`${iso}T12:00:00+03:00`));
  const after = now.getTime() > Date.parse(ceremony);
  const cls = 'flex min-h-12 items-center gap-2 rounded-2xl bg-card px-3 text-sm font-bold shadow-sm ring-1 ring-black/5 hover:ring-brand-600';
  return (
    <section id="news" aria-labelledby="news-h" className="mt-8 scroll-mt-28">
      <h2 id="news-h" className="text-lg font-extrabold">{L('الأخبار والروابط', 'News and links')}</h2>
      <ul className="mt-3 space-y-2">
        {extra.map((n) => (
          <li key={n.at} className="rounded-2xl bg-card p-3.5 shadow-sm ring-2 ring-gold-500/60">
            <p className="text-xs font-semibold text-brand-700">{fmt(n.at.slice(0, 10))} · {L('من اللجنة المنظمة', 'From the organizers')}</p>
            <p className="mt-0.5 font-bold leading-snug">{n.title}</p>
            <p className="mt-0.5 text-sm text-ink-600">{n.body}</p>
          </li>
        ))}
        {[...DOC.news].reverse().map((n) => (
          <li key={n.at + tx(n.title, 'en')} className="rounded-2xl bg-card shadow-sm ring-1 ring-black/5">
            {/* Headline only; tap to read the details. */}
            <details className="group">
              <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 p-3.5 [&::-webkit-details-marker]:hidden">
                <span className="min-w-0 flex-1"><span className="block text-xs font-semibold text-brand-700">{fmt(n.at)} · {L('خبر تجريبي', 'Sample news')}</span><span className="mt-0.5 block font-bold leading-snug">{tx(n.title, lang)}</span></span>
                <ChevronDown className="size-4 shrink-0 text-ink-400 transition-transform group-open:rotate-180" aria-hidden />
              </summary>
              <p className="-mt-1 px-3.5 pb-3.5 text-sm leading-relaxed text-ink-600">{tx(n.body, lang)}</p>
            </details>
          </li>
        ))}
      </ul>
      {DOC.gallery_url && after
        ? <a href={DOC.gallery_url} target="_blank" rel="noopener noreferrer" className="mt-3 flex min-h-14 items-center justify-center gap-2 rounded-2xl bg-brand-700 text-base font-extrabold text-white"><Images className="size-5" />{L('ألبوم صور الحفل', 'Ceremony photo album')}<ExternalLink className="size-4" /></a>
        : <button onClick={() => onSoon(L('يُتاح ألبوم الصور بعد الحفل، وسنرسل إليك رسالة فور جاهزيته.', 'The photo album opens after the ceremony; we will message you when it is ready.'))} className="mt-3 flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl bg-brand-50 text-base font-extrabold text-brand-700 ring-1 ring-brand-100"><Images className="size-5" />{L('ألبوم صور الحفل · ينفتح بعد الحفل', 'Ceremony photo album · opens after the day')}</button>}
      <p className="mt-4 text-sm font-bold">{L('تابع الجامعة', 'Follow the university')}</p>
      <div className="mt-2 grid grid-cols-2 gap-2">
        {DOC.social.map((s) => <a key={s.id} href={s.url} target="_blank" rel="noopener noreferrer" className={cls}><span aria-hidden className="text-lg">{s.icon}</span><span className="flex-1">{tx(s.name, lang)}</span><ExternalLink className="size-3.5 text-ink-400" /></a>)}
      </div>
    </section>
  );
}
