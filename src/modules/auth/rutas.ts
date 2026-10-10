import { House } from '@lucide/vue';
import type { RouteRecordRaw } from 'vue-router';

import type { MetaRuta } from '@/shared/router/tipos';

const HomeView = () => import('./views/HomeView.vue');
const LoginView = () => import('./views/LoginView.vue');
const MenuPrincipalView = () => import('./views/MenuPrincipalView.vue');

/** Rutas públicas del módulo auth (sin layout). */
export const rutasAuthPublicas: RouteRecordRaw[] = [
  {
    path: '/',
    name: 'home',
    component: HomeView,
    meta: { titulo: 'Inicio', publica: true } satisfies MetaRuta,
  },
  {
    path: '/login',
    name: 'login',
    component: LoginView,
    meta: { titulo: 'Iniciar sesión', publica: true } satisfies MetaRuta,
  },
];

/** Rutas privadas del módulo auth (van bajo el LayoutAutenticado). */
export const rutasAuthPrivadas: RouteRecordRaw[] = [
  {
    path: 'inicio',
    name: 'inicio',
    component: MenuPrincipalView,
    meta: { titulo: 'Inicio', icono: House, menu: true, orden: 1 } satisfies MetaRuta,
  },
];
