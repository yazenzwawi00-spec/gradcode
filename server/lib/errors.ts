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
    registrations_event_id_student_id_key: ['DUPLICATE_REGISTRATION', 'This student is already registered for this ceremony'],
    registrations_allowance_check: ['GUEST_ALLOWANCE_EXCEEDED', "The student's guest allowance is used up"],
    attendees_guest_unique_per_event: ['DUPLICATE_GUEST', 'A guest with this mobile number is already registered for this ceremony'],
    events_capacity_check: ['CAPACITY_FULL', 'The ceremony has reached its maximum capacity'],
    tickets_one_live_per_attendee: ['DUPLICATE_TICKET', 'This attendee already has an active ticket'],
    seat_one_attendee: ['SEAT_TAKEN', 'This seat is already assigned'],
    attendee_one_seat: ['ALREADY_SEATED', 'This attendee already has a seat'],
    check_in_records_ticket_id_key: ['ALREADY_USED', 'Ticket already checked in'],
    check_in_records_attendee_id_key: ['ALREADY_USED', 'Attendee already checked in'],
    students_student_no_key: ['DUPLICATE_STUDENT', 'A student with this ID already exists'],
    students_email_key: ['DUPLICATE_EMAIL', 'A student with this email already exists'],
    users_email_key: ['DUPLICATE_EMAIL', 'A user with this email already exists'],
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
