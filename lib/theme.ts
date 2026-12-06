'use client';
import { useEffect, useState } from 'react';

/** Night mode: follows the phone setting until the user picks; the ceremony is at 8 PM. */
export function useTheme() {
  const [dark, setDark] = useState(false);
  useEffect(() => {
    const saved = localStorage.getItem('gc-theme');
    setDark(saved ? saved === 'dark' : window.matchMedia?.('(prefers-color-scheme: dark)').matches);
  }, []);
  useEffect(() => { document.documentElement.classList.toggle('dark', dark); }, [dark]);
  const toggle = () => setDark((d) => { localStorage.setItem('gc-theme', d ? 'light' : 'dark'); return !d; });
  return { dark, toggle };
}
