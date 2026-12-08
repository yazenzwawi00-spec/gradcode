/**
 * Offline answer finder for the help assistant: matches a question to the closest FAQ entry or step.
 * Used when the AI model can't be reached (no key, offline, or the static preview), so help always answers.
 */
export type QA = { q: string; a: string };

const norm = (s: string) => s
  .replace(/[ً-ٰٟ]/g, '') // harakat
  .replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي')
  .toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, ' ');
const STOP = new Set(['في', 'من', 'الى', 'على', 'عن', 'ما', 'ماذا', 'متى', 'كيف', 'هل', 'اين', 'وين', 'او', 'و', 'لي', 'انا', 'هو', 'هي', 'the', 'a', 'is', 'to', 'of', 'how', 'what', 'when', 'where', 'do', 'i', 'my']);
const words = (s: string) => norm(s).split(/\s+/).filter((w) => w.length > 1 && !STOP.has(w)).map((w) => w.replace(/^(ال|وال|بال|لل)/, ''));

/** Best match by shared words (with a prefix match for Arabic word forms); null when nothing is close. */
export function matchFaq(question: string, list: QA[]): QA | null {
  const qw = words(question); if (!qw.length) return null;
  let best: QA | null = null, score = 0;
  for (const it of list) {
    const iw = words(`${it.q} ${it.q} ${it.a}`);
    let s = 0;
    for (const w of qw) if (iw.some((x) => x === w || (w.length > 3 && (x.startsWith(w.slice(0, 4)) || w.startsWith(x.slice(0, 4)))))) s++;
    const r = s / qw.length;
    if (r > score) { score = r; best = it; }
  }
  return score >= 0.34 ? best : null;
}
