'use client';
import LangButton from '@/components/ui/LangButton';
import { motion, useReducedMotion } from 'motion/react';
import { BadgeCheck, Bus, CalendarCheck, DoorOpen, Flag, Footprints, GraduationCap, HeartHandshake, Mail, Mic, Shirt, Share2, Users, type LucideIcon } from 'lucide-react';
import { tx, type Lang, type Text } from '@/lib/i18n';

export interface FlowDoc { phases: { id: string; name: Text; color: string; steps: { icon: string; when: string; title: Text; sub: Text }[] }[] }
const ICONS: Record<string, LucideIcon> = { check: BadgeCheck, gown: Shirt, ticket: Mail, rehearsal: CalendarCheck, gate: DoorOpen, gather: Users, enter: Footprints, start: Mic, march: GraduationCap, meet: HeartHandshake, bus: Bus, card: Share2 };

/** "How the ceremony runs": an announcement-style map of the key steps before, during and after, shown before the home page. */
export default function Intro({ lang, setLang, onDone, doc }: { lang: Lang; setLang: (l: Lang) => void; onDone: () => void; doc: FlowDoc }) {
  const reduce = useReducedMotion();
  const ar = lang === 'ar';
  const fmt = (iso: string, withTime: boolean) => new Intl.DateTimeFormat(ar ? 'ar-SA-u-ca-gregory-nu-arab' : 'en-GB', { timeZone: 'Asia/Riyadh', ...(withTime ? { hour: 'numeric', minute: '2-digit' } : { day: 'numeric', month: 'short' }) }).format(new Date(iso));
  let k = 0;
  return (
    <motion.div className="fixed inset-0 z-50 overflow-y-auto bg-brand-900 text-white" exit={{ opacity: 0 }} role="dialog" aria-modal="true" aria-labelledby="flow-title">
      <div className="mx-auto max-w-md px-5 pb-32 pt-4">
        <div className="mb-3 flex justify-end"><LangButton lang={lang} setLang={setLang} onDark /></div>
        <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-center text-sm text-gold-400">{ar ? 'حفل تخرج الدفعة ٥٧ · الخميس ١٥ أبريل ٢٠٢٧' : 'Batch 57 graduation · Thu 15 April 2027'}</motion.p>
        <motion.h1 id="flow-title" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="mt-1 text-center text-3xl font-bold">{ar ? 'مجريات الحفل' : 'How the ceremony runs'}</motion.h1>
        <p className="mt-1 text-center text-sm text-white/70">{ar ? 'أهم الخطوات قبل وأثناء وبعد الحفل' : 'The key steps before, during and after'}</p>

        {doc.phases.map((ph) => (
          <section key={ph.id} className="mt-7">
            <motion.h2 initial={{ opacity: 0, x: ar ? 20 : -20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: reduce ? 0 : 0.15 + k * 0.06 }}
              className="mb-3 inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-sm font-bold" style={{ background: ph.color, color: ph.id === 'during' ? '#053d22' : '#fff' }}>
              <Flag className="size-4" />{tx(ph.name, lang)}
            </motion.h2>
            <ol className="relative space-y-2 border-s-2 ps-5" style={{ borderColor: `${ph.color}88` }}>
              {ph.steps.map((st) => {
                const Icon = ICONS[st.icon] ?? Flag; const i = ++k;
                const timeOnly = ph.id !== 'before';
                return (
                  <motion.li key={st.icon} initial={{ opacity: 0, y: reduce ? 0 : 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: reduce ? 0 : 0.15 + i * 0.07 }} className="relative">
                    <span className="absolute -start-[31px] top-3 grid size-5 place-items-center rounded-full ring-4 ring-brand-900" style={{ background: ph.color }} />
                    <div className="flex items-center gap-3 rounded-2xl bg-white/[.07] p-3 ring-1 ring-white/10">
                      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-white/10"><Icon className="size-5" /></span>
                      <span className="min-w-0 flex-1"><span className="block font-semibold leading-snug">{tx(st.title, lang)}</span><span className="block text-xs text-white/65">{tx(st.sub, lang)}</span></span>
                      <span className="shrink-0 rounded-lg bg-white/10 px-2 py-1 text-xs font-semibold text-gold-400">{fmt(st.when, timeOnly)}</span>
                    </div>
                  </motion.li>
                );
              })}
            </ol>
          </section>
        ))}
      </div>
      <div className="fixed inset-x-0 bottom-0 bg-gradient-to-t from-brand-900 via-brand-900/95 to-transparent px-5 pb-6 pt-10">
        <div className="mx-auto flex max-w-md gap-2">
          <motion.button onClick={onDone} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: reduce ? 0 : 0.4 }} whileTap={{ scale: 0.98 }}
            className="h-14 flex-1 rounded-2xl bg-gold-500 text-lg font-bold text-brand-900 shadow-xl">{ar ? 'يلا نبدأ' : "Let's start"}</motion.button>
        </div>
      </div>
    </motion.div>
  );
}
