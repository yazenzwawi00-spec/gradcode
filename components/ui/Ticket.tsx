/**
 * A guest ticket: name, ticket number and a barcode the gate scans once.
 * The barcode here is drawn from the ticket number for the demo (all data is fictional); the real one comes from the organizers.
 */
export const ticketNo = (graduateId: string, k: number) => `${graduateId}-T${k + 1}`;

export function Barcode({ value, className = '' }: { value: string; className?: string }) {
  // Deterministic bars from the characters (a stand-in, not a real symbology).
  const bars: number[] = [2, 1, 1, 2];
  for (const ch of value) { const c = ch.charCodeAt(0); bars.push(1 + (c % 3), 1 + ((c >> 2) % 2), 1 + ((c >> 3) % 3), 1); }
  bars.push(2, 1, 1, 2);
  let x = 0; const rects: { x: number; w: number }[] = [];
  bars.forEach((w, i) => { if (i % 2 === 0) rects.push({ x, w }); x += w; });
  return (
    <svg viewBox={`0 0 ${x} 30`} preserveAspectRatio="none" className={className} role="img" aria-label={value}>
      {rects.map((r, i) => <rect key={i} x={r.x} y={0} width={r.w} height={30} fill="currentColor" />)}
    </svg>
  );
}

/** `seat`: block/row/seat and gate, when the family booked seats (like a stadium ticket). */
export default function Ticket({ name, no, lang, paid, seat }: { name: string; no: string; lang: 'ar' | 'en'; paid?: boolean; seat?: { block: string; row: string; seat: number; gate: string; wave?: number } }) {
  const ar = lang === 'ar';
  return (
    <div className="overflow-hidden rounded-2xl bg-card text-ink-900 shadow-sm ring-1 ring-black/10">
      <div className="flex items-center justify-between bg-brand-800 px-4 py-2 text-white">
        <span className="text-xs font-bold">{ar ? 'دعوة حفل تخرج الدفعة ٥٧' : 'Class of 57 ceremony invitation'}</span>
        <span className="rounded-full bg-gold-500 px-2 py-0.5 text-[10px] font-extrabold text-brand-900">{paid ? (ar ? 'إضافية' : 'Extra') : ar ? 'مجانية' : 'Free'}</span>
      </div>
      <div className="px-4 pb-3 pt-2.5">
        <p className="text-lg font-extrabold">{name}</p>
        <p className="text-xs text-ink-600">{ar ? `الخميس ١٥ أبريل ٢٠٢٧ · الدخول من ٤:٠٠ م · ${seat ? 'كرسي محجوز' : 'شخص واحد'}` : `Thu 15 April 2027 · doors 4:00 PM · ${seat ? 'reserved seat' : 'one person'}`}</p>
        {seat && (
          <dl className="mt-2.5 grid grid-cols-4 gap-1 rounded-xl bg-brand-50 p-2 text-center ring-1 ring-brand-100">
            {[[ar ? 'المربع' : 'Block', seat.block], [ar ? 'الصف' : 'Row', seat.row], [ar ? 'الكرسي' : 'Seat', String(seat.seat)], [ar ? 'البوابة' : 'Gate', seat.gate]].map(([k, v]) => (
              <div key={k}><dt className="text-[10px] text-ink-600">{k}</dt><dd className="text-base font-extrabold" dir="ltr">{v}</dd></div>
            ))}
          </dl>
        )}
        {seat?.wave ? <p className="mt-1 text-center text-[11px] text-ink-600">{ar ? `بعد الحفل تطلعون مع الموجة ${seat.wave}` : `After the ceremony you leave with wave ${seat.wave}`}</p> : null}
        <Barcode value={no} className="mt-2.5 h-12 w-full" />
        <p className="mt-1 text-center font-mono text-xs tracking-widest" dir="ltr">{no}</p>
        <p className="mt-1 text-center text-[10px] text-ink-400">{ar ? 'يُمسح عند البوابة مرة وحدة · باركود تجريبي' : 'Scanned once at the gate · demo barcode'}</p>
      </div>
    </div>
  );
}
