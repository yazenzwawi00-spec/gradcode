'use client';
import { Database, FileJson, Gauge, Layers, Radio, ShieldCheck, Smartphone, TestTube2 } from 'lucide-react';
import type { Lang } from '@/lib/i18n';

/** For judges: what we built, how it is built, and how organizers change content without code. */
export default function About({ lang }: { lang: Lang }) {
  const ar = lang === 'ar';
  const cards = [
    { Icon: Layers, t: ar ? 'المعمارية' : 'Architecture', b: ar ? 'تطبيق Next.js واحد (واجهة + API) مع PostgreSQL. الاستاد ثلاثي الأبعاد بـ Three.js، وبديل ثنائي الأبعاد خفيف للأجهزة الأقل قدرة يُفعّل تلقائيًا.' : 'One Next.js app (UI + API) with PostgreSQL. 3D stadium in Three.js, with a light 2D fallback switched on automatically for weak phones.' },
    { Icon: FileJson, t: ar ? 'المحتوى من ملفات JSON' : 'Content from JSON files', b: ar ? 'المحطات والخريجون والكليات والاستاد والفرق ودليل الزوار كلها في مجلد data. غيّر تاريخ في stations.json ويتحدث الموقع فوراً بدون أي كود.' : 'Stations, graduates, colleges, stadium, teams and the visitor guide live in /data. Change a date in stations.json and the site updates at once, no code.' },
    { Icon: Gauge, t: ar ? 'المحطة حسب اليوم' : 'Today’s station', b: ar ? 'تبدأ الرحلة بالخطوة التي يقع تاريخ اليوم ضمن فترتها (بتوقيت الرياض). جرّب «معاينة يوم آخر» أسفل صفحة الخريج.' : 'The journey opens on the station whose window contains today (Riyadh time). Try “preview another day” at the bottom of the graduate page.' },
    { Icon: Radio, t: ar ? 'التحديث المباشر' : 'Live updates', b: ar ? 'لوحة المنظم تغيّر حالة واحدة في قاعدة البيانات، وكل الشاشات تقرأها كل ٤ ثوانٍ (وفوراً بين تبويبات نفس الجهاز).' : 'The organizer panel changes one shared state row; every screen reads it every 4 seconds (instantly between tabs on one device).' },
    { Icon: ShieldCheck, t: ar ? 'الأمان والقواعد' : 'Security and rules', b: ar ? 'كلمات المرور مشفرة بـ scrypt، الجلسات بكوكيز httpOnly، ورموز التذاكر عشوائية ٢٥٦ بت. القواعد المهمة داخل قاعدة البيانات نفسها: حساب واحد لكل رقم، والتذكرة تُمسح مرة واحدة حتى لو مسحتها بوابتان في اللحظة نفسها.' : 'scrypt passwords, httpOnly session cookies, 256-bit random ticket tokens. Key rules live in the database: one account per ID, a ticket scans once even if two gates scan it at the same moment.' },
    { Icon: TestTube2, t: ar ? 'الاختبارات' : 'Tests', b: ar ? 'أكثر من ٣٥ اختبار آلي على قاعدة بيانات حقيقية: التسجيل، تسجيل الدخول، الفرق، الحالة المباشرة، ترتيب المسيرة، المسح المتزامن.' : '35+ automated tests on a real database: sign-up, login, teams, live state, march order, concurrent scans.' },
    { Icon: Smartphone, t: ar ? 'الجوال أولاً' : 'Mobile first', b: ar ? 'مصمم للجوال، ويدعم العربية والإنجليزية، والوضع الليلي، وتقليل الحركة، ويعمل دون إنترنت بعد أول فتح.' : 'Built for phones, Arabic and English, night mode, reduced motion, and works offline after the first visit.' },
    { Icon: Database, t: ar ? 'البيانات' : 'Data', b: ar ? 'كل الأسماء والأرقام في العرض وهمية. البوابات والمواقف وترتيب الكليات من دليل المسار التقني.' : 'All names and numbers in the demo are fictional. Gates, lots and college order come from the track guide.' },
  ];
  return (
    <div className="space-y-4">
      <div className="rounded-3xl bg-brand-900 p-5 text-white">
        <p className="text-sm text-gold-400">GradCode · {ar ? 'مسار رحلة الخريج الرقمية' : 'Digital graduate journey track'}</p>
        <h1 className="mt-1 text-2xl font-bold">{ar ? 'رفيق حفل التخرج' : 'Graduation companion'}</h1>
        <p className="mt-2 text-white/75">{ar ? 'رحلة الخريج في ١٢ خطوة مع استاد ثلاثي الأبعاد، ودليل للأهالي وضيوف الشرف، ولوحة مباشرة للمنظمين.' : 'An 11-station graduate journey with a 3D stadium, guides for families and guests of honor, and a live panel for organizers.'}</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {cards.map(({ Icon, t, b }) => (
          <div key={t} className="rounded-2xl bg-card p-4 shadow-sm ring-1 ring-black/5">
            <div className="mb-2 flex items-center gap-2"><span className="grid size-9 place-items-center rounded-xl bg-brand-50 text-brand-700"><Icon className="size-5" /></span><h2 className="font-bold">{t}</h2></div>
            <p className="text-sm leading-relaxed text-ink-600">{b}</p>
          </div>
        ))}
      </div>
      <div className="rounded-2xl bg-gold-100 p-4 text-sm">
        <p className="font-bold">{ar ? 'جرّب بنفسك' : 'Try it'}</p>
        <ul className="mt-1 list-disc space-y-1 ps-5">
          <li>{ar ? 'خريج: ' : 'Graduate: '}<span dir="ltr" className="font-mono">202173578</span></li>
          <li>{ar ? 'منظم (فريق البوابات): ' : 'Organizer (gate team): '}<span dir="ltr" className="font-mono">202254321</span></li>
          <li>{ar ? 'افتح الموقع في جهازين: منظم وزائر، وغيّر من لوحة "مباشر".' : 'Open two screens, organizer and visitor, and change things from the Live tab.'}</li>
        </ul>
      </div>
    </div>
  );
}
