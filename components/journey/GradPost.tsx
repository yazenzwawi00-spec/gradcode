'use client';
/** "Announce your graduation": a ready-to-post message with the graduate's name, degree and college filled in.
 *  Pick a template, edit if you like, then one tap opens LinkedIn / X / WhatsApp with the text ready, or copies it. */
import { useMemo, useState } from 'react';
import { Check, Copy } from 'lucide-react';
import type { Lang } from '@/lib/i18n';
import { en, nameIn } from '@/lib/en';
import type { Grad } from '@/lib/personalize';
import { copyText, whatsapp } from '@/lib/share';
import { sfx } from '@/lib/sound';

type Tpl = { id: string; label: string; text: string };

function templates(g: Grad): Tpl[] {
  const pg = /ماجستير|دكتوراه|master|phd/i.test(g.degree);
  const deg = g.degree;
  const enName = nameIn(g.name, 'en');
  const enMajor = g.major_en ?? en(g.major, 'en');
  const enCollege = en(g.college, 'en');
  const enDeg = g.degree_en ?? en(g.degree, 'en');
  return [
    { id: 'formal', label: 'رسمي', text:
`الحمد لله الذي بنعمته تتم الصالحات 🎓

يسعدني أن أعلن تخرجي من جامعة الملك فهد للبترول والمعادن، بدرجة ${deg} في ${g.major} من ${g.college}، ضمن الدفعة ٥٧.

شكرًا لأهلي على دعمهم، ولأساتذتي وزملائي على كل ما تعلمته معهم. وأتطلع إلى المرحلة القادمة بكل حماس.

${g.name}
#KFUPM #تخرج #الدفعة_٥٧` },
    { id: 'thanks', label: 'شكر', text:
`الحمد لله، تخرجت 🎓

بعد سنوات من الجهد في جامعة الملك فهد للبترول والمعادن، أُنهي ${pg ? 'دراساتي العليا' : 'مرحلة البكالوريوس'} في ${g.major}.
الشكر لله أولًا، ثم لوالديّ وعائلتي الذين كانوا معي في كل خطوة، ولكل من علّمني حرفًا.

${g.name} · الدفعة ٥٧
#KFUPM #تخرج` },
    { id: 'en', label: 'English', text:
`Alhamdulillah, I have graduated! 🎓

I'm proud to share that I have earned my ${enDeg} in ${enMajor} from ${enCollege}, King Fahd University of Petroleum & Minerals (KFUPM), Class of 57.

Thank you to my family for their support, and to my professors and classmates for everything I learned with them. Excited for what comes next.

${enName}
#KFUPM #Graduation #ClassOf57` },
  ];
}

export default function GradPost({ grad, lang }: { grad: Grad; lang: Lang }) {
  const L = (a: string, e: string) => (lang === 'ar' ? a : e);
  const tpls = useMemo(() => templates(grad), [grad]);
  const [pick, setPick] = useState(lang === 'ar' ? 'formal' : 'en');
  const [edits, setEdits] = useState<Record<string, string>>({});
  const text = edits[pick] ?? tpls.find((t) => t.id === pick)!.text;
  const [copied, setCopied] = useState(false);
  const q = encodeURIComponent(text);
  const targets = [
    { name: 'LinkedIn', href: `https://www.linkedin.com/feed/?shareActive=true&text=${q}`, cls: 'bg-[#0a66c2] text-white' },
    { name: 'X', href: `https://x.com/intent/post?text=${q}`, cls: 'bg-black text-white' },
    { name: L('واتساب', 'WhatsApp'), href: whatsapp(text), cls: 'bg-[#1f8f4e] text-white' },
  ];
  const copy = async () => { if (await copyText(text)) { sfx.tick(); setCopied(true); setTimeout(() => setCopied(false), 1800); } };

  return (
    <section aria-labelledby="post-h">
      <h2 id="post-h" className="text-lg font-extrabold">{L('أعلن تخرجك', 'Announce your graduation')}</h2>
      <p className="mt-0.5 text-sm text-ink-600">{L('منشور جاهز باسمك وتخصصك. اختر الصيغة، وعدّلها إن أردت، ثم انشر.', 'A ready post with your name and major. Pick a style, edit if you like, then post.')}</p>

      <div role="radiogroup" aria-label={L('صيغة المنشور', 'Post style')} className="mt-3 grid grid-cols-3 gap-1 rounded-2xl bg-card p-1 ring-1 ring-black/5">
        {tpls.map((t) => (
          <button key={t.id} role="radio" aria-checked={pick === t.id} onClick={() => setPick(t.id)}
            className={`h-10 rounded-xl text-sm font-bold ${pick === t.id ? 'bg-brand-700 text-white' : 'text-ink-600'}`}>{t.id === 'en' ? 'English' : L(t.label, t.id === 'formal' ? 'Formal' : 'Thanks')}</button>
        ))}
      </div>

      <label className="mt-3 block">
        <span className="sr-only">{L('نص المنشور', 'Post text')}</span>
        <textarea value={text} onChange={(e) => setEdits({ ...edits, [pick]: e.target.value })} dir={pick === 'en' ? 'ltr' : 'rtl'} rows={11}
          className="w-full resize-y rounded-2xl bg-card p-3.5 text-base leading-relaxed shadow-sm ring-1 ring-black/10 focus:outline-none focus:ring-2 focus:ring-brand-700" />
      </label>

      <div className="mt-2 grid grid-cols-3 gap-2">
        {targets.map((t) => (
          <a key={t.name} href={t.href} target="_blank" rel="noopener noreferrer" onClick={() => sfx.tick()}
            className={`grid min-h-12 place-items-center rounded-xl text-sm font-extrabold ${t.cls}`}>{L(`انشر في ${t.name}`, `Post on ${t.name}`)}</a>
        ))}
      </div>
      <button onClick={copy} aria-live="polite" className="mt-2 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-card text-sm font-extrabold text-brand-700 ring-1 ring-brand-700/30">
        {copied ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}{copied ? L('تم النسخ', 'Copied') : L('نسخ النص', 'Copy text')}
      </button>
      <p className="mt-2 text-xs text-ink-600">{L('في LinkedIn يُفتح المنشور جاهزًا. إن لم يظهر النص، اضغط «نسخ النص» ثم الصقه.', 'LinkedIn opens with the post ready. If the text does not appear, tap “Copy text” and paste it.')}</p>
    </section>
  );
}
