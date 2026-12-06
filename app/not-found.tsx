import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="grid min-h-dvh place-items-center bg-brand-900 p-6 text-center text-white">
      <div className="max-w-sm">
        <p className="text-6xl">🧭</p>
        <h1 className="mt-4 text-2xl font-bold">الصفحة غير موجودة</h1>
        <p className="mt-1 text-white/75">Page not found</p>
        <p className="mt-3 text-sm text-white/75">يمكن الرابط قديم أو فيه خطأ. ارجع للصفحة الرئيسية وكمّل من هناك.</p>
        <Link href="/" className="mt-6 inline-flex h-12 items-center rounded-2xl bg-gold-500 px-6 font-bold text-brand-900">الصفحة الرئيسية · Home</Link>
      </div>
    </main>
  );
}
