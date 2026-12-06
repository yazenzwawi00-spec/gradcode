import { route, parse, uuidParam, csvResponse } from '@/server/http';
import { listAttendees, AttendeeFilter } from '@/server/services/attendees';
import { audit } from '@/server/lib/audit';
import { pool } from '@/server/db';
import { can } from '@/server/lib/rbac';
import { forbidden } from '@/server/lib/errors';

export const GET = route<{ id: string }>({ perm: 'seating.read' }, async ({ params, query, user, actor }) => {
  const eventId = uuidParam(params.id);
  if (query.format === 'csv') {
    if (!can(user!.role, 'report.export')) throw forbidden();
    const r = await listAttendees(eventId, parse(AttendeeFilter, { ...query, page_size: 1000, page: query.page ?? 1 }));
    await audit(pool, actor, 'report.export_attendees', 'event', eventId, { count: r.rows.length }, eventId);
    return csvResponse('attendees.csv', r.rows);
  }
  return listAttendees(eventId, parse(AttendeeFilter, query));
});
