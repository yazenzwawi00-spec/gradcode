'use client';
import { Accessibility, BookOpen, Camera, ChevronLeft, ChevronRight, Cross, Droplet, Landmark, MapPin, ShoppingBasket, ShoppingCart, Toilet, type LucideIcon } from 'lucide-react';

/** Line icons by service id (same family as the rest of the site); the emoji in the data is only a fallback. */
export const SVC_ICON: Record<string, LucideIcon> = { water: Droplet, shop: ShoppingCart, essentials: ShoppingBasket, restroom: Toilet, photo: Camera, booklet: BookOpen, prayer: Landmark, aid: Cross, access: Accessibility };
import { useState } from 'react';
import { num, tx, type Lang, type Text } from '@/lib/i18n';
import type { LiveState } from '@/lib/live';
import type { StadiumDoc } from '@/lib/stadium';
import CrowdMap from '../live/CrowdMap';
import type { PlacesDoc } from '../live/LiveControl';

export interface Service { id: string; icon: string; name: Text; places: string[]; tip?: Text; tips?: Text[] }
export interface ServicesDoc { services: Service[] }

/** A light strip of optional services near the stadium (water, shop, restrooms, photos...). Not steps: nothing to tick. */
export function NearbyStrip({ doc, lang, onOpen }: { doc: ServicesDoc; lang: Lang; onOpen: (id: string) => void }) {
  const ar = lang === 'ar';
  return (
    <section aria-label={ar ? 'خدمات قريبة منك' : 'Nearby services'}>
      <div className="flex items-baseline justify-between px-1">
        <h2 className="text-[15px] font-extrabold">{ar ? 'قريب منك يوم الحفل' : 'Near you on the day'}</h2>
        <span className="text-xs text-ink-600">{ar ? 'اختياري · ليس من الخطوات' : 'Optional · not a step'}</span>
      </div>
      <div className="mt-3 grid grid-cols-3 gap-2.5">
        {doc.services.map((s) => { const Icon = SVC_ICON[s.id] ?? MapPin; return (
          <button key={s.id} onClick={() => onOpen(s.id)}
            className="flex min-h-[88px] flex-col items-center justify-center gap-1.5 rounded-2xl bg-card p-2 text-center shadow-sm ring-1 ring-black/5 transition hover:ring-brand-600 active:scale-[.98]">
            <span className="octa grid size-12 place-items-center bg-brand-50"><Icon className="size-6 text-brand-700" aria-hidden strokeWidth={1.8} /></span>
            <span className="text-xs font-bold leading-tight">{tx(s.name, lang)}</span>
          </button>
        ); })}
      </div>
    </section>
  );
}

/** The services sheet body: pick a service, see its tip(s), the nearest places and the map. */
export function NearbyPanel({ doc, places, stadium, live, lang, start }: { doc: ServicesDoc; places: PlacesDoc; stadium: StadiumDoc; live: LiveState; lang: Lang; start: string }) {
  const ar = lang === 'ar';
  const [id, setId] = useState(start);
  const s = doc.services.find((x) => x.id === id) ?? doc.services[0];
  const Arrow = ar ? ChevronLeft : ChevronRight;
  const near = s.places.map((pid) => places.places.find((p) => p.id === pid)).filter(Boolean).sort((a, b) => a!.walk_min - b!.walk_min);
  const best = near[0];
  return (
    <div className="space-y-4">
      <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4" role="tablist">
        {doc.services.map((x) => (
          <button key={x.id} role="tab" aria-selected={x.id === s.id} onClick={() => setId(x.id)}
            className={`inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-sm font-semibold ring-1 transition ${x.id === s.id ? 'bg-brand-700 text-white ring-brand-700' : 'bg-card ring-black/10'}`}>
            {(() => { const I = SVC_ICON[x.id] ?? MapPin; return <I className="size-4" aria-hidden />; })()}{tx(x.name, lang)}
          </button>
        ))}
      </div>
      {best && (
        <div className="rounded-2xl bg-brand-50 p-4 ring-1 ring-brand-600/20">
          <p className="text-xs font-bold text-brand-700">{ar ? 'الأقرب لك' : 'Closest to you'}</p>
          <p className="mt-1 flex items-center gap-1.5 text-base font-extrabold">{tx(best.name, lang)} <Arrow className="size-4 opacity-40" aria-hidden /> <span className="text-sm font-semibold text-ink-600">{best.type === 'store' ? '🚗' : '🚶'} {num(best.walk_min, lang)} {best.type === 'store' ? (ar ? 'دقائق بالسيارة' : 'min drive') : ar ? 'دقائق سيرًا' : 'min walk'}</span></p>
          {best.note && <p className="mt-0.5 text-sm text-ink-600">{tx(best.note, lang)}</p>}
        </div>
      )}
      {(s.tips ?? (s.tip ? [s.tip] : [])).length > 0 && (
        <ul className="space-y-2">
          {(s.tips ?? [s.tip!]).map((t, k) => <li key={k} className="flex gap-2 text-sm leading-relaxed"><span aria-hidden>💡</span><span>{tx(t, lang)}</span></li>)}
        </ul>
      )}
      <CrowdMap key={s.id} lang={lang} live={live} places={places} stadium={stadium} focus={s.places} />
    </div>
  );
}
