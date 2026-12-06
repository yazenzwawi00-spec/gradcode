import type { Db } from '../db';
import { one } from '../db';

/**
 * Notification provider abstraction. Business code only calls `notify()`.
 * To go live, implement NotificationProvider for a real email/SMS service (e.g. SMTP, Twilio, Unifonic)
 * and register it in PROVIDERS. Nothing else changes.
 *
 * HONEST STATUS: only the "log" provider exists. It records the rendered message in the
 * notifications table (status SENT, provider "log-only") but does NOT deliver anything to a phone or inbox.
 */
export interface NotificationProvider {
  name: string;
  send(to: string, subject: string | null, body: string): Promise<void>;
}

const logProvider: NotificationProvider = {
  name: 'log-only',
  async send(to, subject) { if (process.env.NOTIFY_LOG === '1') console.log(`[notify] -> ${to}: ${subject ?? ''}`); },
};

const PROVIDERS: Record<'EMAIL' | 'SMS', NotificationProvider> = { EMAIL: logProvider, SMS: logProvider };

export const render = (tpl: string, vars: Record<string, string>) => tpl.replace(/\{\{(\w+)\}\}/g, (_, k) => vars[k] ?? '');

export async function notify(db: Db, opts: {
  template: string; lang?: 'ar' | 'en'; eventId: string; attendeeId?: string | null;
  email?: string | null; mobile?: string | null; vars: Record<string, string>;
}) {
  const lang = opts.lang ?? 'ar';
  const targets: ['EMAIL' | 'SMS', string][] = [];
  if (opts.email) targets.push(['EMAIL', opts.email]);
  if (opts.mobile) targets.push(['SMS', opts.mobile]);
  for (const [channel, to] of targets) {
    const t = await one(db, 'SELECT subject, body FROM notification_templates WHERE code=$1 AND channel=$2 AND lang=$3', [opts.template, channel, lang]);
    if (!t) continue;
    const body = render(t.body, opts.vars);
    const subject = t.subject ? render(t.subject, opts.vars) : null;
    const n = await one(db, `INSERT INTO notifications(event_id, attendee_id, channel, to_address, template, body, status)
      VALUES ($1,$2,$3,$4,$5,$6,'QUEUED') RETURNING id`, [opts.eventId, opts.attendeeId ?? null, channel, to, opts.template, body]);
    const p = PROVIDERS[channel];
    try {
      await p.send(to, subject, body);
      await db.query(`UPDATE notifications SET status='SENT', provider=$2, sent_at=now() WHERE id=$1`, [n.id, p.name]);
    } catch (e: any) {
      await db.query(`UPDATE notifications SET status='FAILED', provider=$2, error=$3 WHERE id=$1`, [n.id, p.name, String(e?.message ?? e)]);
    }
  }
}
