import type { Lang } from './i18n';

/** Every server error code → a clear message and what to do next, in Arabic and English. */
const M: Record<string, [string, string, string, string]> = {
  //            Arabic message                                  Arabic fix                                   English message                         English fix
  OFFLINE: ['ما فيه اتصال بالإنترنت', 'تأكد من الشبكة وجرّب مرة ثانية', 'No internet connection', 'Check your connection and try again'],
  BAD_ID: ['الرقم الجامعي غير صحيح', 'اكتب ٩ أرقام تبدأ بـ ٢ ثم سنة دخولك، مثل 202180810', 'That student ID is not valid', 'Use 9 digits: 2, then your entry year, e.g. 202180810'],
  BAD_PHONE: ['رقم الجوال غير صحيح', 'اكتبه بهذا الشكل: 05xxxxxxxx', 'That mobile number is not valid', 'Write it like 05xxxxxxxx'],
  WEAK_PASSWORD: ['كلمة المرور قصيرة', 'استخدم ٨ خانات أو أكثر', 'Password is too short', 'Use 8 characters or more'],
  NAME_REQUIRED: ['الاسم ناقص', 'اكتب اسمك الأول واسم العائلة', 'Name is missing', 'Enter your first and last name'],
  BAD_TEAM: ['ما اخترت فريقك', 'اختر واحد من الفرق تحت', 'No team chosen', 'Pick one of the teams below'],
  NOT_ELIGIBLE: ['رقمك مو موجود في القائمة', 'تأكد من الرقم أو راجع الجهة المسؤولة', 'Your ID is not on the list', 'Check the number or contact the organizers'],
  ACCOUNT_EXISTS: ['عندك حساب من قبل', 'سجّل دخولك بالرقم الجامعي وكلمة المرور', 'You already have an account', 'Log in with your ID and password'],
  BAD_LOGIN: ['الرقم الجامعي أو كلمة المرور غير صحيحة', 'تأكد منها، أو اضغط «نسيت كلمة المرور؟» تحتها', 'Wrong ID or password', 'Check them, or tap "Forgot password?" below'],
  BAD_RESET: ['رقم الجوال ما يطابق الحساب', 'اكتب نفس الجوال اللي سجلت فيه، أو أنشئ حساب جديد إذا ما عندك', 'That mobile does not match the account', 'Use the mobile you signed up with, or sign up if you have no account'],
  RATE_LIMITED: ['محاولات كثيرة ورا بعض', 'انتظر دقيقة وجرّب مرة ثانية', 'Too many tries', 'Wait a minute and try again'],
  UNAUTHENTICATED: ['انتهت جلستك', 'سجّل دخولك مرة ثانية', 'Your session ended', 'Please log in again'],
  FORBIDDEN: ['هذي الخاصية مو متاحة لحسابك', 'ارجع للصفحة الرئيسية واختر صفتك الصحيحة', 'Not available for your account', 'Go home and choose your role'],
  NOT_FOUND: ['ما لقينا اللي تدور عليه', 'تأكد من الرابط أو الرقم', 'We could not find that', 'Check the link or number'],
  INTERNAL: ['صار خطأ عندنا', 'جرّب بعد شوي، وإذا تكرر بلّغ المنظمين', 'Something went wrong on our side', 'Try again shortly'],
};

export function friendly(code: string | undefined, lang: Lang): { message: string; fix: string } {
  const m = M[code ?? 'INTERNAL'] ?? M.INTERNAL;
  return lang === 'ar' ? { message: m[0], fix: m[1] } : { message: m[2], fix: m[3] };
}
