// The current time. Overridable so a server running in UTC (the MCP Worker) can still
// resolve "today" in the user's time zone; the app never changes it.
let clock: () => Date = () => new Date();
export const now = (): Date => clock();
export function setClock(fn: () => Date) { clock = fn; }

export function toLocalDateStr(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export function displayUnit(metric_type: string, unit: string): string {
  if (metric_type === 'boolean') return '';
  if (metric_type === 'count') return 'times';
  if (metric_type === 'duration') return 'min';
  return unit;
}
