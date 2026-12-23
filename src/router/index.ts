// Rutas de la app. Cada página se carga con import() para que quede en su
// propio archivo y solo se descargue cuando se abre.

import { createRouter, createWebHistory } from '@ionic/vue-router';
import type { RouteRecordRaw } from 'vue-router';
import { useSessionStore } from '@/stores/session';
import { redirectFor, type Access } from './access';

declare module 'vue-router' {
  interface RouteMeta {
    /** Quién puede entrar (ver access.ts). Sin indicar: 'member', lo más restrictivo. */
    access?: Access;
    /** Solo para el dueño */
    ownerOnly?: boolean;
  }
}

const routes: RouteRecordRaw[] = [
  {
    path: '/',
    name: 'Home',
    component: () => import('@/views/HomePage.vue'),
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
  if (to.meta.ownerOnly && session.member?.role !== 'owner') return { name: 'Home', replace: true };
  return true;
});

export default router;
