/**
 * Rehearsal attendance is recorded by the organizers, not ticked by the graduate:
 * the graduate's university card is scanned at Stadium Gate 3 on rehearsal night.
 * Attending adds one free guest ticket (data/services-and-tickets rules: 2 free + 1 rehearsal + up to 3 bought).
 */
import type { Grad } from './personalize';

/** The date the screens are showing: the real time, or the demo "time travel" date (set by GuidedJourney). */
export function appNow(): Date {
  const v = typeof window !== 'undefined' ? (window as unknown as { __gcNow?: string | null }).__gcNow : null;
  return v ? new Date(v) : new Date();
}

export type RehearsalStatus = 'before' | 'attended' | 'absent';

/**
 * 'before' until the rehearsal ends; then what the organizers recorded (grad.rehearsal_attended).
 * SAMPLE: the demo records carry no attendance list yet, so after the rehearsal they count as attended.
 */
export function rehearsalStatus(g: Pick<Grad, 'rehearsal_date'> & { rehearsal_attended?: boolean }, now: Date = appNow()): RehearsalStatus {
  const end = Date.parse(`${g.rehearsal_date || '2027-04-14'}T22:30:00+03:00`);
  if (now.getTime() < end) return 'before';
  if (typeof g.rehearsal_attended === 'boolean') return g.rehearsal_attended ? 'attended' : 'absent';
  return 'attended';
}
