'use client';
import { useState } from 'react';
import { num, ui, type Lang } from '@/lib/i18n';

/** Preview the journey on any day (for judges, organizers and testing). Stored in ?date= so the view is shareable. */
export default function DatePreview({ lang, value, onChange, jumps, ceremony, now }: {
  lang: Lang; value: string | null; onChange: (v: string | null) => void; jumps: { label: string; at: string }[]; ceremony: string; now: Date;
}) {
  const [open, setOpen] = useState(false);
  const fmt = (d: Date) => new Intl.DateTimeFormat(lang === 'ar' ? 'ar-SA-u-ca-gregory-nu-arab' : 'en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Riyadh' }).format(d);
  const ms = Date.parse(ceremony) - now.getTime();
  const d = Math.floor(ms / 86_400_000), h = Math.floor((ms % 86_400_000) / 3_600_000);
  return (
    <div className="mx-auto max-w-3xl px-4 pb-2 text-xs">
      <div className="flex items-center gap-2 text-ink-600">
        <button onClick={() => setOpen(!open)} aria-expanded={open} className="min-h-9 rounded-full bg-gold-100 px-3 py-1.5 font-semibold text-ink-900">🎬 {ui('previewDate', lang)}</button>
        {value ? <span className="truncate">{ui('previewing', lang)} <b>{fmt(now)}</b> · <button className="underline" onClick={() => onChange(null)}>{ui('reset', lang)}</button></span>
          : ms > 0 ? <span className="truncate">⏳ {num(d, lang)} {ui('days', lang)} {num(h, lang)} {ui('hours', lang)} {ui('countdown', lang)}</span> : null}
      </div>
      {open && (<>
        {/* The three moments judges usually want to see, one tap each. */}
        <div className="mt-2 grid grid-cols-3 gap-1.5">
          {[
            { ar: '🎽 يوم الاستلام', en: '🎽 Gown pickup', at: '2027-04-05T10:00:00+03:00' },
            { ar: '🎭 ليلة البروفة', en: '🎭 Rehearsal night', at: '2027-04-14T20:45:00+03:00' },
            { ar: '🎓 أثناء الحفل', en: '🎓 During the ceremony', at: '2027-04-15T20:30:00+03:00' },
          ].map((x) => (
            <button key={x.at} onClick={() => { onChange(new Date(x.at).toISOString()); setOpen(false); }}
              className="min-h-10 rounded-xl bg-brand-700 px-2 py-2 font-semibold text-white">{lang === 'ar' ? x.ar : x.en}</button>
          ))}
        </div>
        <p className="mt-2 text-ink-600">{lang === 'ar' ? 'أو افتح أي مرحلة:' : 'Or open any step:'}</p>
        <div className="no-scrollbar mt-1 flex gap-1.5 overflow-x-auto pb-1">
          {jumps.map((j) => (
            <button key={j.at + j.label} onClick={() => { const t = new Date(Date.parse(j.at) + 60_000); onChange(t.toISOString()); setOpen(false); }}
              className="shrink-0 rounded-full bg-card px-3 py-1.5 ring-1 ring-black/10">{j.label}</button>
          ))}
        </div>
      </>)}
    </div>
  );
}
