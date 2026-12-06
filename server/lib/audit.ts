import type { Db } from '../db';

export interface Actor { id: string | null; ip?: string }

export async function audit(db: Db, actor: Actor | null, action: string, entity: string, entityId: string | null, data: object = {}, eventId?: string | null) {
  await db.query(
    'INSERT INTO audit_logs(actor_id, action, entity, entity_id, event_id, data, ip) VALUES ($1,$2,$3,$4,$5,$6,$7)',
    [actor?.id ?? null, action, entity, entityId, eventId ?? null, JSON.stringify(data), actor?.ip ?? null],
  );
}
