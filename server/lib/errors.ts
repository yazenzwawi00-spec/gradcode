/** Errors the API may show to users. Anything else becomes a generic 500. */
export class AppError extends Error {
  constructor(public status: number, public code: string, message: string, public details?: unknown) {
    super(message);
  }
}
export const notFound = (what = 'Resource') => new AppError(404, 'NOT_FOUND', `${what} not found`);
export const forbidden = () => new AppError(403, 'FORBIDDEN', 'You do not have permission for this action');
export const conflict = (code: string, message: string, details?: unknown) => new AppError(409, code, message, details);
export const bad = (code: string, message: string, details?: unknown) => new AppError(400, code, message, details);

/** Map Postgres constraint violations to friendly, stable error codes. */
export function fromPg(e: any): AppError | null {
  const c = e?.constraint as string | undefined;
  const map: Record<string, [string, string]> = {
    portal_one_account: ['ACCOUNT_EXISTS', 'An account with this ID already exists'],
  };
  if (c && map[c]) return conflict(map[c][0], map[c][1]);
  if (e?.code === '23514') {
    // check_violation from triggers / unnamed checks
    return bad('RULE_VIOLATION', e.message);
  }
  if (e?.code === '23505') return conflict('DUPLICATE', 'Duplicate record');
  if (e?.code === '23503') return bad('INVALID_REFERENCE', 'Referenced record does not exist');
  if (e?.code === '22P02') return bad('INVALID_INPUT', 'Invalid identifier');
  return null;
}
