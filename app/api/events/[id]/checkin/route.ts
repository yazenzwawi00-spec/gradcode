import { z } from 'zod';
import { route, parse, uuidParam } from '@/server/http';
import { scanTicket, extractToken } from '@/server/services/checkin';
import { can } from '@/server/lib/rbac';

const Body = z.object({
  code: z.string().max(500).optional(),            // what the camera / handheld scanner read
  ticket_id: z.string().uuid().optional(),         // manual lookup
  gate_id: z.string().uuid().nullable(),
  device: z.string().max(80).nullable().optional(),
  override_reason: z.string().trim().min(3).max(300).optional(),
}).refine((b) => b.code || b.ticket_id, 'code or ticket_id required');

export const POST = route<{ id: string }>({ perm: 'checkin.scan', rate: { max: 120 } }, async ({ params, json, user, ip }) => {
  const b = parse(Body, await json());
  const token = b.code ? extractToken(b.code) : undefined;
  return scanTicket({
    eventId: uuidParam(params.id), token: token ?? (b.code ? 'invalid' : undefined), ticketId: b.ticket_id,
    gateId: b.gate_id, device: b.device ?? null, userId: user!.id, ip,
    override: b.override_reason ? { reason: b.override_reason, allowed: can(user!.role, 'checkin.override') } : undefined,
  });
});
