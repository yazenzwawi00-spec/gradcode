'use client';
import { Check, Copy, Share2, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { canNativeShare, copyText, whatsapp } from '@/lib/share';
import { num, type Lang } from '@/lib/i18n';

/** `noteKey`: let the sender add a short personal note (kept on this device under that key); it is added to the text and to the link (?note=). */
export interface ShareMsg { title: string; text: string; url?: string; noteKey?: string }

/**
 * One share sheet for the whole site. Every button here visibly does something, wherever the site runs:
 * WhatsApp opens as a normal link, Copy says whether it worked, and the message is selectable as a last resort.
 */
export default function ShareSheet({ msg, lang, onClose, onSent }: { msg: ShareMsg | null; lang: Lang; onClose: () => void; onSent?: () => void }) {
  const ar = lang === 'ar';
  const L = (a: string, e: string) => (ar ? a : e);
  const [copied, setCopied] = useState<'idle' | 'ok' | 'fail'>('idle');
  const [native, setNative] = useState(false);
  const [note, setNote] = useState('');
  useEffect(() => { setCopied('idle'); setNative(canNativeShare()); try { setNote(msg?.noteKey ? localStorage.getItem(msg.noteKey) ?? '' : ''); } catch { /* blocked */ } }, [msg]);
  const keep = (v: string) => { setNote(v); try { if (msg?.noteKey) localStorage.setItem(msg.noteKey, v); } catch { /* blocked */ } };
  const n = note.trim();
  const url = msg?.url && n ? (() => { const u = new URL(msg.url!); u.searchParams.set('note', n); return u.toString(); })() : msg?.url;
  const text = msg ? (n ? `💌 ${n}\n\n${msg.text}` : msg.text) : '';
  const full = msg ? (url ? `${text}\n${url}` : text) : '';
  const copy = async () => { const ok = await copyText(full); setCopied(ok ? 'ok' : 'fail'); if (ok) onSent?.(); };
  const share = async () => { try { await navigator.share({ title: msg!.title, text, url }); onSent?.(); onClose(); } catch { /* cancelled */ } };
  return (
    <AnimatePresence>
      {msg && (<>
        <motion.div key="bg" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} className="fixed inset-0 z-[80] bg-black/45" aria-hidden />
        <motion.div key="sheet" role="dialog" aria-modal="true" aria-label={msg.title} initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }} transition={{ type: 'tween', duration: 0.22 }}
          className="fixed inset-x-0 bottom-0 z-[90] mx-auto w-full max-w-lg rounded-t-3xl bg-sand-50 p-5 pb-7 shadow-2xl sm:bottom-6 sm:rounded-3xl">
          <div className="flex items-center gap-2">
            <p className="flex-1 text-lg font-extrabold">{msg.title}</p>
            <button autoFocus onClick={onClose} aria-label={L('إغلاق', 'Close')} className="grid size-10 place-items-center rounded-full bg-card ring-1 ring-black/5"><X className="size-5" /></button>
          </div>
          {msg.noteKey && (
            <label className="mt-2 block">
              <span className="text-sm font-bold">{L('💌 كلمة شكر لأهلك (اختياري)', '💌 A thank-you note for your family (optional)')}</span>
              <textarea value={note} onChange={(e) => keep(e.target.value.slice(0, 180))} rows={2} maxLength={180}
                placeholder={L('مثال: شكرًا يمه ويبه، هذا التخرج لكم قبل لي ❤️', 'e.g. Mom, Dad: this graduation is yours before it is mine ❤️')}
                className="mt-1 w-full resize-none rounded-2xl bg-card p-3 text-sm ring-1 ring-black/10 focus:outline-none focus:ring-2 focus:ring-brand-600" />
              <span className="text-xs text-ink-600">{L('تطلع لهم أول ما يفتحون الرابط.', 'They see it first when they open the link.')} {num(note.length, lang)}/{num(180, lang)}</span>
            </label>
          )}
          <p className="mt-1 text-sm text-ink-600">{L('هذي الرسالة اللي بتوصلهم:', 'This is the message they will get:')}</p>
          <div className="mt-2 max-h-40 select-all overflow-y-auto whitespace-pre-wrap rounded-2xl bg-card p-3.5 text-sm leading-relaxed ring-1 ring-black/5">{full}</div>
          <div className="mt-4 grid gap-2.5">
            <a href={whatsapp(full)} target="_blank" rel="noopener noreferrer" onClick={() => onSent?.()}
              className="flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-[#1a7f4b] text-base font-extrabold text-white shadow-sm">
              <svg viewBox="0 0 24 24" className="size-5" fill="currentColor" aria-hidden><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.2-.4.3-.4.8-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.8 11.9 11.9 0 0 0 4.6 4c1.7.7 2.3.8 3.2.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.1-1.2l-.4-.2Z" /></svg>
              {L('أرسلها بالواتساب', 'Send on WhatsApp')}
            </a>
            <button onClick={copy} className="flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-card text-base font-bold ring-1 ring-black/10">
              {copied === 'ok' ? <><Check className="size-5 text-emerald-700" />{L('انتسخت! الصقها وين ما تبغى', 'Copied! Paste it anywhere')}</> : <><Copy className="size-5" />{L('انسخ الرسالة', 'Copy the message')}</>}
            </button>
            {copied === 'fail' && <p role="alert" className="text-center text-sm font-semibold text-[#a3261b]">{L('جهازك منع النسخ هنا. اضغط مطوّل على الرسالة فوق واختر «نسخ».', 'Copying is blocked here. Press and hold the message above and choose Copy.')}</p>}
            {native && <button onClick={share} className="flex min-h-11 items-center justify-center gap-2 rounded-2xl text-sm font-bold text-brand-700"><Share2 className="size-4" />{L('تطبيقات ثانية', 'Other apps')}</button>}
          </div>
        </motion.div>
      </>)}
    </AnimatePresence>
  );
}
