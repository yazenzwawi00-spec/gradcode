import { route, parse } from '@/server/http';
import { listAudit, AuditFilter } from '@/server/services/users';

export const GET = route({ perm: 'audit.read' }, ({ query }) => listAudit(parse(AuditFilter, query)));
