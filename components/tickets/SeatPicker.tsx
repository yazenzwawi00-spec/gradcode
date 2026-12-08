'use client';
/**
 * Book family seats like a football match: pick a block on the stadium, then seats next to each other.
 * Seats are held for a few minutes while you choose; after "confirm" each ticket carries block, row, seat, gate and exit wave.
 * PLACEHOLDER plan (data/seats.json) and simulated taken seats, until the organizers' real stands data arrives.
 */
import { AnimatePresence, motion } from 'motion/react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import seatsDoc from '@/data/seats.json';
import { num, type Lang } from '@/lib/i18n';
import type { Grad } from '@/lib/personalize';
import { sfx } from '@/lib/sound';
import { TICKETS, buyUntilText, clockText, openWaves, seatsOpen, seatsOpenText, waveAt } from '@/lib/tickets';

/** One stand section from the maps team's seating plan (data/seats.json, estimated capacities; organizers to confirm). */
export interface Section { id: string; stand: string; ar: string; rows: number; seatsPerRow: number; poly: number[][]; gate: string; gateAr: string; bookable: boolean; reservedRows?: number[]; accessibleRows: number[]; colleges: string[]; exitWave: number | null }
interface College { ar: string; exitWave: number; meetingPoint: string; busStop: number; preferredSections: string[] }
export interface Booking { section: string; row: string; seats: number[]; gate: string; exit_wave: number; meeting: string; bus: number; at: string; zone?: string }
/** Exit zone of a stand (A leaves first, then B, then C): the same order the stands open in, closest to the stage first. */
export const exitZone = (section: string) => 'ABC'[Math.min(2, WAVE_OF(section))] ?? 'C';
let WAVE_OF: (id: string) => number = () => 2;
const DOC = seatsDoc as unknown as { sections: Section[]; colleges: Record<string, College>; busStops: Record<string, string> };
const HOLD = 10;

/** Which college group a graduate's family books with (the plan's college ids). */
export function familyGroup(g: Grad): string {
  if (g.female) return /ماجستير|دكتوراه|master|phd/i.test(`${g.degree} ${g.degree_en ?? ''}`) ? 'ffg' : 'ffb';
  const hit = Object.entries(DOC.colleges).find(([id, c]) => !id.startsWith('f') && g.college.includes(c.ar));
  return hit?.[0] ?? 'cep';
}

export const readBooking = (): Booking | null => { try { const b = JSON.parse(localStorage.getItem('gc-seats') ?? 'null'); return b && b.meeting ? b : null; } catch { return null; } };

/** Simulated: about half the seats are already booked, the same every time (so the demo is repeatable). */
function taken(sec: string, r: number, s: number) {
  let h = 0; for (const c of `${sec}${r}-${s}`) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return (h % 100) < 58 - (r % 5) * 5;
}
const blocked = (x: Section, r: number, access: boolean) => (x.reservedRows ?? []).includes(r + 1) || (x.accessibleRows.includes(r + 1) && !access);
const freeIn = (x: Section) => { let n = 0; for (let r = 0; r < x.rows; r++) for (let s = 1; s <= x.seatsPerRow; s++) if (!taken(x.id, r, s) && !blocked(x, r, false)) n++; return n; };
const gateNo = (g: string) => g.replace(/\D/g, '');

/** Stands open in batches, closest to the stage first (the stage is on the west side of the plan), so the stadium fills in order. */
const STAGE = [490, 445];
const WAVE: Record<string, number> = (() => {
  const book = DOC.sections.filter((x) => x.bookable).map((x) => ({ id: x.id, d: Math.hypot(x.poly.reduce((a, p) => a + p[0], 0) / x.poly.length - STAGE[0], x.poly.reduce((a, p) => a + p[1], 0) / x.poly.length - STAGE[1]) }))
    .sort((a, b) => a.d - b.d);
  return Object.fromEntries(book.map((x, k) => [x.id, Math.floor((k * TICKETS.waves) / book.length)]));
})();
WAVE_OF = (id) => WAVE[id] ?? 2;

export default function SeatPicker({ count, lang, grad, onClose, onBooked, access = false, now = new Date() }: { count: number; lang: Lang; grad: Grad; onClose: () => void; onBooked: (b: Booking) => void; access?: boolean; now?: Date }) {
  const ar = lang === 'ar';
  const L = (a: string, e: string) => (ar ? a : e);
  const [sec, setSec] = useState<Section | null>(null);
  const [pick, setPick] = useState<{ r: number; seats: number[] } | null>(null);
  const [msg, setMsg] = useState('');
  const [left, setLeft] = useState(HOLD * 60);
  const group = familyGroup(grad); const col = DOC.colleges[group];
  useEffect(() => { if (!pick) return; setLeft(HOLD * 60); const t = setInterval(() => setLeft((v) => { if (v <= 1) { setPick(null); return 0; } return v - 1; }), 1000); return () => clearInterval(t); }, [pick]);
  const free = useMemo(() => Object.fromEntries(DOC.sections.map((x) => [x.id, freeIn(x)])), []);
  const waves = openWaves(now);
  const isOpen = (x: Section) => x.bookable && WAVE[x.id] < waves;

  /** Tap a seat: take it and the next free ones beside it in the same row, so the family sits together. */
  const tap = (r: number, s: number) => {
    if (!sec || taken(sec.id, r, s) || blocked(sec, r, access)) return;
    const run = (from: number, dir: 1 | -1) => { const out: number[] = []; for (let k = from; k >= 1 && k <= sec.seatsPerRow && out.length < count; k += dir) { if (taken(sec.id, r, k)) break; out.push(k); } return out; };
    let seats = run(s, 1);
    if (seats.length < count) seats = [...run(s - 1, -1).slice(0, count - seats.length).reverse(), ...seats];
    if (seats.length < count) { sfx.nope(); setMsg(L(`لا تتوفر ${num(count, lang)} مقاعد متجاورة هنا. جرّب مقعدًا آخر.`, `No ${count} free seats together here. Try another seat.`)); return; }
    sfx.tick(); setMsg(''); setPick({ r, seats: seats.sort((a, b) => a - b) });
  };
  const confirm = () => {
    if (!sec || !pick) return;
    const b: Booking = { section: sec.id, row: String(pick.r + 1), seats: pick.seats, gate: gateNo(sec.gate), exit_wave: col.exitWave, meeting: col.meetingPoint, bus: col.busStop, at: new Date().toISOString(), zone: exitZone(sec.id) };
    try { localStorage.setItem('gc-seats', JSON.stringify(b)); } catch { /* blocked */ }
    sfx.done(); onBooked(b);
  };

  return (
    <motion.div role="dialog" aria-modal="true" aria-label={L('احجز مقاعد أهلك', 'Book your family’s seats')} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      className="fixed inset-0 z-[78] flex flex-col bg-sand-50">
      <header className="flex items-center gap-2 border-b border-black/5 px-4 py-3">
        {sec ? <button onClick={() => { setSec(null); setPick(null); setMsg(''); }} aria-label={L('رجوع', 'Back')} className="grid size-10 place-items-center rounded-full bg-card ring-1 ring-black/5">{ar ? <ChevronRight className="size-5" /> : <ChevronLeft className="size-5" />}</button> : null}
        <div className="flex-1">
          <p className="text-lg font-extrabold leading-tight">{sec ? L(`مربع ${sec.id}`, `Block ${sec.id}`) : L('احجز مقاعد أهلك', 'Book your family’s seats')}</p>
          <p className="text-xs text-ink-600">{L(`${count === 2 ? 'مقعدان متجاوران' : num(count, lang) + ' مقاعد متجاورة'} · على غرار حجز مقاعد المباريات`, `${count} seats together · like booking a match`)}</p>
        </div>
        <button onClick={onClose} aria-label={L('إغلاق', 'Close')} className="grid size-10 place-items-center rounded-full bg-card ring-1 ring-black/5"><X className="size-5" /></button>
      </header>
      <div className="mx-auto w-full max-w-lg flex-1 overflow-y-auto overscroll-contain px-4 pb-36 pt-4">
        <AnimatePresence mode="wait">
          {!seatsOpen(now) ? (
            <motion.div key="wait" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-center">
              <p className="text-5xl" aria-hidden>🗓️</p>
              <h2 className="mt-3 text-xl font-extrabold">{L('لم يبدأ حجز المقاعد بعد', 'Seat booking has not started yet')}</h2>
              <p className="mt-1 text-base text-ink-600">{L(`يبدأ ${seatsOpenText(lang)}`, `Opens ${seatsOpenText(lang)}`)}</p>
              <ol className="mx-auto mt-5 max-w-sm space-y-2 text-start text-sm">
                <li className="rounded-2xl bg-card p-3 ring-1 ring-black/5"><b>١.</b> {L(`شراء التذاكر الإضافية من المتجر حتى ${buyUntilText(lang)}.`, `Buy extra tickets in the store until ${buyUntilText(lang)}.`)}</li>
                <li className="rounded-2xl bg-card p-3 ring-1 ring-black/5"><b>٢.</b> {L(`بعدها يُفتح حجز المقاعد على ${num(TICKETS.waves, lang)} دفعات، كل دفعة بعد ساعة من التي قبلها، بدءًا بالمدرجات الأقرب إلى المنصة.`, `Then seat booking opens in ${TICKETS.waves} batches an hour apart, starting with the stands closest to the stage.`)}</li>
              </ol>
            </motion.div>
          ) : !sec ? (
            <motion.div key="map" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <p className="text-sm text-ink-600">{L('١. اختر المربع الذي تودّ الجلوس فيه. الرقم = عدد المقاعد المتاحة.', '1. Pick a block. The number is how many seats are free.')}</p>
              <p className="mt-1 text-xs font-semibold text-brand-700">{L(`أقسام أهل خريجي ${col.ar} باللون الأخضر الغامق`, `Sections for ${col.ar} families are dark green`)}</p>
              {/* The stadium from above (north at the top): the field in the middle, stands around it. */}
              <svg viewBox="40 -30 1490 940" className="mt-2 w-full rounded-3xl bg-card ring-1 ring-black/5" direction="ltr" role="group" aria-label={L('خريطة المدرجات', 'Stands map')}>
                <rect x="458" y="150" width="660" height="585" rx="60" fill="#0f7a43" opacity=".9" />
                <text x="788" y="450" textAnchor="middle" fill="#fff" fontSize="34" fontWeight="700">{L('أرض الملعب · الخريجين', 'Field · graduates')}</text>
                <rect x="470" y="330" width="40" height="230" rx="8" fill="#f0ba4f" />
                <text x="490" y="445" textAnchor="middle" fontSize="22" fontWeight="700" fill="#08363a" transform="rotate(-90 490 445)">{L('المنصة', 'Stage')}</text>
                {DOC.sections.map((x) => {
                  const pref = col.preferredSections.includes(x.id), cx = x.poly.reduce((a, p) => a + p[0], 0) / x.poly.length, cy = x.poly.reduce((a, p) => a + p[1], 0) / x.poly.length;
                  const open = isOpen(x);
                  const fill = !x.bookable ? '#d6d3cc' : !open ? '#ece7dc' : pref ? '#115f66' : '#bfe3cd';
                  return (
                    <g key={x.id} role="button" tabIndex={open ? 0 : -1} aria-disabled={!open} aria-label={open ? L(`مربع ${x.id}، ${free[x.id]} مقعدًا متاحًا`, `Block ${x.id}, ${free[x.id]} free`) : x.bookable ? L(`مربع ${x.id} يُفتح الساعة ${clockText(waveAt(WAVE[x.id]), lang)}`, `Block ${x.id} opens at ${clockText(waveAt(WAVE[x.id]), lang)}`) : L(`${x.id} غير متاح للحجز`, `${x.id} not bookable`)}
                      onClick={() => { if (open) { sfx.tick(); setSec(x); } else if (x.bookable) { sfx.nope(); setMsg(L(`هذا المربع يُفتح الساعة ${clockText(waveAt(WAVE[x.id]), lang)}.`, `This block opens at ${clockText(waveAt(WAVE[x.id]), lang)}.`)); } }} onKeyDown={(e) => { if (open && (e.key === 'Enter' || e.key === ' ')) setSec(x); }} className={x.bookable ? 'cursor-pointer' : ''}>
                      <polygon points={x.poly.map((p) => p.join(',')).join(' ')} fill={fill} stroke="#fff" strokeWidth="6" />
                      <text x={cx} y={cy - 4} textAnchor="middle" fontSize="30" fontWeight="800" fill={pref ? '#fff' : '#0b2a1c'}>{x.id}</text>
                      {open && <text x={cx} y={cy + 28} textAnchor="middle" fontSize="20" fill={pref ? '#fff' : '#33413a'}>{num(free[x.id], lang)}</text>}
                      {x.bookable && !open && <text x={cx} y={cy + 28} textAnchor="middle" fontSize="20" fill="#5b5b5b">🔒 {clockText(waveAt(WAVE[x.id]), lang)}</text>}
                    </g>
                  );
                })}
              </svg>
              {msg && <p role="alert" className="mt-2 text-sm font-semibold text-[#a3261b]">{msg}</p>}
              <p className="mt-2 rounded-2xl bg-card p-2.5 text-sm ring-1 ring-black/5">{waves < TICKETS.waves ? L(`المفتوح الآن: الدفعة ${num(waves, lang)} من ${num(TICKETS.waves, lang)}. الدفعة التالية الساعة ${clockText(waveAt(waves), lang)}.`, `Open now: batch ${waves} of ${TICKETS.waves}. Next batch at ${clockText(waveAt(waves), lang)}.`) : L('جميع المربعات متاحة الآن.', 'All blocks are open now.')}</p>
              <ul className="mt-3 space-y-1 text-xs text-ink-600">
                <li>• {L('الرقم أسفل كل مربع = عدد المقاعد المتاحة.', 'The number under each block = free seats.')}</li>
                <li>• {L('المدرج الغربي خلف المنصة غير متاح للحجز.', 'The west stand behind the stage is not bookable.')}</li>
                <li>• {L(`بعد الحفل: دفعة انصرافكم ${num(col.exitWave, lang)}، وتلتقون بخريجكم عند الحرف «${col.meetingPoint}»، وتنطلق حافلتكم من نقطة الملعب ${num(col.busStop, lang)}.`, `After the ceremony: your wave is ${col.exitWave}, meet your graduate at letter “${col.meetingPoint}”, bus from stadium stop ${col.busStop}.`)}</li>
              </ul>
              <p className="mt-3 rounded-2xl bg-gold-100 p-3 text-xs leading-relaxed">{L('السعات تقديرية والمقاعد المحجوزة تجريبية حتى يعتمدها المنظمون.', 'Capacities are estimates and taken seats are simulated until the organizers confirm.')}</p>
            </motion.div>
          ) : (
            <motion.div key="seats" initial={{ opacity: 0, x: ar ? -20 : 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }}>
              <p className="text-sm text-ink-600">{L(`٢. اضغط أي مقعد متاح، وسنختار لك ${num(count, lang)} مقاعد متجاورة في الصف نفسه.`, `2. Tap any free seat and we pick ${count} seats together in that row.`)}</p>
              <div className="mt-2 flex items-center gap-3 text-xs text-ink-600">
                <span className="inline-flex items-center gap-1"><i className="size-3 rounded bg-brand-100 ring-1 ring-brand-600/40" />{L('متاح', 'Free')}</span>
                <span className="inline-flex items-center gap-1"><i className="size-3 rounded bg-ink-400/40" />{L('محجوز', 'Taken')}</span>
                <span className="inline-flex items-center gap-1"><i className="size-3 rounded bg-gold-500" />{L('اختيارك', 'Yours')}</span>
              </div>
              <p className="mt-3 rounded-t-xl bg-brand-800 py-1 text-center text-xs font-bold text-white">{L('الصف ١ = الأقرب للملعب', 'Row 1 = closest to the field')}{(sec.reservedRows ?? []).length ? L(' · الصفوف ١-٦ لكبار الضيوف', ' · rows 1-6 for VIP guests') : ''}</p>
              <div className="overflow-x-auto rounded-b-2xl bg-card p-2 ring-1 ring-black/5" dir="ltr">
                <table className="mx-auto border-separate border-spacing-[3px]">
                  <tbody>
                    {Array.from({ length: sec.rows }, (_, r) => (
                      <tr key={r}>
                        <th className="w-5 text-xs font-bold text-ink-600">{r + 1}</th>
                        {Array.from({ length: sec.seatsPerRow }, (_, k) => {
                          const s = k + 1, t = taken(sec.id, r, s) || blocked(sec, r, access), mine = pick?.r === r && pick.seats.includes(s);
                          return (
                            <td key={s} className="p-0">
                              <button onClick={() => tap(r, s)} disabled={t} aria-label={L(`صف ${num(r + 1, lang)} مقعد ${num(s, lang)}${t ? ' محجوز' : ''}`, `Row ${r + 1} seat ${s}${t ? ' taken' : ''}`)} aria-pressed={mine}
                                className={`block size-3 rounded-[3px] sm:size-4 ${mine ? 'bg-gold-500 ring-2 ring-gold-600' : t ? 'bg-ink-400/40' : 'bg-brand-100 ring-1 ring-brand-600/40 hover:bg-brand-600'}`} />
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {msg && <p role="alert" className="mt-2 text-sm font-semibold text-[#a3261b]">{msg}</p>}
              <dl className="mt-3 grid grid-cols-2 gap-2 text-sm">
                <div className="rounded-2xl bg-card p-3 ring-1 ring-black/5"><dt className="text-xs text-ink-600">{L('تدخلون من', 'Enter by')}</dt><dd className="font-bold">{sec.gateAr}</dd></div>
                <div className="rounded-2xl bg-card p-3 ring-1 ring-black/5"><dt className="text-xs text-ink-600">{L('منطقة الانصراف', 'Exit zone')}</dt><dd className="font-bold">{L(`المنطقة ${exitZone(sec.id)} · حرف اللقاء ${col.meetingPoint}`, `Zone ${exitZone(sec.id)} · meet at ${col.meetingPoint}`)}</dd></div>
              </dl>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      {sec && (
        <div className="fixed inset-x-0 bottom-0 border-t border-black/5 bg-sand-50/95 px-4 pb-6 pt-3 backdrop-blur">
          <div className="mx-auto max-w-lg">
            {pick ? (<>
              <p className="mb-2 text-center text-sm"><b>{L(`مربع ${sec.id} · صف ${num(pick.r + 1, lang)} · مقاعد ${pick.seats.map((s) => num(s, lang)).join('، ')}`, `Block ${sec.id} · Row ${pick.r + 1} · Seats ${pick.seats.join(', ')}`)}</b>
                <span className="ms-2 text-xs text-ink-600">⏳ {L(`محجوزة لك ${num(Math.floor(left / 60), lang)}:${num(left % 60, lang).padStart(2, ar ? '٠' : '0')}`, `held for ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`)}</span></p>
              <button onClick={confirm} className="min-h-14 w-full rounded-2xl bg-brand-700 text-base font-extrabold text-white">{L('أكّد المقاعد', 'Confirm seats')}</button>
            </>) : <p className="py-4 text-center text-sm font-semibold text-ink-600">{L('اختر مقعدًا متاحًا من الأعلى', 'Tap a free seat above')}</p>}
          </div>
        </div>
      )}
    </motion.div>
  );
}
