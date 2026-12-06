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
        <button onClick={() => setOpen(!open)} aria-expanded={open} className="rounded-full bg-sand-100 px-3 py-1.5 font-semibold">🗓️ {ui('previewDate', lang)}</button>
        {value ? <span className="truncate">{ui('previewing', lang)} <b>{fmt(now)}</b> · <button className="underline" onClick={() => onChange(null)}>{ui('reset', lang)}</button></span>
          : ms > 0 ? <span className="truncate">⏳ {num(d, lang)} {ui('days', lang)} {num(h, lang)} {ui('hours', lang)} {ui('countdown', lang)}</span> : null}
      </div>
      {open && (
        <div className="no-scrollbar mt-2 flex gap-1.5 overflow-x-auto pb-1">
          {jumps.map((j) => (
            <button key={j.at + j.label} onClick={() => { const t = new Date(Date.parse(j.at) + 60_000); onChange(t.toISOString()); setOpen(false); }}
              className="shrink-0 rounded-full bg-white px-3 py-1.5 ring-1 ring-black/10">{j.label}</button>
          ))}
        </div>
      )}
    </div>
  );
}
