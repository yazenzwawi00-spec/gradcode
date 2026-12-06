'use client';
import { Lock } from 'lucide-react';
import type { ButtonHTMLAttributes, ReactNode } from 'react';
import type { Lang } from '@/lib/i18n';

/** A button that stays disabled (with "opens on …") until its date, so users only see what they can use now. */
export default function LockButton({ opensAt, now, lang, children, className = '', ...rest }:
  ButtonHTMLAttributes<HTMLButtonElement> & { opensAt?: string | null; now: Date; lang: Lang; children: ReactNode }) {
  const locked = !!opensAt && now < new Date(opensAt);
  const when = opensAt ? new Intl.DateTimeFormat(lang === 'ar' ? 'ar-SA-u-ca-gregory-nu-arab' : 'en-GB', { timeZone: 'Asia/Riyadh', day: 'numeric', month: 'short', ...(opensAt.includes('T00:00') ? {} : { hour: 'numeric', minute: '2-digit' }) }).format(new Date(opensAt)) : '';
  if (!locked) return <button {...rest} className={className}>{children}</button>;
  return (
    <button {...rest} onClick={undefined} disabled aria-disabled title={lang === 'ar' ? `يفتح ${when}` : `Opens ${when}`} className={`${className} cursor-not-allowed opacity-60`}>
      <span className="inline-flex items-center gap-1.5"><Lock className="size-3.5" />{children}</span>
      <span className="block text-[10px] font-normal opacity-80">{lang === 'ar' ? `يفتح ${when}` : `Opens ${when}`}</span>
    </button>
  );
}
