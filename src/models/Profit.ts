// Ganancias de un día, una semana o un mes. El cálculo lo hace la base.

export interface ProfitProduct {
  id: string;
  name: string;
  /** Unidades vendidas en esas fechas, pagadas o no */
  units: number;
  /** Lo cobrado con costo conocido, y ese costo */
  collected: number;
  cost: number;
  /** Lo cobrado sin saber cuánto costó */
  noCost: number;
}

export interface ProfitReport {
  products: ProfitProduct[];
  /** Cobrado de fiados anotados a mano, sin venta */
  manualDebts: number;
  /** Lo dañado y lo consumido por la casa, a precio de costo */
  waste: number;
  ownUse: number;
  /** Lo que deben hoy los clientes */
  owed: number;
}

export interface DayProfit {
  day: Date;
  profit: number;
  received: number;
}

/** Medianoches de los últimos días, hoy incluido, más la de mañana: cada día va de una a la siguiente */
export const lastDays = (count: number, now = new Date()) => Array.from({ length: count + 1 },
  (_, i) => new Date(now.getFullYear(), now.getMonth(), now.getDate() - count + 1 + i));

export function totals(report: ProfitReport) {
  const sum = (pick: (p: ProfitProduct) => number) => report.products.reduce((n, p) => n + pick(p), 0);
  const cost = sum((p) => p.cost);
  // Lo cobrado sin costo no suma en la ganancia: la inflaría
  const noCost = sum((p) => p.noCost) + report.manualDebts;
  const collected = sum((p) => p.collected);
  return { received: collected + noCost, cost, noCost, profit: collected - cost };
}

/** Primero lo que más ganancia dejó; después, lo que más se vendió */
export const byProfit = (list: ProfitProduct[]) => [...list].sort((a, b) =>
  (b.collected - b.cost) - (a.collected - a.cost) || b.units - a.units || a.name.localeCompare(b.name, 'es'));

export type Period = 'day' | 'week' | 'month';
export const PERIODS: Record<Period, string> = { day: 'Día', week: 'Semana', month: 'Mes' };

/** Desde y hasta (sin incluirlo), a medianoche del celular. back: cuántos períodos atrás. */
export function periodRange(period: Period, back = 0, now = new Date()): { from: Date; to: Date; label: string } {
  const [y, m, d] = [now.getFullYear(), now.getMonth(), now.getDate()];
  const format = (date: Date, options: Intl.DateTimeFormatOptions) => date.toLocaleDateString('es', options);
  const short = (date: Date) => format(date, { day: 'numeric', month: 'short' });

  if (period === 'day') {
    const from = new Date(y, m, d - back);
    const label = back === 0 ? 'Hoy' : back === 1 ? 'Ayer' : format(from, { weekday: 'long', day: 'numeric', month: 'short' });
    return { from, to: new Date(y, m, d - back + 1), label };
  }
  if (period === 'week') {
    // La semana empieza el lunes
    const monday = d - ((now.getDay() + 6) % 7) - back * 7;
    const from = new Date(y, m, monday);
    return { from, to: new Date(y, m, monday + 7), label: back === 0 ? 'Esta semana' : `${short(from)} a ${short(new Date(y, m, monday + 6))}` };
  }
  const from = new Date(y, m - back, 1);
  return { from, to: new Date(y, m - back + 1, 1), label: back === 0 ? 'Este mes' : format(from, { month: 'long', year: 'numeric' }) };
}

/** Dónde se parte un período para la gráfica: la semana en días, el mes en semanas desde el 1. */
export function splitPeriod(period: Period, from: Date, to: Date): Date[] {
  const step = period === 'month' ? 7 : 1;
  const cuts: Date[] = [];
  for (let d = from; d < to; d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + step)) cuts.push(d);
  return [...cuts, to];
}

export interface ProfitBar {
  /** Corto, para debajo de la barra: "Lun" o "8-14" */
  label: string;
  /** Completo: "Lunes 21" o "Del 8 al 14" */
  name: string;
  profit: number;
  current: boolean;
}

/** cuts: los mismos con que se pidieron los datos */
export function toBars(parts: DayProfit[], cuts: Date[], period: Period, now = new Date()): ProfitBar[] {
  return parts.map((part, i) => {
    const from = cuts[i] ?? part.day;
    const end = cuts[i + 1] ?? from;
    const current = from <= now && now < end;
    if (period === 'month') {
      const [a, b] = [from.getDate(), new Date(end.getFullYear(), end.getMonth(), end.getDate() - 1).getDate()];
      return { label: a === b ? `${a}` : `${a}-${b}`, name: a === b ? `El ${a}` : `Del ${a} al ${b}`, profit: part.profit, current };
    }
    const text = (options: Intl.DateTimeFormatOptions) => {
      const t = from.toLocaleDateString('es', options).replace('.', '');
      return t.charAt(0).toUpperCase() + t.slice(1);
    };
    return {
      label: current ? 'Hoy' : text({ weekday: 'short' }), name: current ? 'Hoy' : text({ weekday: 'long', day: 'numeric' }),
      profit: part.profit, current,
    };
  });
}

/** La barra que se lee al abrir: la de hoy o, en fechas pasadas, la más alta */
export function startingBar(bars: ProfitBar[]): number {
  const now = bars.findIndex((b) => b.current);
  return now >= 0 ? now : bars.reduce((best, b, i) => (b.profit > (bars[best]?.profit ?? 0) ? i : best), 0);
}
