'use client';
/**
 * A number that counts up to its value the first time it scrolls into view (GSAP).
 * The final text is exactly the normal text (Arabic digits in Arabic), so nothing changes when it stops.
 * Reduced motion: the final number shows at once.
 */
import { useLayoutEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { num, type Lang } from '@/lib/i18n';

export default function Count({ value, lang, duration = 1.2 }: { value: number; lang: Lang; duration?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const shown = useRef(false);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const final = num(value, lang);
    // Write into React's own text node so later re-renders still update it.
    const set = (txt: string) => { if (el.firstChild) el.firstChild.nodeValue = txt; else el.textContent = txt; };
    if (shown.current || window.matchMedia('(prefers-reduced-motion: reduce)').matches) { set(final); return; }
    gsap.registerPlugin(ScrollTrigger);
    const o = { v: 0 };
    set(num(0, lang));
    const tw = gsap.to(o, {
      v: value, duration, ease: 'power2.out',
      scrollTrigger: { trigger: el, start: 'top 95%', once: true },
      onUpdate: () => { set(num(Math.round(o.v), lang)); },
      onComplete: () => { shown.current = true; set(final); },
    });
    return () => { tw.scrollTrigger?.kill(); tw.kill(); if (!shown.current) set(final); };
  }, [value, lang, duration]);
  return <span ref={ref} className="tabular-nums">{num(value, lang)}</span>;
}
