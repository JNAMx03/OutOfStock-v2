// Las partes de la app a las que puede entrar cada quien. Las usan el menú de abajo y "Más".

import { computed } from 'vue';
import {
  cartOutline, cashOutline, cubeOutline, homeOutline, menuOutline, peopleOutline, personAddOutline, receiptOutline,
  settingsOutline, statsChartOutline, walletOutline,
} from 'ionicons/icons';
import { useSessionStore } from '@/stores/session';

export function useMenu() {
  const session = useSessionStore();
  const { can } = session;

  const canSeeStock = computed(() => can('stock.view') || can('stock.adjust') || can('purchases.create'));
  /** Para ver la ganancia hacen falta los dos */
  const canSeeProfit = computed(() => can('reports.view') && can('costs.view'));

  const tabs = computed(() => [
    { path: '/', label: 'Inicio', icon: homeOutline, show: true },
    { path: '/vender', label: 'Vender', icon: cashOutline, show: can('sales.create') },
    { path: '/inventario', label: 'Stock', icon: cubeOutline, show: canSeeStock.value || can('products.manage') },
    { path: '/clientes', label: 'Clientes', icon: peopleOutline, show: can('sales.credit') },
    { path: '/mas', label: 'Más', icon: menuOutline, show: true },
  ].filter((t) => t.show));

  const more = computed(() => [
    {
      title: 'Cuentas',
      links: [
        { path: '/ganancias', label: 'Ganancias', hint: 'Cuánto te quedó', icon: statsChartOutline, show: canSeeProfit.value },
        { path: '/dinero', label: 'Dinero', hint: 'Cuánto debe haber', icon: walletOutline, show: can('reports.view') },
        {
          path: '/ventas', label: 'Ventas', hint: 'Verlas, anular o descargar', icon: receiptOutline,
          show: can('sales.create') || can('sales.void') || can('reports.view'),
        },
      ],
    },
    {
      title: 'Negocio',
      links: [
        { path: '/compras', label: 'Compras', hint: 'Lo que llegó del proveedor', icon: cartOutline, show: canSeeStock.value },
        {
          path: '/vendedores', label: 'Vendedores', hint: 'Quién entra y qué puede hacer', icon: personAddOutline,
          show: session.member?.role === 'owner',
        },
      ],
    },
    {
      title: 'App',
      links: [
        { path: '/configuracion', label: 'Configuración', hint: 'Negocio, cuenta y versión', icon: settingsOutline, show: true },
      ],
    },
  ].map((g) => ({ ...g, links: g.links.filter((l) => l.show) })).filter((g) => g.links.length));

  return { tabs, more, canSeeStock, canSeeProfit };
}
