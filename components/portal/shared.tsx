'use client';
import { UniMark } from '../journey/GradId';
import LangButton from '@/components/ui/LangButton';
import { motion } from 'motion/react';
import type { ReactNode } from 'react';
import type { Lang, Text } from '@/lib/i18n';
import { tx } from '@/lib/i18n';
import ThemeButton from '../ui/ThemeButton';

export type T = (ar: string, en: string) => string;
export const mkT = (lang: Lang): T => (ar, en) => (lang === 'ar' ? ar : en);

export interface Team { id: string; name: Text; leader: string; color: string; icon: string; about: Text; tasks: { id: string; title: Text; when: string; where?: Text }[] }
export interface TeamsDoc { teams: Team[]; schedule: { at: string; title: Text; place: Text; teams: string[] }[]; notes: Text[] }
export interface VisitorType { id: string; icon: string; name: Text; blurb: Text; gates: string[]; sections: { icon: string; title: Text; body: Text }[]; tips: Text[] }
export interface VisitorsDoc { agenda: { at: string; title: Text }[]; types: VisitorType[] }
export interface Account { id: string; role: 'GRAD' | 'ORGANIZER'; student_id: string; phone: string; first_name: string; last_name: string; team_id: string | null }

/** Arabic-Indic digits → Latin, keep digits only. */
export const digits = (v: string) => v.replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))).replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d))).replace(/\D/g, '');

export function fmt(iso: string, lang: Lang, opts: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat(lang === 'ar' ? 'ar-SA-u-ca-gregory-nu-arab' : 'en-GB', { timeZone: 'Asia/Riyadh', ...opts }).format(new Date(iso));
}
export const time = (iso: string, lang: Lang) => fmt(iso, lang, { hour: 'numeric', minute: '2-digit' });
export const day = (iso: string, lang: Lang) => fmt(iso, lang, { weekday: 'long', day: 'numeric', month: 'long' });

export async function api<R = unknown>(path: string, body?: unknown): Promise<{ ok: boolean; status: number; data: R & { error?: { code: string; message: string } } }> {
  try {
    const r = await fetch(`/api/portal/${path}`, body === undefined ? { credentials: 'same-origin' } : {
      method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
    });
    return { ok: r.ok, status: r.status, data: await r.json().catch(() => ({})) };
  } catch {
    return { ok: false, status: 0, data: { error: { code: 'OFFLINE', message: 'offline' } } as R & { error: { code: string; message: string } } };
  }
}

/**
 * Every inner page has the same header: a fixed Back button with its word, a "where am I" trail
 * (e.g. Home › Visitors), the page title, and an optional line under it.
 */
export function Shell({ lang, setLang, onBack, title, subtitle, children, right, banner, trail }: {
  lang: Lang; setLang: (l: Lang) => void; onBack?: () => void; title: string; subtitle?: string; children: ReactNode; right?: ReactNode; banner?: ReactNode; trail?: string[];
}) {
  const ar = lang === 'ar';
  const path = trail ?? (onBack ? [ar ? 'الرئيسية' : 'Home'] : []);
  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-30 border-b border-black/5 bg-sand-50/85 backdrop-blur">
        {banner}
        <div className="mx-auto flex max-w-3xl flex-wrap items-center gap-3 px-4 py-3">
          {onBack ? <button onClick={onBack} className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-2xl bg-card px-3 text-sm font-bold shadow-sm ring-1 ring-black/5"><span aria-hidden>{ar ? '→' : '←'}</span>{ar ? 'رجوع' : 'Back'}</button>
            : <span className="ltr:order-last"><UniMark className="h-10" /></span>}
          <div className="min-w-0 flex-1">
            {path.length > 0 && <nav aria-label={ar ? 'أنت هنا' : 'You are here'} className="truncate text-xs text-ink-600">{path.join(' › ')} ›</nav>}
            <h1 className="truncate text-lg font-bold leading-tight">{title}</h1>
            {subtitle && <p className="truncate text-sm text-ink-600">{subtitle}</p>}
          </div>
          {right}
          <ThemeButton lang={lang} />
          <LangButton lang={lang} setLang={setLang} />
        </div>
      </header>
      <motion.main key={title} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, ease: [0.2, 0.8, 0.2, 1] }}
        className="mx-auto max-w-3xl px-4 pb-16 pt-5">{children}</motion.main>
    </div>
  );
}

export function Field({ label, hint, ...rest }: React.InputHTMLAttributes<HTMLInputElement> & { label: string; hint?: string }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-semibold">{label}</span>
      <input {...rest} className="h-12 w-full rounded-2xl border border-black/10 bg-card px-4 text-base outline-none transition focus:border-brand-600 focus:ring-4 focus:ring-brand-100" />
      {hint && <span className="mt-1 block text-xs text-ink-400">{hint}</span>}
    </label>
  );
}

export const Btn = ({ className = '', ...p }: React.ButtonHTMLAttributes<HTMLButtonElement>) => (
  <button {...p} className={`h-12 w-full rounded-2xl bg-brand-700 px-5 text-base font-semibold text-white shadow-sm transition hover:bg-brand-600 active:scale-[.99] disabled:opacity-50 ${className}`} />
);

export const Alert = ({ tone = 'info', children }: { tone?: 'info' | 'warn' | 'ok'; children: ReactNode }) => (
  <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} role="status"
    className={`rounded-2xl px-4 py-3 text-sm ${tone === 'warn' ? 'bg-amber-50 text-amber-900 ring-1 ring-amber-200' : tone === 'ok' ? 'bg-emerald-50 text-emerald-900 ring-1 ring-emerald-200' : 'bg-card text-ink-600 ring-1 ring-black/5'}`}>{children}</motion.div>
);

export const txt = tx;
