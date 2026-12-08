'use client';
import { AnimatePresence, motion } from 'motion/react';
import { nameIn } from '@/lib/en';
import { useMemo, useState } from 'react';
import { num, tx, type Lang, type Text } from '@/lib/i18n';
import type { LiveState } from '@/lib/live';
import { marchQueue, myTurn } from '@/lib/march';
import type { CollegesDoc } from '@/lib/stadium';
import type { Grad } from '@/lib/personalize';
import GradCard from './GradCard';
import LockButton from '../ui/LockButton';
import { openUrl } from '@/lib/share';
import { FileCheck2, IdCard, MapPin } from 'lucide-react';

// Entry rules shown before the hall (sample content based on the ceremony-day description).
const RULES: { icon: string; t: Text; ok: boolean }[] = [
  { icon: '🎓', t: { ar: 'الرداء والقبعة كاملان', en: 'Full gown and cap' }, ok: true },
  { icon: '👞', t: { ar: 'حذاء رسمي داكن', en: 'Dark formal shoes' }, ok: true },
  { icon: '🪪', t: { ar: 'البطاقة الجامعية', en: 'University ID card' }, ok: true },
  { icon: '➡️', t: { ar: 'الشرّابة على اليمين قبل المنصة', en: 'Tassel on the right before the stage' }, ok: true },
  { icon: '🎒', t: { ar: 'لا حقائب كبيرة', en: 'No large bags' }, ok: false },
  { icon: '🎈', t: { ar: 'لا بالونات أو أبواق', en: 'No balloons or horns' }, ok: false },
  { icon: '🍔', t: { ar: 'لا طعام داخل الملعب', en: 'No food on the field' }, ok: false },
  { icon: '🤳', t: { ar: 'لا عصا سيلفي في المسيرة', en: 'No selfie sticks in the march' }, ok: false },
];
const MAPS = 'https://www.google.com/maps/search/?api=1&query=KFUPM+Stadium+Dhahran';

/** "Now / Next" hero for the logged-in graduate: follows the live stage queue set by organizers. */
export default function GradLiveCard({ grad, live, colleges, lang, stationTitle, family = false, now = new Date() }: { grad: Grad; live: LiveState; colleges: CollegesDoc; lang: Lang; stationTitle: string; family?: boolean; now?: Date }) {
  const t = (ar: string, en: string) => (lang === 'ar' ? ar : en);
  const [rules, setRules] = useState(false);
  const [card2, setCard2] = useState(false);
  const queue = useMemo(() => marchQueue(colleges), [colleges]);
  const turn = myTurn(queue, live, grad.seat_zone, grad.college_code, now);
  const cur = turn.cur >= 0 ? queue[turn.cur] : null;
  const curName = cur ? tx(colleges.colleges.find((c) => c.code === cur.college)?.name, lang) : '';
  const first = nameIn(grad.name, lang).split(' ')[0];
  const card = family ? (turn.state === 'now'
    ? { tone: 'from-gold-500 to-amber-600 text-brand-900', icon: '🎉', title: t(`${first} على المنصة الآن!`, `${first} is on stage now!`), body: t('جهّز الكاميرا 📸 أفضل زاوية من المدرج الغربي قرب المنصة', 'Cameras ready 📸 best angle from the west stand by the stage') }
    : turn.state === 'soon' ? { tone: 'from-emerald-600 to-emerald-800 text-white', icon: '⏱️', title: t(`دور ${first} بعد ~${num(turn.minutes, 'ar')} دقيقة`, `${first}'s turn in ~${turn.minutes} min`), body: t(`على المنصة الآن: ${curName}`, `On stage now: ${curName}`) }
    : turn.state === 'done' ? { tone: 'from-brand-600 to-brand-800 text-white', icon: '🤝', title: t(`تخرّج ${first}! 🎓`, `${first} has graduated! 🎓`), body: t('التقوا في ساحة اللقاء بين مبنيي ٥٤ و٦٠', 'Meet at the plaza between buildings 54 and 60') }
    : { tone: 'from-brand-600 to-brand-900 text-white', icon: '👀', title: t(`تتابع رحلة ${first}`, `Following ${first}'s journey`), body: t(`المرحلة الحالية: ${stationTitle}`, `Current step: ${stationTitle}`) })
  : turn.state === 'now'
    ? { tone: 'from-gold-500 to-amber-600 text-brand-900', icon: '🎉', title: t('دورك الآن! توجّه للمنصة', "It's your turn! Head to the stage"), body: t('الشرّابة على اليمين، وابتسم للكاميرا 📸', 'Tassel on the right, smile for the camera 📸') }
    : turn.state === 'soon'
      ? { tone: 'from-emerald-600 to-emerald-800 text-white', icon: '⏱️', title: t(`تبدأ مسيرة كليتك بعد ~${num(turn.minutes, 'ar')} دقيقة`, `Your college walks in ~${turn.minutes} min`), body: t(`على المنصة الآن: ${curName} · ${num(turn.ahead, 'ar')} قبلكم`, `On stage now: ${curName} · ${turn.ahead} ahead of you`) }
      : turn.state === 'done'
        ? { tone: 'from-brand-600 to-brand-800 text-white', icon: '📸', title: t('مبروك! توجّه لساحة اللقاء والتصوير', 'Congratulations! Go to the meet & photo plaza'), body: t('بين المبنيين ٥٤ و٦٠، حيث ينتظرك أهلك', 'Between buildings 54 and 60, your family is waiting') }
        : { tone: 'from-brand-600 to-brand-900 text-white', icon: '🧭', title: t(`الآن: ${stationTitle}`, `Now: ${stationTitle}`), body: t(`يوم الحفل: تجمّع في ${grad.female ? 'مبنى ٦٠' : 'مبنى ٥٤'} قبل ٥:٠٠ م ثم بوابة الاستاد ٣ (الشرقية)`, `Ceremony day: gather in ${grad.female ? 'Building 60' : 'Building 54'} before 5:00 PM, then the East gate (3)`) };
  return (
    <div className="mb-4 space-y-2">
      <AnimatePresence mode="wait">
        <motion.div key={turn.state + (cur?.key ?? '')} initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }}
          className={`relative overflow-hidden rounded-3xl bg-gradient-to-br p-4 shadow-lg ${card.tone}`} aria-live="polite">
          <div className="flex items-start gap-3">
            <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-white/20 text-2xl">{card.icon}</span>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold uppercase tracking-wide opacity-80">{turn.state === 'waiting' || turn.state === 'unknown' ? t('الآن / التالي', 'Now / Next') : t('مباشر من المنصة', 'Live from the stage')}</p>
              <p className="text-lg font-bold leading-snug">{card.title}</p>
              <p className="text-sm opacity-90">{card.body}</p>
            </div>
          </div>
          <div className="mt-3 grid grid-cols-3 gap-2 text-xs font-semibold">
            <LockButton lang={lang} now={now} opensAt="2027-04-14T00:00:00+03:00" onClick={() => openUrl(MAPS)} className="flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-xl bg-white/90 px-2 py-1.5 text-brand-900"><MapPin className="size-4" />{t('الخريطة', 'Maps')}</LockButton>
            <button onClick={() => setRules(!rules)} aria-expanded={rules} className="flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-xl bg-white/20 px-2 py-1.5"><FileCheck2 className="size-4" />{t('قواعد الدخول', 'Entry rules')}</button>
            {!family && <LockButton lang={lang} now={now} opensAt="2027-04-15T21:00:00+03:00" onClick={() => setCard2(true)} className="flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-xl bg-white/20 px-2 py-1.5"><IdCard className="size-4" />{t('بطاقة تخرجي', 'My card')}</LockButton>}
          </div>
          {live.checked_in > 0 && <p className="mt-2 text-xs opacity-80">👥 {t(`${num(live.checked_in, 'ar')} خريج وصلوا منطقة الاصطفاف`, `${live.checked_in} graduates already in line-up`)}</p>}
        </motion.div>
      </AnimatePresence>
      {card2 && <GradCard grad={grad} lang={lang} onClose={() => setCard2(false)} />}
      <AnimatePresence>
        {rules && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
            <div className="grid grid-cols-2 gap-2 rounded-3xl bg-card p-3 ring-1 ring-black/5 sm:grid-cols-4">
              {RULES.map((r, i) => (
                <div key={i} className={`flex items-center gap-2 rounded-2xl p-2.5 text-xs font-medium ${r.ok ? 'bg-emerald-50 text-emerald-900' : 'bg-red-50 text-red-900'}`}>
                  <span className="relative text-xl">{r.icon}{!r.ok && <span className="absolute inset-0 grid place-items-center text-2xl text-red-600">⃠</span>}</span>
                  <span>{r.ok ? '✓ ' : '✕ '}{tx(r.t, lang)}</span>
                </div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
