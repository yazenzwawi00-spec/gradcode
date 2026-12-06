export const ROLES = ['SUPER_ADMIN', 'EVENT_ADMIN', 'REGISTRATION', 'CHECKIN', 'SEATING', 'SUPERVISOR'] as const;
export type Role = (typeof ROLES)[number];

const ALL: Role[] = [...ROLES];
const ADMINS: Role[] = ['SUPER_ADMIN', 'EVENT_ADMIN'];

/**
 * Single source of truth for who may do what. Checked on EVERY backend route;
 * the frontend uses the same list (via /api/auth/me) only to hide menu items.
 */
export const PERMISSIONS = {
  'event.read': ALL,
  'event.write': ADMINS,
  'venue.write': ADMINS,
  'student.read': [...ADMINS, 'REGISTRATION', 'SEATING', 'SUPERVISOR'],
  'student.write': [...ADMINS, 'REGISTRATION'],
  'registration.write': [...ADMINS, 'REGISTRATION'],
  'ticket.resend': [...ADMINS, 'REGISTRATION'],
  'ticket.replace': ADMINS,
  'checkin.scan': [...ADMINS, 'CHECKIN', 'SUPERVISOR'],
  'checkin.override': [...ADMINS, 'SUPERVISOR'],
  'seating.read': ALL,
  'seating.write': ADMINS,
  'seating.markSeated': [...ADMINS, 'SEATING', 'SUPERVISOR'],
  'dashboard.read': [...ADMINS, 'SUPERVISOR', 'REGISTRATION'],
  'report.export': [...ADMINS, 'SUPERVISOR'],
  'audit.read': [...ADMINS, 'SUPERVISOR'],
  'notification.read': [...ADMINS, 'REGISTRATION'],
  'user.manage': ['SUPER_ADMIN'],
} satisfies Record<string, Role[]>;

export type Permission = keyof typeof PERMISSIONS;

export const can = (role: Role, p: Permission) => (PERMISSIONS[p] as readonly Role[]).includes(role);
export const permissionsOf = (role: Role) => (Object.keys(PERMISSIONS) as Permission[]).filter((p) => can(role, p));
