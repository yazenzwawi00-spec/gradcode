'use client';
import ShareSheet, { type ShareMsg } from '../ui/ShareSheet';
/**
 * Small in-app forms for tasks that have no real university page yet (sample, saved on the phone only):
 * - record: your graduate record (we already found you on the list)
 * - size: gown size survey
 * - guests: your guests' names
 * - invite: send each guest their own link
 * Finishing a form ticks its task.
 */
import { useEffect, useState } from 'react';
import { Send } from 'lucide-react';
import { en, nameIn } from '@/lib/en';
import { num, type Lang } from '@/lib/i18n';
import type { Grad } from '@/lib/personalize';

const read = <T,>(k: string, d: T): T => { try { const v = localStorage.getItem(k); return v ? (JSON.parse(v) as T) : d; } catch { return d; } };
const write = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* blocked */ } };

export default function TaskForm({ kind, grad, lang, onDone }: { kind: 'record' | 'size' | 'guests' | 'invite'; grad: Grad; lang: Lang; onDone: () => void }) {
  const ar = lang === 'ar';
  const L = (a: string, e: string) => (ar ? a : e);
  const box = 'mt-4 rounded-xl bg-sand-50 p-4 ring-1 ring-black/5';
  const sample = <p className="mt-3 text-[11px] text-ink-600">{L('نموذج تجريبي يتحفظ في جوالك. في النسخة الرسمية يرتبط بنظام الجامعة.', 'Sample form saved on your phone. The official version links to the university system.')}</p>;
  const btn = 'mt-3 min-h-11 w-full rounded-xl bg-brand-700 text-sm font-extrabold text-white disabled:bg-ink-400/25 disabled:text-ink-600';

  if (kind === 'record') {
    const rows: [string, string][] = [
      [L('الاسم', 'Name'), nameIn(grad.name, lang)], [L('الرقم الجامعي', 'Student ID'), grad.student_id],
      [L('الكلية', 'College'), en(grad.college, lang)], [L('التخصص', 'Major'), ar ? grad.major : grad.major_en ?? grad.major],
    ];
    return (
      <div className={box}>
        <p className="text-sm font-extrabold text-emerald-800">✓ {L('اسمك موجود في قائمة خريجي الدفعة ٥٧', 'You are on the batch 57 graduates list')}</p>
        <ul className="mt-3 space-y-2 text-sm">{rows.map(([k, v]) => <li key={k} className="flex gap-2"><span className="text-ink-600">{k}</span><b className="ms-auto text-end">{v}</b></li>)}</ul>
        <p className="mt-3 text-xs text-ink-600">{L('لو فيه خطأ في بياناتك، كلّم عمادة القبول والتسجيل.', 'If anything is wrong, contact the Deanship of Registration.')}</p>
        <button onClick={onDone} className={btn}>{L('بياناتي صحيحة ✓', 'My details are correct ✓')}</button>
      </div>
    );
  }

  if (kind === 'size') return <SizeForm L={L} box={box} btn={btn} sample={sample} onDone={onDone} lang={lang} />;
  if (kind === 'guests') return <GuestsForm L={L} box={box} btn={btn} sample={sample} onDone={onDone} count={grad.guest_tickets || 2} lang={lang} />;
  return <InviteForm L={L} box={box} btn={btn} onDone={onDone} grad={grad} lang={lang} />;
}

type Common = { L: (a: string, e: string) => string; box: string; btn: string; onDone: () => void; lang: Lang };

function SizeForm({ L, box, btn, sample, onDone, lang }: Common & { sample: React.ReactNode }) {
  const [v, setV] = useState(() => read('gc-form-size', { height: '', size: '' }));
  const heights = ['150-160', '160-170', '170-180', '180-190', '190+'];
  const sizes = ['S', 'M', 'L', 'XL', 'XXL'];
  const chip = (on: boolean) => `min-h-10 rounded-xl px-3 text-sm font-bold ring-1 ${on ? 'bg-brand-700 text-white ring-brand-700' : 'bg-card ring-black/10'}`;
  return (
    <div className={box}>
      <p className="text-sm font-bold">{L('طولك (سم)', 'Your height (cm)')}</p>
      <div className="mt-2 flex flex-wrap gap-2">{heights.map((h) => <button key={h} aria-pressed={v.height === h} onClick={() => setV({ ...v, height: h })} className={chip(v.height === h)}>{lang === 'ar' ? num(h, lang) : h}</button>)}</div>
      <p className="mt-4 text-sm font-bold">{L('مقاسك', 'Your size')}</p>
      <div className="mt-2 flex flex-wrap gap-2">{sizes.map((s) => <button key={s} aria-pressed={v.size === s} onClick={() => setV({ ...v, size: s })} className={chip(v.size === s)}>{s}</button>)}</div>
      <button disabled={!v.height || !v.size} onClick={() => { write('gc-form-size', v); onDone(); }} className={btn}>{L('أرسل المقاس', 'Send my size')}</button>
      {sample}
    </div>
  );
}

function GuestsForm({ L, box, btn, sample, onDone, count, lang }: Common & { sample: React.ReactNode; count: number }) {
  const [names, setNames] = useState<string[]>(() => { const s = read<string[]>('gc-guests', []); return Array.from({ length: count }, (_, k) => s[k] ?? ''); });
  return (
    <div className={box}>
      <p className="text-sm font-bold">{L(`عندك ${num(count, lang)} دعوات. اكتب اسم كل ضيف:`, `You have ${count} invitations. Write each guest’s name:`)}</p>
      <div className="mt-3 space-y-2">
        {names.map((n, k) => (
          <input key={k} value={n} onChange={(e) => setNames(names.map((x, j) => (j === k ? e.target.value.slice(0, 40) : x)))} placeholder={L(`الضيف ${num(k + 1, lang)} (مثال: أمي)`, `Guest ${k + 1} (e.g. Mum)`)}
            aria-label={L(`اسم الضيف ${num(k + 1, lang)}`, `Guest ${k + 1} name`)} className="min-h-11 w-full rounded-xl bg-card px-3 text-sm ring-1 ring-black/10 focus:ring-2 focus:ring-brand-600" />
        ))}
      </div>
      <button disabled={!names.some((x) => x.trim())} onClick={() => { write('gc-guests', names.map((x) => x.trim())); onDone(); }} className={btn}>{L('احفظ الأسماء', 'Save names')}</button>
      {sample}
    </div>
  );
}

function InviteForm({ L, box, btn, onDone, grad, lang }: Common & { grad: Grad }) {
  const [names, setNames] = useState<string[]>([]);
  const [sent, setSent] = useState<string[]>(() => read('gc-invited', []));
  useEffect(() => {
    const g = read<string[]>('gc-guests', []).filter(Boolean);
    setNames(g.length ? g : Array.from({ length: grad.guest_tickets || 2 }, (_, k) => L(`الضيف ${num(k + 1, lang)}`, `Guest ${k + 1}`)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const send = async (name: string) => {
    const url = new URL(window.location.href.split('#')[0].split('?')[0]); url.searchParams.set('g', grad.graduate_id);
    const text = L(`${name}، أدعوك لحفل تخرجي 🎓 الخميس ١٥ أبريل ٨:٠٠ م في استاد الجامعة. العائلة تدخل من البوابة الغربية (١)، الدخول من ٤:٠٠ م. رابطك:`,
      `${name}, you are invited to my graduation 🎓 Thu 15 April, 8:00 PM at the university stadium. Families use the West Gate (1), doors from 4:00 PM. Your link:`);
    setMsg({ name, m: { title: L(`دعوة ${name}`, `Invite ${name}`), text, url: url.toString() } });
  };
  const [msg, setMsg] = useState<{ name: string; m: ShareMsg } | null>(null);
  const markSent = (name: string) => { const next = [...new Set([...read<string[]>('gc-invited', []), name])]; setSent(next); write('gc-invited', next); };
  const all = names.length > 0 && names.every((n) => sent.includes(n));
  return (
    <div className={box}>
      <p className="text-sm font-bold">{L('اضغط «أرسل» جنب كل ضيف:', 'Tap “Send” next to each guest:')}</p>
      <ul className="mt-3 space-y-2">
        {names.map((n) => (
          <li key={n} className="flex items-center gap-3 rounded-xl bg-card px-3 py-2 ring-1 ring-black/5">
            <span className="flex-1 text-sm font-semibold">{n}</span>
            {sent.includes(n) ? <span className="text-xs font-bold text-emerald-800">✓ {L('انرسلت', 'Sent')}</span>
              : <button onClick={() => send(n)} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-brand-700 px-3 text-xs font-bold text-white"><Send className="size-3.5 rtl:-scale-x-100" />{L('أرسل', 'Send')}</button>}
          </li>
        ))}
      </ul>
      <ShareSheet msg={msg?.m ?? null} lang={lang} onClose={() => setMsg(null)} onSent={() => msg && markSent(msg.name)} />
      <button disabled={!all} onClick={onDone} className={btn}>{all ? L('أرسلتها كلها ✓', 'All sent ✓') : L(`باقي ${num(names.filter((n) => !sent.includes(n)).length, lang)}`, `${names.filter((n) => !sent.includes(n)).length} left`)}</button>
    </div>
  );
}
