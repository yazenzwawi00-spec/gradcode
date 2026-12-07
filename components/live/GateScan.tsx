'use client';
import { useState } from 'react';
import { CheckCircle2, XCircle } from 'lucide-react';
import type { Lang } from '@/lib/i18n';
import { riyadhTime } from '@/lib/ceremony';

type Res = { ok: true; ticket: string; at: string } | { ok: false; ticket: string; reason: 'USED'; at: string | null } | { error: string };

/** Gate staff: type or scan a ticket number. The server lets each ticket in once, even if two gates scan it together. */
export default function GateScan({ lang }: { lang: Lang }) {
  const t = (ar: string, en: string) => (lang === 'ar' ? ar : en);
  const [no, setNo] = useState('');
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<Res | null>(null);
  const scan = async () => {
    setBusy(true); setRes(null);
    try {
      const r = await fetch('/api/tickets/scan', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ticket: no }) });
      const d = await r.json();
      setRes(r.ok ? d : { error: r.status === 400 ? t('هذي مو تذكرة من تذاكر الحفل. تأكد من الرقم.', 'Not a ticket of this ceremony. Check the number.') : t('ما قدرنا نتحقق. جرّب مرة ثانية.', 'Could not check. Try again.') });
    } catch { setRes({ error: t('ما فيه اتصال. جرّب مرة ثانية.', 'No connection. Try again.') }); }
    setBusy(false);
  };
  return (
    <section className="rounded-3xl bg-card p-4 shadow-sm ring-1 ring-black/5">
      <h3 className="font-bold">🎟️ {t('تحقق من تذكرة عند البوابة', 'Check a ticket at the gate')}</h3>
      <p className="mt-1 text-sm text-ink-600">{t('كل تذكرة تدخل مرة وحدة بس. المثال: 202012345-T1', 'Each ticket gets in once. Example: 202012345-T1')}</p>
      <form className="mt-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (no.trim()) scan(); }}>
        <label className="sr-only" htmlFor="gs-no">{t('رقم التذكرة', 'Ticket number')}</label>
        <input id="gs-no" value={no} onChange={(e) => setNo(e.target.value)} dir="ltr" inputMode="text" autoComplete="off"
          className="h-12 min-w-0 flex-1 rounded-2xl border border-black/10 bg-card px-4 font-mono outline-none focus:ring-2 focus:ring-brand-600" />
        <button disabled={busy || !no.trim()} className="h-12 rounded-2xl bg-brand-700 px-5 font-bold text-white disabled:opacity-50">{busy ? t('لحظة…', 'Wait…') : t('تحقق', 'Check')}</button>
      </form>
      {res && (
        <div role="status" className={`mt-3 flex items-start gap-2 rounded-2xl p-3 text-base font-bold ${'ok' in res && res.ok ? 'bg-emerald-50 text-emerald-900' : 'bg-red-50 text-red-900'}`}>
          {'ok' in res && res.ok ? <CheckCircle2 className="mt-0.5 size-5 shrink-0" aria-hidden /> : <XCircle className="mt-0.5 size-5 shrink-0" aria-hidden />}
          <span>{'error' in res ? res.error : res.ok ? t('تفضّل، التذكرة صالحة. سجلناها الحين.', 'Valid. Let them in. Recorded now.')
            : t(`مستخدمة من قبل${res.at ? ` الساعة ${riyadhTime(res.at, 'ar')}` : ''}. لا تدخّل.`, `Already used${res.at ? ` at ${riyadhTime(res.at, 'en')}` : ''}. Do not let in.`)}</span>
        </div>
      )}
    </section>
  );
}
