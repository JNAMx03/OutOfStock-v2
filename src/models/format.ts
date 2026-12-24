// Cómo se muestran el dinero y las fechas en toda la app.

export function formatMoney(amount: number): string {
  const text = Math.abs(amount).toLocaleString('es-CO', { maximumFractionDigits: 2, useGrouping: true });
  return `${amount < 0 ? '-' : ''}$${text}`;
}

export function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString('es', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
}

/** Días de calendario entre esa fecha y hoy (0 = hoy) */
export function daysSince(iso: string, now = new Date()): number {
  const midnight = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  return Math.round((midnight(now) - midnight(new Date(iso))) / 86_400_000);
}

export function formatDaysAgo(iso: string, now?: Date): string {
  const days = daysSince(iso, now);
  if (days <= 0) return 'hoy';
  return days === 1 ? 'ayer' : `hace ${days} días`;
}
