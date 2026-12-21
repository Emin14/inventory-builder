export function normalizeGroupName(value) {
  return typeof value === 'string' ? value.trim() : '';
}
