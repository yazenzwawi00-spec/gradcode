'use client';
import { motion } from 'motion/react';
import { useState } from 'react';
import { ui, type Lang } from '@/lib/i18n';
import type { Grad } from '@/lib/personalize';

export default function Welcome({ lang, setLang, samples, onGrad, onGuest }: {
  lang: Lang; setLang: (l: Lang) => void; samples: { id: string; name: string; label: string }[];
  onGrad: (g: Grad) => void; onGuest: (female: boolean) => void;
}) {
  const [id, setId] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [browse, setBrowse] = useState(false);
  const look = async (v: string) => {
    if (!v.trim()) return;
    setBusy(true); setErr('');
    const r = await fetch(`/api/journey/graduate/${encodeURIComponent(v.trim())}`).catch(() => null);
    setBusy(false);
    if (r?.ok) onGrad(await r.json()); else setErr(ui('notFound', lang));
  };
  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-brand-900/60 backdrop-blur-sm sm:items-center" role="dialog" aria-modal="true" aria-labelledby="welcome-title">
      <motion.div initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: 0.35, ease: [0.2, 0.8, 0.2, 1] }}
        className="relative w-full max-w-md overflow-hidden rounded-t-[32px] bg-sand-50 p-6 pb-8 shadow-2xl sm:rounded-[32px]">
        <motion.div aria-hidden initial={{ scale: 0.6, rotate: -20, opacity: 0 }} animate={{ scale: 1, rotate: 0, opacity: 1 }} transition={{ delay: 0.15, type: 'spring', stiffness: 180 }}
          className="mb-4 grid size-16 place-items-center rounded-3xl bg-brand-700 text-4xl shadow-lg">🎓</motion.div>
        <button onClick={() => setLang(lang === 'ar' ? 'en' : 'ar')} className="absolute end-5 top-5 rounded-full bg-white px-3 py-1.5 text-xs font-semibold ring-1 ring-black/10">{lang === 'ar' ? 'English' : 'العربية'}</button>
        <h2 id="welcome-title" className="text-2xl font-bold">{ui('welcomeTitle', lang)}</h2>
        <p className="mt-1 text-ink-600">{ui('welcomeBody', lang)}</p>
        {!browse ? (
          <>
            <form className="mt-5 flex gap-2" onSubmit={(e) => { e.preventDefault(); look(id); }}>
              <label className="sr-only" htmlFor="gid">{ui('enterId', lang)}</label>
              <input id="gid" value={id} onChange={(e) => setId(e.target.value)} placeholder={ui('enterId', lang)} inputMode="text" autoComplete="off"
                className="h-12 min-w-0 flex-1 rounded-2xl bg-white px-4 text-[16px] ring-1 ring-black/10 focus:ring-2 focus:ring-brand-600 focus:outline-none" />
              <button disabled={busy} className="h-12 rounded-2xl bg-brand-700 px-5 font-semibold text-white disabled:opacity-60">{ui('start', lang)}</button>
            </form>
            {err && <p className="mt-2 text-sm text-red-700" role="alert">{err}</p>}
            <p className="mt-5 text-xs font-semibold text-ink-400">{ui('tryDemo', lang)} · {ui('sample', lang)}</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {samples.map((s) => (
                <button key={s.id} onClick={() => look(s.id)} className="rounded-full bg-white px-3 py-2 text-sm ring-1 ring-black/10 hover:ring-brand-600">
                  {s.name} <span className="text-ink-400">· {s.label}</span>
                </button>
              ))}
            </div>
            <button onClick={() => setBrowse(true)} className="mt-5 text-sm font-semibold text-brand-700 underline underline-offset-4">{ui('browse', lang)}</button>
          </>
        ) : (
          <div className="mt-5">
            <p className="mb-2 text-sm font-semibold text-ink-600">{ui('iAm', lang)}</p>
            <div className="grid grid-cols-2 gap-3">
              <button onClick={() => onGuest(false)} className="h-20 rounded-3xl bg-white text-lg font-semibold ring-1 ring-black/10 hover:ring-brand-600">👨‍🎓 {ui('male', lang)}</button>
              <button onClick={() => onGuest(true)} className="h-20 rounded-3xl bg-white text-lg font-semibold ring-1 ring-black/10 hover:ring-brand-600">👩‍🎓 {ui('female', lang)}</button>
            </div>
          </div>
        )}
      </motion.div>
    </div>
  );
}
