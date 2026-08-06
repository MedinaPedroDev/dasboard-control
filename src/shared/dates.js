function pad(value) {
  return String(value).padStart(2, '0');
}

export function parseDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  return value;
}

export function toLocalDate(date = new Date()) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function assignmentStatus(assignment, now = new Date()) {
  if (!assignment) return 'deshabilitada';
  const today = toLocalDate(now);
  const startsOn = String(assignment.starts_at).slice(0, 10);
  const endsOn = String(assignment.ends_at).slice(0, 10);
  if (startsOn > today) return 'programada';
  if (endsOn >= today) return 'operativa';
  return 'suspendida';
}
