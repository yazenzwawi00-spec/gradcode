'use client';
/**
 * Designer motion layer (experimental "design-motion" version).
 * - Lenis smooth scroll, driven by the GSAP ticker so Lenis and ScrollTrigger move on the same frame.
 * - Calm scroll reveals: every top-level section below the fold fades and rises a little when it scrolls in.
 * - prefers-reduced-motion: nothing here runs; the page scrolls and shows exactly as before.
 */
import { useEffect } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';

const TARGETS = 'main > *, section, [data-reveal]';
// Overlays, sheets and dialogs keep their own entrance motion.
const SKIP = '[role="dialog"], [aria-modal="true"], .fixed, [data-no-reveal]';

export default function MotionProvider() {
  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (reduce.matches) return;
    gsap.registerPlugin(ScrollTrigger);

    const lenis = new Lenis({ lerp: 0.1, smoothWheel: true, allowNestedScroll: true, anchors: true, autoRaf: false });
    lenis.on('scroll', ScrollTrigger.update);
    const tick = (time: number) => lenis.raf(time * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);

    const seen = new WeakSet<Element>();
    const scan = () => {
      const all = Array.from(document.querySelectorAll<HTMLElement>(TARGETS));
      const set = new Set<Element>(all);
      const fresh = all.filter((el) => {
        if (seen.has(el) || el.closest(SKIP)) return false;
        // Only the outermost target moves, so nested blocks never animate twice.
        for (let p = el.parentElement; p; p = p.parentElement) if (set.has(p)) return false;
        return true;
      });
      const below: HTMLElement[] = [];
      for (const el of fresh) {
        seen.add(el);
        const r = el.getBoundingClientRect();
        // What is already on screen stays put (no flash, no delay for the first view).
        if (r.height > 0 && r.top > window.innerHeight * 0.92) below.push(el);
      }
      if (!below.length) return;
      gsap.set(below, { autoAlpha: 0, y: 28 });
      ScrollTrigger.batch(below, {
        start: 'top 90%', once: true,
        onEnter: (els) => gsap.to(els, { autoAlpha: 1, y: 0, duration: 0.8, ease: 'power3.out', stagger: 0.08, overwrite: true, clearProps: 'transform,opacity,visibility' }),
      });
      ScrollTrigger.refresh();
    };

    let t = 0;
    const later = () => { clearTimeout(t); t = window.setTimeout(scan, 120); };
    const mo = new MutationObserver(later);
    mo.observe(document.body, { childList: true, subtree: true });
    later();

    // If the person turns on reduced motion while the page is open, stop everything.
    const onPref = () => { if (reduce.matches) window.location.reload(); };
    reduce.addEventListener('change', onPref);

    return () => {
      clearTimeout(t); mo.disconnect(); reduce.removeEventListener('change', onPref);
      gsap.ticker.remove(tick); lenis.destroy(); ScrollTrigger.getAll().forEach((s) => s.kill());
    };
  }, []);
  return null;
}
