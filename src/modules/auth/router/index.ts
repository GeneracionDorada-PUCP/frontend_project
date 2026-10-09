import { House } from '@lucide/vue';
import type { RouteRecordRaw } from 'vue-router';

import type { MetaRuta } from '@/shared/router/tipos';

const LoginView = () => import('@/modules/auth/views/LoginView.vue');
const MenuPrincipalView = () => import('@/modules/auth/views/MenuPrincipalView.vue');

/** Ruta pública del módulo auth (sin layout). */
export const rutasAuthPublicas: RouteRecordRaw[] = [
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
