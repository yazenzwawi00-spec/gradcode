'use client';
import GradLoader from '../ui/GradLoader';
import { GradAvatar } from '../journey/GradId';
import { nameIn } from '@/lib/en';
import type { DemoGrad } from '@/lib/demo';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { tx, type Lang } from '@/lib/i18n';
import { friendly } from '@/lib/messages';
import { Alert, api, Btn, digits, Field, mkT, type Account, type Team } from './shared';

type Role = 'GRAD' | 'ORGANIZER';
type Step = 'id' | 'no' | 'signup' | 'login' | 'reset';

/**
 * One flow for graduates and organizers:
 * ID → (on the list?) → congrats + create account → back to log in → in.
 */
export default function AuthFlow({ role, lang, teams, demo, onIn }: {
  role: Role; lang: Lang; teams: Team[]; demo: { yes: string; no: string; grads?: DemoGrad[] };
  onIn: (r: { account: Account; graduate: unknown }) => void;
}) {
  const t = mkT(lang);
  const grad = role === 'GRAD';
  const [step, setStep] = useState<Step>('id');
  const [id, setId] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErrRaw] = useState('');
  const setErr = setErrRaw;
  const fail = (code?: string) => { const f = friendly(code, lang); setErrRaw(`${f.message}. ${f.fix}`); };
  const [note, setNote] = useState('');
  const [f, setF] = useState({ phone: '', id2: '', first: '', last: '', pw: '', team: '' });
  const [pw, setPw] = useState('');
  const [rs, setRs] = useState({ phone: '', pw: '' });
  const [known, setKnown] = useState<{ first: string; last: string } | null>(null);
  const memo = `gc-last-${role}`;
  // Quick return: remember the last ID on this device and open straight on the login step.
  useEffect(() => { try { const v = localStorage.getItem(memo); if (v) { setId(v); setStep('login'); } } catch { /* blocked */ } }, [memo]);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });

  // An old error disappears as soon as the person edits a field.
  useEffect(() => { setErrRaw(''); }, [f, pw, rs, id]);
  const validId = (v: string) => /^2\d{8}$/.test(v);
  const idHint = t('٩ أرقام تبدأ بـ ٢ ثم سنة الدفعة، مثل 202180810', '9 digits: 2, then your entry year, e.g. 202180810');
  // Say exactly what is wrong with the ID, not just the format again.
  const idError = (v: string) => v.length !== 9 ? t(`الرقم الجامعي ٩ أرقام، وكتبت ${v.length}`, `A student ID has 9 digits, you typed ${v.length}`)
    : v[0] !== '2' ? t('الرقم الجامعي يبدأ بـ ٢، مثل 202180810', 'A student ID starts with 2, e.g. 202180810') : idHint;

  const check = async (v = id) => {
    const clean = digits(v);
    setErr(''); setNote('');
    if (!validId(clean)) { setErr(idError(clean)); return; }
    setId(clean); setBusy(true);
    const r = await api<{ eligible: boolean; hasAccount: boolean; first_name: string | null; last_name: string | null }>('check', { role, id: clean });
    setBusy(false);
    if (!r.ok) { fail(r.data.error?.code); return; }
    if (!r.data.eligible) { setStep('no'); return; }
    if (r.data.hasAccount) { setNote(t('لديك حساب مسبقًا، سجّل دخولك', 'You already have an account, please log in')); setStep('login'); return; }
    setKnown(r.data.first_name ? { first: r.data.first_name, last: r.data.last_name ?? '' } : null);
    setF((x) => ({ ...x, id2: clean, first: r.data.first_name ?? x.first, last: r.data.last_name ?? x.last })); setStep('signup');
  };

  const signup = async (e: React.FormEvent) => {
    e.preventDefault(); setErr('');
    if (!known && (!f.first.trim() || !f.last.trim())) { fail('NAME_REQUIRED'); return; }
    if (!/^(05\d{8}|9665\d{8}|5\d{8})$/.test(digits(f.phone))) { setErr(t('اكتب رقم جوال سعودي مثل 0551234567', 'Enter a Saudi mobile like 0551234567')); return; }
    if (f.pw.length < 8) { setErr(t('كلمة المرور ٨ خانات على الأقل', 'Password must be at least 8 characters')); return; }
    if (!grad && !f.team) { setErr(t('اختر فريقك', 'Choose your team')); return; }
    setBusy(true);
    const r = await api('signup', { role, student_id: id, phone: digits(f.phone), first_name: f.first, last_name: f.last, password: f.pw, team_id: grad ? null : f.team });
    setBusy(false);
    if (!r.ok) { fail(r.data.error?.code); if (r.data.error?.code === 'ACCOUNT_EXISTS') setStep('login'); return; }
    // Sign in straight away: never make them type the password twice (WCAG 3.3.7).
    setBusy(true);
    const li = await api<{ account: Account; graduate: unknown }>('login', { role, id, password: f.pw });
    setBusy(false);
    if (li.ok) { try { localStorage.setItem(memo, id); } catch { /* blocked */ } onIn(li.data); return; }
    setNote(t('تم إنشاء حسابك ✅ سجّل دخولك الآن بالرقم الجامعي وكلمة المرور', 'Account created ✅ Now log in with your ID and password'));
    setPw(''); setStep('login');
  };

  const login = async (e: React.FormEvent) => {
    e.preventDefault(); setErr('');
    const clean = digits(id);
    if (!validId(clean)) { setErr(idError(clean)); return; }
    if (!pw) { setErr(t('اكتب كلمة المرور', 'Enter your password')); return; }
    setBusy(true);
    const r = await api<{ account: Account; graduate: unknown }>('login', { role, id: clean, password: pw });
    setBusy(false);
    if (!r.ok) { setNote(''); fail(r.data.error?.code); return; }
    try { localStorage.setItem(memo, clean); } catch { /* blocked */ }
    onIn(r.data);
  };

  const reset = async (e: React.FormEvent) => {
    e.preventDefault(); setErr('');
    const clean = digits(id);
    if (!validId(clean)) { setErr(idError(clean)); return; }
    if (!/^(05\d{8}|9665\d{8}|5\d{8})$/.test(digits(rs.phone))) { setErr(t('اكتب رقم جوال سعودي مثل 0551234567', 'Enter a Saudi mobile like 0551234567')); return; }
    if (rs.pw.length < 8) { fail('WEAK_PASSWORD'); return; }
    setBusy(true);
    const r = await api('reset', { role, id: clean, phone: digits(rs.phone), password: rs.pw });
    setBusy(false);
    if (!r.ok) { fail(r.data.error?.code); return; }
    setNote(t('تم تغيير كلمة المرور ✅ سجّل دخولك بالكلمة الجديدة', 'Password changed ✅ Log in with the new one'));
    setPw(''); setRs({ phone: '', pw: '' }); setStep('login');
  };

  return (
    <AnimatePresence mode="wait">
      <motion.div key={step} initial={{ opacity: 0, x: lang === 'ar' ? -24 : 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }} className="space-y-4">
        {step === 'id' && (
          <form noValidate onSubmit={(e) => { e.preventDefault(); check(); }} className="space-y-4">
            <div>
              <h1 className="text-2xl font-bold">{grad ? t('أهلاً بالخريج 🎓', 'Welcome, graduate 🎓') : t('أهلاً بالمنظم 🧭', 'Welcome, organizer 🧭')}</h1>
              <p className="mt-1 text-ink-600">{t('اكتب رقمك الجامعي للتحقق من وجود اسمك في القائمة', 'Enter your student ID and we will check the list')}</p>
            </div>
            <Field label={t('الرقم الجامعي', 'Student ID')} inputMode="numeric" autoComplete="username" maxLength={9} placeholder="2021xxxxx" value={id} onChange={(e) => setId(digits(e.target.value).slice(0, 9))} hint={idHint} dir="ltr" autoFocus />
            {err && <Alert tone="warn">{err}</Alert>}
            <Btn disabled={busy || id.length < 9}>{busy ? <GradLoader variant="inline" text={t('نتحقق…', 'Checking…')} /> : t('تحقق', 'Check')}</Btn>
            <button type="button" onClick={() => { setErr(''); setStep('login'); }} className="min-h-11 w-full text-sm font-semibold text-brand-700">{t('عندي حساب، تسجيل دخول', 'I have an account, log in')}</button>
            {grad && demo.grads?.length
              ? <DemoGrads lang={lang} grads={demo.grads} notOnList={demo.no} onPick={(v) => { setId(v); check(v); }} />
              : <Demo lang={lang} items={[[demo.yes, grad ? t('في قائمة الخريجين', 'on the graduates list') : t('في قائمة المنظمين', 'on the organizers list')], [demo.no, t('غير مدرج في القائمة', 'not on the list')]]} onPick={(v) => { setId(v); check(v); }} />}
          </form>
        )}

        {step === 'no' && (
          <div className="space-y-4 text-center">
            <motion.div initial={{ scale: 0.5 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 200 }} className="mx-auto grid size-20 place-items-center rounded-full bg-gold-100 text-4xl">{grad ? '⏳' : '🙏'}</motion.div>
            <h1 className="text-2xl font-bold">{grad ? t('لسه تخرجك بعد سنة 😉', 'Your graduation is not this year yet 😉') : t('نعتذر منك', 'We are sorry')}</h1>
            <p className="text-ink-600">{grad
              ? t('رقمك غير مدرج في قائمة الخريجين المتوقعين لحفل الدفعة ٥٧. إن كنت تتوقع تخرجك هذا الفصل، فراجع عمادة القبول والتسجيل.', 'Your ID is not on the expected graduates list for batch 57. If you expect to graduate this term, contact the Registrar.')
              : t('أنت لست ضمن قائمة المنظمين. للانضمام، تواصل مع المجلس الطلابي.', 'You are not on our organizers list. To join, contact the Student Council.')}</p>
            <p className="text-sm text-ink-400" dir="ltr">{id}</p>
            {grad && (
              <div className="rounded-2xl bg-card p-4 text-start ring-1 ring-black/5">
                <p className="text-sm font-bold">{t('لماذا قد لا يظهر اسمك؟', 'Why might your name be missing?')}</p>
                <ol className="mt-2 list-decimal space-y-1.5 ps-5 text-sm text-ink-600">
                  <li>{t('تأكد من الرقم: كتبت ', 'Check the number: you typed ')}<b dir="ltr">{id}</b></li>
                  <li>{t('حالتك ما تحدّثت للحين: الأسماء تنزل بعد رصد الدرجات النهائية.', 'Your status is not updated yet: names are added after final grades are posted.')}</li>
                  <li>{t('تتخرج في الفصل الصيفي: الصيفي له قائمة لاحقة.', 'You graduate in the summer term: summer graduates are added later.')}</li>
                </ol>
                <p className="mt-2 text-xs text-ink-600">{t('لو ما زال ناقص، كلّم عمادة القبول والتسجيل.', 'Still missing? Contact the Registrar.')}</p>
              </div>
            )}
            <Btn type="button" onClick={() => { setStep('id'); setId(''); }} className="bg-card !text-brand-700 ring-1 ring-black/10 hover:bg-sand-100">{t('جرّب رقمًا آخر', 'Try another ID')}</Btn>
          </div>
        )}

        {step === 'signup' && (
          <form noValidate onSubmit={signup} className="space-y-4">
            <Congrats lang={lang} grad={grad} name={known?.first} />
            <h2 className="pt-2 text-lg font-bold">{t('الآن أنشئ حسابك', 'Now create your account')}</h2>
            <div className="flex flex-wrap gap-2 rounded-2xl bg-card p-3 text-sm ring-1 ring-black/5">
              {known && <span className="rounded-full bg-brand-50 px-3 py-1.5 font-semibold text-brand-700">👤 {known.first} {known.last}</span>}
              <span className="rounded-full bg-brand-50 px-3 py-1.5 font-semibold text-brand-700" dir="ltr">🎓 {id}</span>
              <button type="button" onClick={() => { setStep('id'); setKnown(null); }} className="min-h-10 px-2 text-xs text-ink-600 underline">{t('لست أنا؟', 'Not me?')}</button>
            </div>
            {!known && (
              <div className="grid grid-cols-2 gap-3">
                <Field label={t('الاسم الأول', 'First name')} autoComplete="given-name" value={f.first} onChange={set('first')} required maxLength={40} />
                <Field label={t('اسم العائلة', 'Last name')} autoComplete="family-name" value={f.last} onChange={set('last')} required maxLength={40} />
              </div>
            )}
            <Field label={t('رقم الجوال', 'Mobile number')} inputMode="tel" autoComplete="tel" placeholder="05xxxxxxxx" dir="ltr" value={f.phone} onChange={set('phone')} required />
            <Field label={t('كلمة المرور', 'Password')} type="password" autoComplete="new-password" value={f.pw} onChange={set('pw')} required minLength={8} hint={t('٨ خانات على الأقل', 'At least 8 characters')} />
            {!grad && (
              <fieldset>
                <legend className="mb-2 text-sm font-semibold">{t('مع أي فريق؟', 'Which team?')}</legend>
                <div className="grid gap-2 sm:grid-cols-2">
                  {teams.map((tm) => (
                    <label key={tm.id} className={`flex cursor-pointer items-center gap-3 rounded-2xl bg-card p-3 ring-1 transition ${f.team === tm.id ? 'ring-2 ring-brand-600' : 'ring-black/10'}`}>
                      <input type="radio" name="team" value={tm.id} checked={f.team === tm.id} onChange={() => setF({ ...f, team: tm.id })} className="sr-only" />
                      <span className="grid size-10 shrink-0 place-items-center rounded-xl text-xl" style={{ background: `${tm.color}22` }}>{tm.icon}</span>
                      <span className="min-w-0"><span className="block truncate text-sm font-semibold">{tx(tm.name, lang)}</span>
                        <span className="block text-xs text-ink-600">{t('القائد', 'Lead')}: {tm.leader}</span></span>
                    </label>
                  ))}
                </div>
              </fieldset>
            )}
            {err && <Alert tone="warn">{err}</Alert>}
            <Btn disabled={busy}>{busy ? <GradLoader variant="inline" text={t('ننشئ حسابك…', 'Creating…')} /> : t('إنشاء الحساب', 'Create account')}</Btn>
            <PrivacyNote lang={lang} />
          </form>
        )}

        {step === 'login' && (
          <form noValidate onSubmit={login} className="space-y-4">
            <div>
              <h1 className="text-2xl font-bold">{t('تسجيل الدخول', 'Log in')}</h1>
              <p className="mt-1 text-ink-600">{grad ? t('ادخل على رحلتك يا خريج', 'Open your graduate journey') : t('ادخل على صفحة فريقك', 'Open your team page')}</p>
            </div>
            {note && <Alert tone="ok">{note}</Alert>}
            <Field label={t('الرقم الجامعي', 'Student ID')} inputMode="numeric" autoComplete="username" maxLength={9} dir="ltr" value={id} onChange={(e) => setId(digits(e.target.value).slice(0, 9))} required />
            <Field label={t('كلمة المرور', 'Password')} type="password" autoComplete="current-password" value={pw} onChange={(e) => setPw(e.target.value)} required autoFocus={!!id} />
            {err && <Alert tone="warn">{err}</Alert>}
            <Btn disabled={busy}>{busy ? <GradLoader variant="inline" text={t('ندخّلك…', 'Logging in…')} /> : t('دخول', 'Log in')}</Btn>
            <div className="flex items-center justify-between gap-3 text-sm font-semibold">
              <button type="button" onClick={() => { setErr(''); setNote(''); setStep('reset'); }} className="min-h-11 text-brand-700 underline-offset-4 hover:underline">{t('نسيت كلمة المرور؟', 'Forgot password?')}</button>
              <button type="button" onClick={() => { setErr(''); setNote(''); setStep('id'); }} className="min-h-11 text-brand-700 underline-offset-4 hover:underline">{t('ما عندي حساب، إنشاء حساب', 'No account yet, sign up')}</button>
            </div>
          </form>
        )}

        {step === 'reset' && (
          <form noValidate onSubmit={reset} className="space-y-4">
            <div>
              <h1 className="text-2xl font-bold">{t('نسيت كلمة المرور', 'Forgot password')}</h1>
              <p className="mt-1 text-ink-600">{t('اكتب رقمك الجامعي ورقم الجوال المسجّل، ثم اختر كلمة مرور جديدة', 'Enter your ID and the mobile you signed up with, then pick a new password')}</p>
            </div>
            <Field label={t('الرقم الجامعي', 'Student ID')} inputMode="numeric" maxLength={9} dir="ltr" value={id} onChange={(e) => setId(digits(e.target.value).slice(0, 9))} required />
            <Field label={t('رقم الجوال', 'Mobile')} inputMode="tel" dir="ltr" placeholder="05xxxxxxxx" value={rs.phone} onChange={(e) => setRs({ ...rs, phone: e.target.value })} required />
            <Field label={t('كلمة المرور الجديدة', 'New password')} type="password" autoComplete="new-password" value={rs.pw} onChange={(e) => setRs({ ...rs, pw: e.target.value })} required />
            {err && <Alert tone="warn">{err}</Alert>}
            <Btn disabled={busy}>{busy ? <GradLoader variant="inline" text={t('لحظة…', 'One moment…')} /> : t('غيّر كلمة المرور', 'Change password')}</Btn>
            <button type="button" onClick={() => { setErr(''); setStep('login'); }} className="min-h-11 w-full text-sm font-semibold text-brand-700">{t('رجوع لتسجيل الدخول', 'Back to log in')}</button>
          </form>
        )}
      </motion.div>
    </AnimatePresence>
  );
}

function Congrats({ lang, grad, name }: { lang: Lang; grad: boolean; name?: string }) {
  const t = mkT(lang);
  const bits = ['🎉', '🎓', '✨', '🎊', '⭐', '🎉', '✨', '🎊'];
  return (
    <div className="relative overflow-hidden rounded-3xl bg-brand-700 p-6 text-center text-white shadow-lg">
      {bits.map((b, i) => (
        <motion.span key={i} aria-hidden className="absolute text-2xl" style={{ left: `${8 + i * 12}%`, top: '60%' }}
          initial={{ y: 0, opacity: 0 }} animate={{ y: [-10, -90 - (i % 3) * 20], opacity: [0, 1, 0], rotate: (i % 2 ? 1 : -1) * 40 }} transition={{ duration: 1.6, delay: i * 0.08, ease: 'easeOut' }}>{b}</motion.span>
      ))}
      <motion.p initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 220, delay: 0.1 }} className="text-3xl font-bold">
        {grad ? t(`ألف مبروك يا ${name ?? 'خريج'}! 🎓`, `Congratulations, ${name ?? 'graduate'}! 🎓`) : t('أهلاً وسهلاً بالمنظم 👋', 'Welcome aboard, organizer 👋')}
      </motion.p>
      <p className="mt-2 text-white/75">{grad ? t('اسمك موجود في قائمة خريجي الدفعة ٥٧', 'You are on the batch 57 graduates list') : t('رقمك موجود في قائمة منظمي الحفل', 'You are on the ceremony organizers list')}</p>
    </div>
  );
}

/** Four fictional graduates to try, one tap each, plus one ID that is not on the list. */
function DemoGrads({ lang, grads, notOnList, onPick }: { lang: Lang; grads: DemoGrad[]; notOnList: string; onPick: (v: string) => void }) {
  const ar = lang === 'ar';
  return (
    <div className="rounded-2xl bg-sand-100 p-3">
      <p className="mb-2.5 text-xs font-semibold text-ink-600">{ar ? 'جرّب بحساب تجريبي (بيانات وهمية):' : 'Try a demo graduate (fictional data):'}</p>
      <div className="grid gap-2 sm:grid-cols-2">
        {grads.map((g) => (
          <button key={g.id} type="button" onClick={() => onPick(g.id)} className="flex min-h-14 items-center gap-3 rounded-xl bg-card px-3 py-2 text-start ring-1 ring-black/10 hover:ring-brand-600/50">
            <span className="size-10 shrink-0 overflow-hidden rounded-full bg-brand-800"><GradAvatar badge={false} /></span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-bold text-ink-900">{ar ? g.name : nameIn(g.name, lang)}</span>
              <span className="block truncate text-xs text-ink-600">{ar ? g.ar : g.en}</span>
            </span>
          </button>
        ))}
      </div>
      <button type="button" onClick={() => onPick(notOnList)} className="mt-2 min-h-9 text-xs font-semibold text-brand-700 underline underline-offset-2">
        {ar ? 'جرّب رقمًا غير مدرج في القائمة' : 'Try an ID that is not on the list'}
      </button>
    </div>
  );
}

function Demo({ lang, items, onPick }: { lang: Lang; items: [string, string][]; onPick: (v: string) => void }) {
  return (
    <div className="rounded-2xl bg-sand-100 p-3 text-xs text-ink-600">
      <p className="mb-2 font-semibold">{lang === 'ar' ? 'أرقام للتجربة (بيانات وهمية):' : 'Try these (fictional data):'}</p>
      <div className="flex flex-wrap gap-2">{items.map(([v, l]) => (
        <button key={v} type="button" onClick={() => onPick(v)} className="min-h-10 rounded-full bg-card px-3 py-2 ring-1 ring-black/10"><span dir="ltr" className="font-mono">{v}</span> · {l}</button>
      ))}</div>
    </div>
  );
}

/** What we keep and why, said before anyone signs up. */
export function PrivacyNote({ lang }: { lang: Lang }) {
  const ar = lang === 'ar';
  return (
    <details className="mt-3 rounded-2xl bg-card p-3 text-sm text-ink-600 ring-1 ring-black/5">
      <summary className="cursor-pointer font-bold text-ink-900">{ar ? 'خصوصيتك: ما البيانات التي نحفظها؟' : 'Your privacy: what we keep'}</summary>
      <ul className="mt-2 list-disc space-y-1 ps-5">
        <li>{ar ? 'رقمك الجامعي ورقم جوالك، للتحقق من أنك من الدفعة واستعادة حسابك عند نسيان كلمة المرور.' : 'Your student ID and mobile, to check you are in the class and to recover your account.'}</li>
        <li>{ar ? 'تُحفظ كلمة المرور مشفّرة، ولا يمكن لأحد قراءتها بمن فيهم المنظمون.' : 'Your password is stored hashed; nobody can read it, not even organizers.'}</li>
        <li>{ar ? 'تبقى صورتك في البطاقة على جهازك فقط، ولا تُرفع إلى أي مكان.' : 'Your card photo stays on your phone only; it is never uploaded.'}</li>
        <li>{ar ? 'لا نبيع بياناتك ولا نشاركها، وجميع الأسماء والأرقام في هذا النموذج وهمية.' : 'We never sell or share your data. In this prototype all names and numbers are fictional.'}</li>
      </ul>
    </details>
  );
}
