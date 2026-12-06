'use client';
import { Languages } from 'lucide-react';

/** One clear language switch for every screen: shows the language you will switch TO, in that language. */
export default function LangButton({ lang, setLang, onDark = false }: { lang: 'ar' | 'en'; setLang: (l: 'ar' | 'en') => void; onDark?: boolean }) {
  const next = lang === 'ar' ? 'en' : 'ar';
  return (
    <button onClick={() => setLang(next)} lang={next} aria-label={lang === 'ar' ? 'Switch to English' : 'التحويل إلى العربية'}
      className={`inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-xs font-bold shadow-sm ring-1 ${onDark ? 'bg-white/10 text-white ring-white/20' : 'bg-card text-ink-900 ring-black/5'}`}>
      <Languages className="size-4 shrink-0" /><span className="sm:hidden">{lang === 'ar' ? 'EN' : 'ع'}</span><span className="hidden sm:inline">{lang === 'ar' ? 'English' : 'العربية'}</span>
    </button>
  );
}
