'use client';
/**
 * On a family member's invite page: «شارك موقعي» lets them share their live location with their graduate only, so the
 * graduate can find them after the ceremony. Opt-in with a clear note, stoppable at any time, and the server stops
 * accepting it after the ceremony night. Updates at most every 20 seconds while the page is open.
 */
import { useEffect, useRef, useState } from 'react';
import { MapPin } from 'lucide-react';
import type { Lang } from '@/lib/i18n';

export default function ShareMyLocation({ g, first, lang }: { g: string; first: string; lang: Lang }) {
  const ar = lang === 'ar';
  const L = (a: string, e: string) => (ar ? a : e);
  const [ask, setAsk] = useState(false);
  const [state, setState] = useState<'off' | 'on' | 'demo' | 'denied'>('off');
  const [at, setAt] = useState<Date | null>(null);
  const watch = useRef<number | null>(null);
  const last = useRef(0);
  const who = useRef({ guest: 'guest', name: L('ضيف', 'Guest') });
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    who.current = { guest: (q.get('t') || 'guest').slice(0, 30), name: (q.get('n') || L('ضيف', 'Guest')).slice(0, 40) };
    return () => { if (watch.current !== null) navigator.geolocation?.clearWatch(watch.current); };
  }, []);

  const start = () => {
    setAsk(false);
    if (!navigator.geolocation) { setState('denied'); return; }
    watch.current = navigator.geolocation.watchPosition(async (p) => {
      if (Date.now() - last.current < 20000) return; last.current = Date.now();
      try {
        const r = await fetch('api/meet', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ g, ...who.current, lat: p.coords.latitude, lng: p.coords.longitude, acc: p.coords.accuracy }) });
        setState(r.ok ? 'on' : 'demo');
      } catch { setState('demo'); }
      setAt(new Date());
    }, () => setState('denied'), { enableHighAccuracy: true, maximumAge: 15000 });
  };
  const stop = async () => {
    if (watch.current !== null) navigator.geolocation.clearWatch(watch.current); watch.current = null; setState('off'); setAt(null);
    try { await fetch(`api/meet?g=${encodeURIComponent(g)}&guest=${encodeURIComponent(who.current.guest)}`, { method: 'DELETE' }); } catch { /* offline */ }
  };
  const time = at ? new Intl.DateTimeFormat(ar ? 'ar-SA-u-nu-arab' : 'en-GB', { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Riyadh' }).format(at) : '';

  return (
    <section className="mt-3 rounded-2xl bg-card p-4 shadow-sm ring-1 ring-black/5" aria-labelledby="share-h">
      <h2 id="share-h" className="flex items-center gap-2 text-lg font-extrabold"><MapPin className="size-5 text-brand-700" aria-hidden />{L(`بعد الحفل: ساعد ${first} في الوصول إليك`, `After the ceremony: help ${first} find you`)}</h2>
      {state === 'off' && !ask && <button onClick={() => setAsk(true)} className="mt-3 min-h-12 w-full rounded-2xl bg-brand-700 font-bold text-white">{L('شارك موقعي', 'Share my location')}</button>}
      {ask && (
        <div className="mt-3 rounded-xl bg-sand-50 p-3 text-sm ring-1 ring-black/10">
          <p>{L(`يرى موقعك ${first} فقط، ويتحدّث كل ٢٠ ثانية ما دامت هذه الصفحة مفتوحة، وتتوقف المشاركة تلقائيًا بعد ليلة الحفل. يمكنك إيقافها في أي وقت.`, `Only ${first} sees your location. It updates every 20 seconds while this page is open and stops by itself after the ceremony night. You can stop it at any time.`)}</p>
          <div className="mt-2 flex gap-2">
            <button onClick={start} className="min-h-11 flex-1 rounded-xl bg-brand-700 font-bold text-white">{L('موافق، شارك', 'OK, share')}</button>
            <button onClick={() => setAsk(false)} className="min-h-11 rounded-xl px-4 font-semibold ring-1 ring-black/10">{L('ليس الآن', 'Not now')}</button>
          </div>
        </div>
      )}
      {(state === 'on' || state === 'demo') && (
        <div className="mt-3">
          <p className="text-sm font-bold text-emerald-800">● {L(`تُشارك موقعك مع ${first} الآن`, `Sharing with ${first} now`)}{time && <span className="font-normal text-ink-600"> · {L('آخر تحديث ', 'updated ')}{time}</span>}</p>
          {state === 'demo' && <p className="mt-1 text-xs text-ink-600">{L('معاينة: لا يوجد خادم هنا، فلا يُرسل الموقع.', 'Preview: no server here, so nothing is sent.')}</p>}
          <button onClick={stop} className="mt-2 min-h-11 w-full rounded-xl font-bold ring-1 ring-black/10">{L('أوقف المشاركة', 'Stop sharing')}</button>
        </div>
      )}
      {state === 'denied' && <p className="mt-3 text-sm text-ink-600">{L('لم يُسمح بالوصول إلى الموقع. يمكنك تفعيله من إعدادات المتصفح ثم المحاولة مرة أخرى.', 'Location access was not allowed. Turn it on in your browser settings and try again.')}</p>}
      {state === 'off' && !ask && <p className="mt-2 text-xs text-ink-600">{L(`اختياري. يصل ${first} إليك بخرائط Google دون اتصالات ولا بحث في الزحام.`, `Optional. ${first} reaches you with Google Maps, no calls or searching the crowd.`)}</p>}
    </section>
  );
}
