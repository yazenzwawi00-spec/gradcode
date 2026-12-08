import Anthropic from '@anthropic-ai/sdk';
import { z } from 'zod';
import { route, parse } from '@/server/http';
import { stations, contacts, faq as faqDoc } from '@/server/data/files';
import { matchFaq, type QA } from '@/lib/assistant';

// The help assistant: answers questions about the ceremony from OUR data only (steps, FAQ, contacts).
// Uses Claude when the server has credentials (ANTHROPIC_API_KEY); otherwise, or on any error, it answers from the FAQ.
const Body = z.object({
  q: z.string().trim().min(1).max(500),
  lang: z.enum(['ar', 'en']).default('ar'),
  history: z.array(z.object({ role: z.enum(['user', 'assistant']), content: z.string().max(2000) })).max(10).default([]),
  who: z.string().max(200).optional(), // e.g. "خريج · كلية الحوسبة · يسكن خارج الجامعة"
});

type T = { ar: string; en?: string };
const tx = (t: T | string | undefined, l: 'ar' | 'en') => (t ? (typeof t === 'string' ? t : t[l] ?? t.ar) : '');

function knowledge(lang: 'ar' | 'en') {
  const faq = faqDoc().faq;
  const steps = stations().map((s, i) => `${i + 1}. ${tx(s.label ?? s.title, lang)}: ${tx(s.short ?? s.summary, lang)}${s.when ? ` | ${tx(s.when, lang)}` : ''}${s.where ? ` | ${tx(s.where, lang)}` : ''}`).join('\n');
  const qa: QA[] = [...faq.map((f) => ({ q: tx(f.q, lang), a: tx(f.a, lang) })), ...stations().map((s) => ({ q: tx(s.label ?? s.title, lang), a: tx(s.short ?? s.summary, lang) }))];
  const who = contacts().contacts.map((c) => `${tx(c.name, lang)}: ${tx(c.for, lang)}${c.email ? ` (${c.email})` : ''}`).join('\n');
  return { qa, text: `# Steps\n${steps}\n\n# FAQ\n${qa.slice(0, faq.length).map((x) => `Q: ${x.q}\nA: ${x.a}`).join('\n\n')}\n\n# Contacts\n${who}` };
}

export const POST = route({ public: true, rate: { max: 20 } }, async ({ json }) => {
  const b = parse(Body, await json());
  const k = knowledge(b.lang);
  const offline = () => {
    const m = matchFaq(b.q, k.qa);
    return { source: 'faq', answer: m ? m.a : b.lang === 'ar' ? 'لم أجد إجابة دقيقة لسؤالك. جرّب صياغة أخرى، أو تواصل مع لجنة الحفل من قائمة «تكلّم مع أحد» أدناه.' : 'I could not find an exact answer. Try rephrasing, or contact the committee below.' };
  };
  try {
    const client = new Anthropic();
    const res = await client.beta.messages.create({
      model: 'claude-opus-5-5',
      max_tokens: 1024,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      output_config: { effort: 'low' },
      system: [{
        type: 'text',
        cache_control: { type: 'ephemeral' },
        text: `You are the help assistant of the KFUPM Class 57 graduation ceremony website. Answer graduates and families briefly (two or three sentences, or up to four short bullet points) in ${b.lang === 'ar' ? 'formal Modern Standard Arabic (no dialect)' : 'English'}.
Use ONLY the information below. If the answer is not there, say you do not know and point to the committee contacts. Never invent dates, places, prices or rules. Some dates and prices are samples set by the organizers; say so when relevant.

${k.text}`,
      }],
      messages: [
        ...b.history,
        { role: 'user', content: b.who ? `(${b.who})\n${b.q}` : b.q },
      ],
    });
    if (res.stop_reason === 'refusal') return offline();
    const text = res.content.map((c) => (c.type === 'text' ? c.text : '')).join('').trim();
    return text ? { source: 'ai', answer: text } : offline();
  } catch {
    return offline();
  }
});
