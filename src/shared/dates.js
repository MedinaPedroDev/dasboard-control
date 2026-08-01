function pad(value) {
  return String(value).padStart(2, '0');
}

export function parseLocalDateTime(value) {
  if (typeof value !== 'string' || !value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function toDbDateTime(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

export function assignmentStatus(assignment, now = new Date()) {
  if (!assignment) return 'deshabilitada';
  const startsAt = new Date(String(assignment.starts_at).replace(' ', 'T'));
  const endsAt = new Date(String(assignment.ends_at).replace(' ', 'T'));
  if (startsAt > now) return 'programada';
  if (endsAt >= now) return 'operativa';
  return 'suspendida';
}
