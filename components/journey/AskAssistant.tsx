'use client';
/**
 * "اسأل المساعد": a small chat at the top of the help sheet. It asks the server assistant (Claude, answering only
 * from the ceremony's own data); when that can't be reached (no key, offline, static preview) it answers from the FAQ.
 */
import { Send, Sparkles } from 'lucide-react';
import { useRef, useState } from 'react';
import faqDoc from '@/data/faq.json';
import { tx, type Lang, type Text } from '@/lib/i18n';
import { matchFaq } from '@/lib/assistant';
import type { JStation } from '@/lib/journey';

const FAQ = (faqDoc as { faq: { q: Text; a: Text }[] }).faq;
type Msg = { role: 'user' | 'assistant'; content: string; src?: 'ai' | 'faq' };

export default function AskAssistant({ lang, stations, who }: { lang: Lang; stations: JStation[]; who?: string }) {
  const ar = lang === 'ar';
  const L = (a: string, e: string) => (ar ? a : e);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  const local = (text: string) => {
    const list = [...FAQ.map((f) => ({ q: tx(f.q, lang), a: tx(f.a, lang) })), ...stations.map((s) => ({ q: tx(s.label ?? s.title, lang), a: tx(s.short ?? s.summary, lang) }))];
    return matchFaq(text, list)?.a ?? L('لم أجد إجابة دقيقة لسؤالك. جرّب صياغة أخرى، أو تواصل مع لجنة الحفل من «تكلّم مع أحد» أدناه.', 'I could not find an exact answer. Try rephrasing, or contact the committee below.');
  };
  const ask = async (text: string) => {
    const t = text.trim(); if (!t || busy) return;
    const history = msgs.slice(-6).map(({ role, content }) => ({ role, content }));
    setMsgs((m) => [...m, { role: 'user', content: t }]); setQ(''); setBusy(true);
    let reply: Msg;
    try {
      const r = await fetch('/api/assistant', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ q: t, lang, history, who }) });
      if (!r.ok) throw new Error(String(r.status));
      const j = await r.json() as { answer: string; source: 'ai' | 'faq' };
      reply = { role: 'assistant', content: j.answer, src: j.source };
    } catch { reply = { role: 'assistant', content: local(t), src: 'faq' }; }
    setMsgs((m) => [...m, reply]); setBusy(false);
    setTimeout(() => end.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 50);
  };
  const SUGGEST = ar ? ['كم تذكرة لأهلي؟', 'أين أوقف سيارتي؟', 'متى البروفة؟', 'ماذا ألبس يوم الحفل؟'] : ['How many family tickets?', 'Where do I park?', 'When is the rehearsal?', 'What do I wear?'];

  return (
    <section aria-labelledby="ask-h" className="mb-5 rounded-2xl bg-brand-50 p-3 ring-1 ring-brand-100">
      <h3 id="ask-h" className="flex items-center gap-2 font-extrabold text-brand-800"><Sparkles className="size-4" aria-hidden />{L('اسأل المساعد', 'Ask the assistant')}</h3>
      <p className="text-sm text-ink-600">{L('يجيبك من معلومات الحفل الرسمية فقط.', 'Answers only from the official ceremony information.')}</p>
      {msgs.length === 0 ? (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {SUGGEST.map((s) => <button key={s} onClick={() => ask(s)} className="min-h-10 rounded-full bg-card px-3 text-sm font-semibold ring-1 ring-black/10">{s}</button>)}
        </div>
      ) : (
        <div className="mt-2 max-h-72 space-y-2 overflow-y-auto" aria-live="polite">
          {msgs.map((m, k) => (
            <div key={k} className={`max-w-[88%] whitespace-pre-line rounded-2xl px-3 py-2 text-[15px] leading-relaxed ${m.role === 'user' ? 'ms-auto bg-brand-700 text-white' : 'bg-card ring-1 ring-black/5'}`}>
              {m.content}
              {m.src === 'faq' && <span className="mt-1 block text-xs text-ink-600">{L('من الأسئلة الشائعة', 'From the FAQ')}</span>}
            </div>
          ))}
          {busy && <div className="w-16 rounded-2xl bg-card px-3 py-2 text-center ring-1 ring-black/5" aria-label={L('يكتب…', 'Typing…')}>…</div>}
          <div ref={end} />
        </div>
      )}
      <form onSubmit={(e) => { e.preventDefault(); void ask(q); }} className="mt-2 flex gap-2">
        <input value={q} onChange={(e) => setQ(e.target.value.slice(0, 500))} placeholder={L('اكتب سؤالك…', 'Type your question…')} aria-label={L('سؤالك', 'Your question')}
          className="h-12 min-w-0 flex-1 rounded-xl bg-card px-3 text-base ring-1 ring-black/10 focus:outline-none focus:ring-2 focus:ring-brand-600" />
        <button type="submit" disabled={!q.trim() || busy} aria-label={L('أرسل', 'Send')} className="grid size-12 shrink-0 place-items-center rounded-xl bg-brand-700 text-white disabled:opacity-40"><Send className="size-5 rtl:-scale-x-100" aria-hidden /></button>
      </form>
    </section>
  );
}
