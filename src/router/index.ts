// Rutas de la app. Cada página se carga con import() para que quede en su
// propio archivo y solo se descargue cuando se abre.

import { createRouter, createWebHistory } from '@ionic/vue-router';
import type { RouteRecordRaw } from 'vue-router';
import type { Permission } from '@/models/Permission';
import { useSessionStore } from '@/stores/session';
import { redirectFor, type Access } from './access';

declare module 'vue-router' {
  interface RouteMeta {
    /** Quién puede entrar (ver access.ts). Sin indicar: 'member', lo más restrictivo. */
    access?: Access;
    /** Solo para el dueño */
    ownerOnly?: boolean;
    /** Hace falta alguno de estos permisos */
    anyPermission?: Permission[];
    /** Hacen falta todos estos permisos */
    allPermissions?: Permission[];
  }
}

const routes: RouteRecordRaw[] = [
  {
    path: '/',
    name: 'Home',
    component: () => import('@/views/HomePage.vue'),
  },
  {
    path: '/mas',
    name: 'More',
    component: () => import('@/views/MorePage.vue'),
  },
  {
    path: '/configuracion',
    name: 'Settings',
    component: () => import('@/views/SettingsPage.vue'),
  },
  {
    path: '/login',
    name: 'Login',
    component: () => import('@/views/auth/LoginPage.vue'),
    meta: { access: 'guest' },
  },
  {
    path: '/registro',
    name: 'Register',
    component: () => import('@/views/auth/RegisterPage.vue'),
    meta: { access: 'guest' },
  },
  {
    path: '/recuperar',
    name: 'ForgotPassword',
    component: () => import('@/views/auth/ForgotPasswordPage.vue'),
    meta: { access: 'guest' },
  },
  {
    path: '/nueva-clave',
    name: 'NewPassword',
    component: () => import('@/views/auth/NewPasswordPage.vue'),
    meta: { access: 'session' },
  },
  {
    path: '/bienvenida',
    name: 'Onboarding',
    component: () => import('@/views/auth/OnboardingPage.vue'),
    meta: { access: 'onboarding' },
  },
  {
    path: '/vendedores',
    name: 'Sellers',
    component: () => import('@/views/sellers/SellersPage.vue'),
    meta: { ownerOnly: true },
  },
  {
    path: '/vendedores/nuevo',
    name: 'NewSeller',
    component: () => import('@/views/sellers/NewSellerPage.vue'),
    meta: { ownerOnly: true },
  },
  {
    path: '/vendedores/:id',
    name: 'Seller',
    component: () => import('@/views/sellers/SellerPage.vue'),
    meta: { ownerOnly: true },
  },
  {
    path: '/inventario',
    name: 'Inventory',
    component: () => import('@/views/inventory/InventoryPage.vue'),
    meta: { anyPermission: ['stock.view', 'stock.adjust', 'purchases.create', 'products.manage'] },
  },
  {
    path: '/inventario/nuevo',
    name: 'NewProduct',
    component: () => import('@/views/inventory/ProductFormPage.vue'),
    meta: { anyPermission: ['products.manage'] },
  },
  {
    path: '/inventario/:id',
    name: 'Product',
    component: () => import('@/views/inventory/ProductPage.vue'),
    meta: { anyPermission: ['stock.view', 'stock.adjust', 'purchases.create', 'products.manage'] },
  },
  {
    path: '/inventario/:id/editar',
    name: 'EditProduct',
    component: () => import('@/views/inventory/ProductFormPage.vue'),
    meta: { anyPermission: ['products.manage'] },
  },
  {
    path: '/inventario/:id/cantidad',
    name: 'StockCount',
    component: () => import('@/views/inventory/StockChangePage.vue'),
    meta: { anyPermission: ['stock.adjust'] },
  },
  {
    path: '/inventario/:id/sacar',
    name: 'StockLoss',
    component: () => import('@/views/inventory/StockChangePage.vue'),
    meta: { anyPermission: ['stock.adjust'] },
  },
  {
    path: '/compras',
    name: 'Purchases',
    component: () => import('@/views/inventory/PurchasesPage.vue'),
    meta: { anyPermission: ['stock.view', 'stock.adjust', 'purchases.create'] },
  },
  {
    path: '/compras/nueva',
    name: 'NewPurchase',
    component: () => import('@/views/inventory/NewPurchasePage.vue'),
    meta: { anyPermission: ['purchases.create'] },
  },
  {
    path: '/clientes',
    name: 'Customers',
    component: () => import('@/views/customers/CustomersPage.vue'),
    meta: { anyPermission: ['sales.credit'] },
  },
  {
    path: '/clientes/nuevo',
    name: 'NewCustomer',
    component: () => import('@/views/customers/CustomerFormPage.vue'),
    meta: { anyPermission: ['sales.credit'] },
  },
  {
    path: '/clientes/:id',
    name: 'Customer',
    component: () => import('@/views/customers/CustomerPage.vue'),
    meta: { anyPermission: ['sales.credit'] },
  },
  {
    path: '/clientes/:id/editar',
    name: 'EditCustomer',
    component: () => import('@/views/customers/CustomerFormPage.vue'),
    meta: { anyPermission: ['sales.credit'] },
  },
  {
    path: '/clientes/:id/fiado',
    name: 'NewDebt',
    component: () => import('@/views/customers/LedgerEntryPage.vue'),
    meta: { anyPermission: ['sales.credit'] },
  },
  {
    path: '/clientes/:id/abono',
    name: 'NewPayment',
    component: () => import('@/views/customers/LedgerEntryPage.vue'),
    meta: { anyPermission: ['sales.credit'] },
  },
  {
    path: '/vender',
    name: 'Sell',
    component: () => import('@/views/sales/SellPage.vue'),
    meta: { anyPermission: ['sales.create'] },
  },
  {
    path: '/ventas',
    name: 'Sales',
    component: () => import('@/views/sales/SalesPage.vue'),
    meta: { anyPermission: ['sales.create', 'sales.void', 'reports.view'] },
  },
  // Antes de '/ventas/:id', o "descargar" se tomaría como el id
  {
    path: '/ventas/descargar',
    name: 'ExportSales',
    component: () => import('@/views/sales/ExportSalesPage.vue'),
    meta: { anyPermission: ['reports.view'] },
  },
  {
    path: '/ventas/:id',
    name: 'Sale',
    component: () => import('@/views/sales/SalePage.vue'),
    meta: { anyPermission: ['sales.create', 'sales.void', 'reports.view'] },
  },
  {
    path: '/dinero',
    name: 'Money',
    component: () => import('@/views/money/MoneyPage.vue'),
    meta: { anyPermission: ['reports.view'] },
  },
  {
    path: '/dinero/meter',
    name: 'MoneyIn',
    component: () => import('@/views/money/MoneyEntryPage.vue'),
    meta: { anyPermission: ['reports.view'] },
  },
  {
    path: '/dinero/sacar',
    name: 'MoneyOut',
    component: () => import('@/views/money/MoneyEntryPage.vue'),
    meta: { anyPermission: ['reports.view'] },
  },
  {
    path: '/ganancias',
    name: 'Profit',
    component: () => import('@/views/reports/ProfitPage.vue'),
    meta: { allPermissions: ['reports.view', 'costs.view'] },
  },
  // Cualquier ruta desconocida vuelve al inicio
  {
    path: '/:pathMatch(.*)*',
    redirect: '/',
  },
];

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes,
});

router.beforeEach(async (to) => {
  const session = useSessionStore();
  await session.start();

  // Los enlaces del correo traen la sesión (o el error) después del "#".
  // Supabase ya la leyó en start(): se quita para que no quede en el historial.
  const link = new URLSearchParams(to.hash.slice(1));
  if (link.has('error_code') || link.has('error')) {
    return { name: 'Login', query: { aviso: 'enlace' }, replace: true };
  }
  if (link.has('access_token')) {
    const name = link.get('type') === 'recovery' ? 'NewPassword' : 'Home';
    return { name, replace: true };
  }

  const redirect = redirectFor(to.meta.access ?? 'member', session.status);
  if (redirect) return { name: redirect, replace: true };
  const needed = to.meta.anyPermission;
  if (needed && !needed.some(session.can)) return { name: 'Home', replace: true };
  if (!(to.meta.allPermissions ?? []).every(session.can)) return { name: 'Home', replace: true };
  if (to.meta.ownerOnly && session.member?.role !== 'owner') return { name: 'Home', replace: true };
  return true;
});

export default router;
