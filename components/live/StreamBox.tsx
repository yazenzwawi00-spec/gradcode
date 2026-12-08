'use client';
import { useEffect, useState } from 'react';
import { RefreshCw, WifiOff } from 'lucide-react';
import { num, type Lang } from '@/lib/i18n';
import { ceremonyPhase, riyadhDay, riyadhTime, CEREMONY_START } from '@/lib/ceremony';

/**
 * The ceremony stream box. This prototype has no real stream, so it never shows a LIVE badge:
 * before the ceremony it says "not available yet", during it says this is a preview, after it says ended.
 * Offline gets its own state with a retry.
 */
export default function StreamBox({ lang, now, start = CEREMONY_START, children }: { lang: Lang; now: Date; start?: string; children?: React.ReactNode }) {
  const L = (a: string, e: string) => (lang === 'ar' ? a : e);
  const [online, setOnline] = useState(true);
  useEffect(() => {
    const on = () => setOnline(navigator.onLine);
    on(); window.addEventListener('online', on); window.addEventListener('offline', on);
    return () => { window.removeEventListener('online', on); window.removeEventListener('offline', on); };
  }, []);
  const phase = ceremonyPhase(now, start);
  const mins = Math.max(0, Math.ceil((Date.parse(start) - now.getTime()) / 60_000));
  const wait = mins > 1440 ? L(`يبدأ بعد ${num(Math.ceil(mins / 1440), lang)} يوم`, `Starts in ${Math.ceil(mins / 1440)} days`)
    : mins > 90 ? L(`يبدأ بعد ${num(Math.ceil(mins / 60), lang)} ساعة`, `Starts in ${Math.ceil(mins / 60)} hours`)
    : L(`يبدأ بعد ${num(mins, lang)} دقيقة`, `Starts in ${mins} minutes`);
  return (
    <div className="relative grid aspect-video place-items-center overflow-hidden rounded-3xl bg-brand-900 text-center text-white shadow-lg">
      <div aria-hidden className="absolute inset-0" style={{ background: 'radial-gradient(60% 50% at 50% 0%, #177782 0%, transparent 70%)' }} />
      <span className="absolute start-3 top-3 rounded-full bg-white/15 px-2.5 py-1 text-xs font-bold ring-1 ring-white/25">{L('معاينة تجريبية', 'Demo preview')}</span>
      <div className="relative px-6" aria-live="polite">
        {!online ? (<>
          <WifiOff className="mx-auto size-8" aria-hidden />
          <p className="mt-2 text-lg font-extrabold">{L('لا يوجد اتصال بالإنترنت', 'You are offline')}</p>
          <p className="text-sm text-white/80">{L('البث يحتاج اتصال. باقي الدليل يشتغل بدونه.', 'The stream needs a connection. The rest of the guide works offline.')}</p>
          <button onClick={() => setOnline(navigator.onLine)} className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-xl bg-white px-4 text-sm font-bold text-brand-900"><RefreshCw className="size-4" aria-hidden />{L('حاول مرة أخرى', 'Try again')}</button>
        </>) : phase === 'live' ? (<>
          <p className="text-lg font-extrabold">{L('بدأ الحفل الآن', 'The ceremony is on now')}</p>
          <p className="mt-1 text-sm text-white/80">{L('هنا يظهر البث الرسمي للجامعة، ولا يتضمن هذا النموذج بثًا حقيقيًا.', 'The official university stream appears here. This prototype has no real stream.')}</p>
        </>) : phase === 'ended' ? (<>
          <p className="text-lg font-extrabold">{L('انتهى البث', 'The stream has ended')}</p>
          <p className="mt-1 text-sm text-white/80">{L('التسجيل ينزل هنا بعد ما تنشره الجامعة.', 'The recording appears here once the university posts it.')}</p>
        </>) : (<>
          <p className="text-lg font-extrabold">{L('البث غير متاح بعد', 'Stream not available yet')}</p>
          <p className="mt-1 text-sm text-white/80">{wait}</p>
          <p className="text-sm text-white/80">{riyadhDay(start, lang)} · {riyadhTime(start, lang)} {L('بتوقيت الرياض', 'Riyadh time')}</p>
        </>)}
      </div>
      {children}
    </div>
  );
}
