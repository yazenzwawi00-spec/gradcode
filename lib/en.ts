import type { Lang } from './i18n';

/**
 * English for the organizers' Arabic-only fields (graduate names, places, groups),
 * so the English site has no Arabic left in it. Unknown values fall back to the original.
 */
const WORDS: Record<string, string> = {
  // places and groups in graduates.json
  'مبنى 54': 'Building 54', 'مبنى 60': 'Building 60',
  'بوابة الاستاد ٣ (الشرقية)': 'Stadium gate 3 (East)',
  'مخرج الخريجين': 'Male graduates exit', 'مخرج الخريجات': 'Female graduates exit',
  'مبنى ٦٨، غرفة ١-٠٠٢': 'Building 68, room 1-002', 'مبنى ٦٠، القاعة الرئيسية': 'Building 60, main hall',
  'الخريجون': 'Male graduates', 'الخريجات بكالوريوس': 'Female bachelor graduates', 'الخريجات دراسات عليا': 'Female postgraduates',
  'بكالوريوس': "Bachelor's", 'ماجستير': "Master's", 'دكتوراه': 'PhD', 'ذكر': 'Male', 'أنثى': 'Female',
  'كلية إدارة الأعمال': 'College of Business', 'كلية البترول وعلوم الأرض': 'College of Petroleum & Geosciences',
  'كلية التصميم والبيئة المبنية': 'College of Design & Built Environment', 'كلية الحوسبة والرياضيات': 'College of Computing & Mathematics',
  'كلية الكيمياء والمواد': 'College of Chemicals & Materials', 'كلية الهندسة والفيزياء': 'College of Engineering & Physics',
};
// Fictional demo names: first names and family names.
const NAMES: Record<string, string> = {
  'إبراهيم': 'Ibrahim', 'الجوهرة': 'Aljouhara', 'بندر': 'Bandar', 'تركي': 'Turki', 'جود': 'Joud', 'حصة': 'Hessa', 'خالد': 'Khalid',
  'رهف': 'Rahaf', 'ريان': 'Rayan', 'ريم': 'Reem', 'زياد': 'Ziyad', 'سارة': 'Sarah', 'سعود': 'Saud', 'سلطان': 'Sultan', 'عبدالله': 'Abdullah',
  'علي': 'Ali', 'عمر': 'Omar', 'فاطمة': 'Fatimah', 'فهد': 'Fahad', 'فيصل': 'Faisal', 'لمى': 'Lama', 'ماجد': 'Majed', 'محمد': 'Mohammed',
  'مشعل': 'Mishal', 'مها': 'Maha', 'نواف': 'Nawaf', 'نورة': 'Noura', 'هيا': 'Haya', 'يوسف': 'Yousef', 'سعد': 'Saad',
  'الخالدي': 'Alkhaldi', 'الدوسري': 'Aldosari', 'الزهراني': 'Alzahrani', 'السبيعي': 'Alsubaie', 'الشمري': 'Alshammari', 'الشهري': 'Alshehri',
  'العتيبي': 'Alotaibi', 'العنزي': 'Alanazi', 'الغامدي': 'Alghamdi', 'القحطاني': 'Alqahtani', 'المطيري': 'Almutairi', 'الهاجري': 'Alhajri',
};

/** A value from the data files, in the page language. */
export const en = (v: string, lang: Lang) => (lang === 'en' ? WORDS[v] ?? v : v);
/** A person's name, in the page language (word by word). */
export const nameIn = (name: string, lang: Lang) => (lang === 'en' ? name.split(/\s+/).map((w) => NAMES[w] ?? w).join(' ') : name);
