export type Lang = 'ar' | 'en';
/** Data text can be a plain string (Arabic, as in the organizers' files) or { ar, en }. */
export type Text = string | { ar: string; en?: string };

export const tx = (v: Text | null | undefined, lang: Lang): string => {
  if (v == null) return '';
  if (typeof v === 'string') return v;
  return (lang === 'en' ? v.en || v.ar : v.ar || v.en) ?? '';
};

const AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';
export const num = (n: number | string, lang: Lang) => (lang === 'ar' ? String(n).replace(/\d/g, (d) => AR_DIGITS[+d]) : String(n));

export const UI = {
  appName: { ar: 'رحلة الخريج', en: 'Graduate Journey' },
  batch: { ar: 'حفل تخرج الدفعة ٥٧', en: 'Batch 57 Graduation' },
  today: { ar: 'اليوم', en: 'Today' },
  next: { ar: 'التالي', en: 'Next' },
  prev: { ar: 'السابق', en: 'Back' },
  backToToday: { ar: 'خطوة اليوم', en: "Today's step" },
  station: { ar: 'الخطوة', en: 'Step' },
  of: { ar: 'من', en: 'of' },
  steps: { ar: 'ماذا أفعل؟', en: 'What to do' },
  bring: { ar: 'أحضر معك', en: 'Bring' },
  nextDeadline: { ar: 'الموعد التالي', en: 'Next deadline' },
  forYou: { ar: 'يخصك أنت', en: 'Just for you' },
  opensIn: { ar: 'تُفتح بعد', en: 'Opens in' },
  days: { ar: 'يوم', en: 'days' },
  open: { ar: 'مفتوحة الآن', en: 'Open now' },
  done: { ar: 'انتهت', en: 'Done' },
  upcoming: { ar: 'قادمة', en: 'Coming up' },
  journeyNotStarted: { ar: 'رحلتك تبدأ قريبًا', en: 'Your journey starts soon' },
  journeyFinished: { ar: 'مبروك! انتهت الرحلة', en: 'Congratulations! The journey is complete' },
  welcomeTitle: { ar: 'مبروك التخرج 🎓', en: 'Congratulations, graduate 🎓' },
  welcomeBody: { ar: 'كل ما تحتاجه ليوم تخرجك في مكان واحد، خطوة بخطوة.', en: 'Everything you need for graduation day, one step at a time.' },
  enterId: { ar: 'رقمك الجامعي أو رقم الخريج', en: 'Your student ID or graduate ID' },
  start: { ar: 'ابدأ رحلتي', en: 'Start my journey' },
  browse: { ar: 'تصفح بدون تسجيل', en: 'Browse without an ID' },
  tryDemo: { ar: 'جرّب بخريج تجريبي', en: 'Try a sample graduate' },
  notFound: { ar: 'ما لقينا هذا الرقم. تأكد منه وحاول مرة أخرى.', en: "We couldn't find that ID. Check it and try again." },
  iAm: { ar: 'أنا', en: 'I am' },
  male: { ar: 'خريج', en: 'Male graduate' },
  female: { ar: 'خريجة', en: 'Female graduate' },
  change: { ar: 'تغيير', en: 'Change' },
  previewDate: { ar: 'وضع العرض: جرّب يومًا آخر', en: 'Demo: try another day' },
  previewing: { ar: 'تعرض الرحلة كما ستبدو يوم', en: 'Showing the journey as on' },
  reset: { ar: 'الرجوع لليوم', en: 'Back to today' },
  share: { ar: 'شارك رحلتي مع أهلي', en: 'Share with my family' },
  copied: { ar: 'تم نسخ الرابط', en: 'Link copied' },
  addCal: { ar: 'أضف إلى التقويم', en: 'Add to calendar' },
  view3d: { ar: 'ثلاثي الأبعاد', en: '3D' },
  view2d: { ar: 'مخطط', en: 'Map' },
  yourSeat: { ar: 'مقعدك', en: 'Your seat' },
  zone: { ar: 'المنطقة', en: 'Zone' },
  row: { ar: 'الصف', en: 'Row' },
  seat: { ar: 'المقعد', en: 'Seat' },
  gate: { ar: 'البوابة', en: 'Gate' },
  gathering: { ar: 'التجمع', en: 'Gathering' },
  playMarch: { ar: 'شاهد مسيرتك', en: 'Play your march' },
  playRoute: { ar: 'شاهد طريقك', en: 'Play your route' },
  marchOrder: { ar: 'ترتيب كليتك في المسيرة', en: 'Your college in the march' },
  before: { ar: 'قبلكم', en: 'Before you' },
  after: { ar: 'بعدكم', en: 'After you' },
  sample: { ar: 'بيانات تجريبية', en: 'Sample data' },
  sampleNote: { ar: 'المواعيد والأسماء تجريبية لأغراض الهاكاثون', en: 'Dates and names are fictional, for the hackathon' },
  stage: { ar: 'المنصة', en: 'Stage' },
  invitesLeft: { ar: 'دعوات لضيوفك', en: 'guest invitations' },
  countdown: { ar: 'على الحفل', en: 'to the ceremony' },
  hours: { ar: 'ساعة', en: 'h' },
  minutes: { ar: 'دقيقة', en: 'min' },
} satisfies Record<string, { ar: string; en: string }>;

export const ui = (k: keyof typeof UI, lang: Lang) => UI[k][lang];
