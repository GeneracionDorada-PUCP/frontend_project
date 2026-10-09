import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router';

import { rutasAuthPrivadas, rutasAuthPublicas } from '@/modules/auth/router';
import { rutasAuth } from '@/modules/auth/rutas';
import { useAuthStore } from '@/modules/auth/stores/authStore';
import LayoutAutenticado from '@/shared/components/layout/LayoutAutenticado.vue';
import type { MetaRuta } from '@/shared/router/tipos';

import { rutasDev } from './rutasDev';

const rutas: RouteRecordRaw[] = [
  ...rutasAuth,
  ...rutasAuthPublicas,
  {
    path: '/no-autorizado',
    name: 'no-autorizado',
    component: () => import('@/shared/views/NoAutorizadoView.vue'),
    meta: { titulo: 'Sin permisos', publica: true } satisfies MetaRuta,
  },
  {
    path: '/',
    component: LayoutAutenticado,
    children: [...rutasAuthPrivadas, ...(import.meta.env.DEV ? rutasDev : [])],
  },
  {
    path: '/:pathMatch(.*)*',
    name: 'no-encontrado',
    component: () => import('@/shared/views/NoEncontradoView.vue'),
    meta: { publica: true } satisfies MetaRuta,
  },
];

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: rutas,
});

router.beforeEach((to) => {
  const authStore = useAuthStore();
  const meta = to.meta as MetaRuta;

  if (to.name === 'login' && authStore.estaAutenticado) {
    return { name: 'inicio' };
  }

  if (meta.publica === true) {
    return true;
  }

  if (!authStore.estaAutenticado) {
    return { name: 'login', query: { redirigir: to.fullPath } };
  }

  if (meta.roles && meta.roles.length > 0) {
    const tieneAlguno = meta.roles.some((rol) => authStore.roles.includes(rol));
    if (!tieneAlguno) {
      return { name: 'no-autorizado' };
    }
  }

  return true;
});

export default router;
