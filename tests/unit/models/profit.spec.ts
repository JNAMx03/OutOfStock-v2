import { expect, test } from 'vitest';
import { byProfit, lastDays, periodRange, splitPeriod, startingBar, toBars, totals, type ProfitProduct } from '@/models/Profit';

const producto = (name: string, units: number, collected: number, cost: number, noCost = 0): ProfitProduct =>
  ({ id: name, name, units, collected, cost, noCost });

test('lo cobrado sin costo se muestra, pero no suma en la ganancia', () => {
  const products = [producto('Poker', 12, 36000, 24000), producto('Águila', 6, 0, 0, 18000)];
  expect(totals({ products, manualDebts: 4000, waste: 0, ownUse: 0, owed: 0 }))
    .toEqual({ received: 58000, cost: 24000, noCost: 22000, profit: 12000 });
});

test('ordena por ganancia y luego por cantidad', () => {
  const lista = [producto('Andina', 6, 0, 0), producto('Poker', 6, 100, 50), producto('Águila', 12, 0, 0)];
  expect(byProfit(lista).map((p) => p.name)).toEqual(['Poker', 'Águila', 'Andina']);
});

test('fechas de cada período', () => {
  const rango = (...args: Parameters<typeof periodRange>) => {
    const { from, to } = periodRange(...args);
    return [from, to].map((x) => `${x.getMonth() + 1}/${x.getDate()} ${x.getHours()}`);
  };
  const viernes = new Date(2026, 11, 25, 23, 30);
  expect(rango('day', 0, viernes)).toEqual(['12/25 0', '12/26 0']);
  expect(rango('day', 25, viernes)).toEqual(['11/30 0', '12/1 0']);
  expect(rango('week', 0, viernes)).toEqual(['12/21 0', '12/28 0']);
  expect(rango('week', 1, viernes)).toEqual(['12/14 0', '12/21 0']);
  // El domingo todavía es de la semana que empezó el lunes
  expect(rango('week', 0, new Date(2026, 11, 27))).toEqual(['12/21 0', '12/28 0']);
  expect(rango('month', 0, viernes)).toEqual(['12/1 0', '1/1 0']);
  // Desde un 31, el mes anterior no se salta
  expect(rango('month', 1, new Date(2026, 11, 31))).toEqual(['11/1 0', '12/1 0']);
  expect(periodRange('day', 1, viernes).label).toBe('Ayer');
  expect(periodRange('month', 1, viernes).label).toBe('noviembre de 2026');
});

test('los últimos días terminan en la medianoche de mañana', () => {
  const dias = lastDays(3, new Date(2027, 0, 1, 15)).map((d) => `${d.getMonth() + 1}/${d.getDate()} ${d.getHours()}`);
  expect(dias).toEqual(['12/30 0', '12/31 0', '1/1 0', '1/2 0']);
});

test('las barras del mes van por semanas y cubren todos los días', () => {
  const barras = (from: Date, to: Date, profit: number[], now: Date) => {
    const cuts = splitPeriod('month', from, to);
    expect(cuts).toHaveLength(profit.length + 1);
    return toBars(profit.map((p, i) => ({ day: cuts[i] as Date, profit: p, received: 0 })), cuts, 'month', now);
  };
  const diciembre = barras(new Date(2026, 11, 1), new Date(2027, 0, 1), [1, 9, 3, 0, 0], new Date(2026, 11, 26));
  expect(diciembre.map((b) => b.label)).toEqual(['1-7', '8-14', '15-21', '22-28', '29-31']);
  expect(startingBar(diciembre)).toBe(3);
  // Un mes pasado empieza en su mejor semana
  expect(startingBar(barras(new Date(2026, 11, 1), new Date(2027, 0, 1), [1, 9, 3, 0, 0], new Date(2027, 1, 1)))).toBe(1);
  expect(barras(new Date(2028, 1, 1), new Date(2028, 2, 1), [0, 0, 0, 0, 5], new Date(2028, 3, 1)).at(-1)).toMatchObject({ label: '29', name: 'El 29' });
});

test('las barras de la semana van por días y marcan hoy', () => {
  const { from, to } = periodRange('week', 0, new Date(2026, 11, 26, 20));
  const cuts = splitPeriod('week', from, to);
  const bars = toBars(cuts.slice(0, -1).map((day) => ({ day, profit: 0, received: 0 })), cuts, 'week', new Date(2026, 11, 26, 20));
  expect(bars.map((b) => b.label)).toEqual(['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Hoy', 'Dom']);
  expect(bars[0]?.name).toBe('Lunes 21');
});
