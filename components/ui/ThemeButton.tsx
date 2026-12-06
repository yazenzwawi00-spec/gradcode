'use client';
import { Moon, Sun } from 'lucide-react';
import { useTheme } from '@/lib/theme';

export default function ThemeButton({ lang, onDark = false }: { lang: 'ar' | 'en'; onDark?: boolean }) {
  const { dark, toggle } = useTheme();
  const label = dark ? (lang === 'ar' ? 'الوضع النهاري' : 'Light mode') : (lang === 'ar' ? 'الوضع الليلي' : 'Night mode');
  return (
    <button onClick={toggle} aria-label={label} title={label}
      className={`grid size-9 place-items-center rounded-full shadow-sm ring-1 ${onDark ? 'bg-white/10 text-white ring-white/20' : 'bg-card ring-black/5'}`}>
      {dark ? <Sun className="size-4" /> : <Moon className="size-4" />}
    </button>
  );
}
