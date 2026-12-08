'use client';
/**
 * «التقِ بأهلك» on the last step: where the family members who chose to share their location are now, how far and in
 * which direction, and one button that opens Google Maps walking directions to them. No map inside the step (rule):
 * the map is Google's. Family members share from their invite page (GuestInvite → ShareMyLocation).
 */
import { useState } from 'react';
import { MapPin, Navigation } from 'lucide-react';
import { num, type Lang } from '@/lib/i18n';
import { GM } from '@/lib/dayRoute';
import { SAMPLE_FAMILY, bearing, direction, distanceM, type FamilyPos, type Pos } from '@/lib/meet';
import { openUrl } from '@/lib/share';

const ll = (p: Pos) => `${p.lat.toFixed(6)},${p.lng.toFixed(6)}`;

export default function MeetFamily({ lang }: { lang: Lang }) {
  const ar = lang === 'ar';
  const L = (a: string, e: string) => (ar ? a : e);
  const [me, setMe] = useState<Pos | null>(null);
  const [fam, setFam] = useState<FamilyPos[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');

  const find = async () => {
    setBusy(true); setNote('');
    // My position (only on this phone, never sent anywhere).
    const mine = await new Promise<Pos | null>((ok) => {
      if (!navigator.geolocation) return ok(null);
      navigator.geolocation.getCurrentPosition((p) => ok({ lat: p.coords.latitude, lng: p.coords.longitude }), () => ok(null), { enableHighAccuracy: true, timeout: 10000, maximumAge: 15000 });
    });
    setMe(mine);
    if (!mine) setNote(L('لم نتمكن من معرفة موقعك، وستبدأ خرائط Google من موقعك الحالي.', 'We could not get your location; Google Maps will start from where you are.'));
    let list: FamilyPos[] = [];
    try { const r = await fetch('api/meet', { cache: 'no-store' }); if (r.ok) list = (await r.json()).family ?? []; else throw new Error(); }
    catch { list = [SAMPLE_FAMILY]; } // static demo: no server, show a sample position
    setFam(list); setBusy(false);
  };

  const ago = (iso: string) => {
    if (!iso) return L('مثال للعرض', 'sample');
    const m = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60000));
    return m < 1 ? L('الآن', 'just now') : L(`قبل ${num(m, lang)} د`, `${m} min ago`);
  };

  return (
    <section className="mt-4 rounded-2xl bg-card p-3.5 ring-1 ring-black/5" aria-labelledby="meet-h">
      <h3 id="meet-h" className="text-base font-extrabold">{L('التقِ بأهلك', 'Meet your family')}</h3>
      <p className="mt-0.5 text-sm text-ink-600">{L('يظهر هنا من شارك موقعه من أهلك عبر رابط دعوته، ونوجّهك إليه في خرائط Google.', 'Family members who share their location from their invite link appear here; we guide you to them in Google Maps.')}</p>
      {!fam && <button onClick={find} disabled={busy} className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-brand-700 font-bold text-white disabled:opacity-60"><MapPin className="size-5" aria-hidden />{busy ? L('جارٍ البحث…', 'Finding…') : L('أين أهلي؟', 'Where is my family?')}</button>}
      {note && <p className="mt-2 text-sm text-ink-600">{note}</p>}
      {fam && fam.length === 0 && <p className="mt-3 rounded-xl bg-sand-50 p-3 text-sm ring-1 ring-black/5">{L('لم يشارك أحد من أهلك موقعه بعد. اطلب منهم فتح رابط الدعوة والضغط على «شارك موقعي».', 'No one has shared yet. Ask them to open their invite link and tap “Share my location”.')}</p>}
      {fam && fam.length > 0 && (
        <ul className="mt-3 space-y-2">
          {fam.map((f) => {
            const d = me ? distanceM(me, f) : null;
            return (
              <li key={f.guest} className="rounded-xl bg-sand-50 p-3 ring-1 ring-black/5">
                <p className="font-bold">{f.sample ? L(f.name, 'Your family (sample)') : f.name}</p>
                <p className="mt-0.5 text-sm text-ink-600">
                  {d !== null ? L(`على بُعد ${num(Math.round(d / 10) * 10, lang)} م باتجاه ${direction(bearing(me!, f), true)}`, `${Math.round(d / 10) * 10} m to the ${direction(bearing(me!, f), false)}`) : L('قرب بوابة الاستاد ١ (الغربية)', 'Near Stadium Gate 1 (West)')}
                  {' · '}{L('آخر تحديث: ', 'Updated: ')}{ago(f.updated_at)}
                </p>
                <button onClick={() => openUrl(GM(ll(f), { from: me ? ll(me) : undefined, mode: 'walking' }))} className="mt-2 flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-gold-500 text-sm font-extrabold text-brand-900"><Navigation className="size-4" aria-hidden />{L('وجّهني لأهلي', 'Take me to them')}</button>
              </li>
            );
          })}
        </ul>
      )}
      {fam && <button onClick={find} className="mt-2 min-h-10 w-full rounded-xl text-sm font-bold text-brand-700">{L('حدّث المواقع', 'Refresh')}</button>}
      <p className="mt-2 text-xs text-ink-600">{L('موقعك لا يُرسل إلى أحد. مشاركة أهلك اختيارية، ويراها أنت فقط، وتتوقف تلقائيًا بعد ليلة الحفل.', 'Your location is not sent anywhere. Family sharing is opt-in, only you see it, and it stops by itself after the ceremony night.')}</p>
    </section>
  );
}
