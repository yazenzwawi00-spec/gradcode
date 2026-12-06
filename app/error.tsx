'use client';

/** Any unexpected crash: a calm message and a way back instead of a blank page. */
export default function Error({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="grid min-h-dvh place-items-center bg-brand-900 p-6 text-center text-white">
      <div className="max-w-sm">
        <p className="text-6xl">🛠️</p>
        <h1 className="mt-4 text-2xl font-bold">صار خطأ غير متوقع</h1>
        <p className="mt-1 text-white/75">Something went wrong</p>
        <p className="mt-3 text-sm text-white/75">بياناتك محفوظة. جرّب مرة ثانية، وإذا تكرر ارجع للرئيسية.</p>
        <div className="mt-6 flex justify-center gap-2">
          <button onClick={reset} className="h-12 rounded-2xl bg-gold-500 px-6 font-bold text-brand-900">جرّب مرة ثانية · Retry</button>
          <a href="/" className="inline-flex h-12 items-center rounded-2xl bg-white/10 px-5 font-semibold ring-1 ring-white/20">الرئيسية</a>
        </div>
      </div>
    </main>
  );
}
