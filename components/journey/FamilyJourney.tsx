'use client';
import { useEffect, useState } from 'react';
import Journey, { type JourneyProps } from './Journey';
import GuestInvite from './GuestInvite';
import { useLive } from '../live/useLive';
import type { Lang } from '@/lib/i18n';
import type { Grad } from '@/lib/personalize';

/**
 * The family link (?g=): first the invitation page (when, where, when your graduate walks, when to arrive),
 * then the graduate's full journey plus live "where is my graduate now" from the stage queue.
 * A guest-ticket link (?t=) goes straight to the journey, which shows the ticket.
 */
export default function FamilyJourney(p: JourneyProps) {
  const { live } = useLive();
  const [grad, setGrad] = useState<Grad | null>(null);
  const [full, setFull] = useState(false);
  const [lang, setLang] = useState<Lang>('ar');
  useEffect(() => {
    try { if (new URLSearchParams(location.search).get('t')) { setFull(true); return; } setLang(localStorage.getItem('gc-lang') === 'en' ? 'en' : 'ar'); } catch { /* blocked */ }
    if (p.initialGrad) fetch(`/api/journey/graduate/${encodeURIComponent(p.initialGrad)}`).then((r) => (r.ok ? r.json() : null)).then((g) => (g ? setGrad(g) : setFull(true))).catch(() => setFull(true));
    else setFull(true);
  }, [p.initialGrad]);
  const pickLang = (l: Lang) => { setLang(l); try { localStorage.setItem('gc-lang', l); } catch { /* blocked */ } document.documentElement.lang = l; document.documentElement.dir = l === 'ar' ? 'rtl' : 'ltr'; };
  if (!full && grad) return <GuestInvite grad={grad} lang={lang} setLang={pickLang} colleges={p.colleges} stadium={p.stadium} onJourney={() => { setFull(true); window.scrollTo(0, 0); }} />;
  if (!full) return <div className="min-h-dvh bg-sand-50" />;
  return <Journey {...p} live={live} family />;
}
