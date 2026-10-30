import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router';

import { rutasAcademicoPrivadas } from '@/modules/academico/rutas';
import { rutasAsistenciaPrivadas } from '@/modules/asistencia/rutas';
import { rutasPlaceholder } from '@/modules/auth/rutas-placeholder';
import { rutasAuthPrivadas, rutasAuthPublicas } from '@/modules/auth/rutas';
import { rutasFinanciero } from '@/modules/financiero/rutas';
import { rutasMatricula } from '@/modules/matricula/rutas';
import { useAuthStore } from '@/modules/auth/stores/authStore';
import { rutasHorariosPrivadas } from '@/modules/horarios/rutas';
import { rutasUsuariosPrivadas } from '@/modules/usuarios/rutas';
import LayoutAutenticado from '@/shared/components/layout/LayoutAutenticado.vue';
import type { MetaRuta } from '@/shared/router/tipos';

import { rutasDev } from './rutasDev';

const rutas: RouteRecordRaw[] = [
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
    children: [
      ...rutasAuthPrivadas,
      ...rutasMatricula,
      ...rutasFinanciero,
      ...rutasAcademicoPrivadas,
      ...rutasAsistenciaPrivadas,
      ...rutasHorariosPrivadas,
      ...rutasUsuariosPrivadas,
      ...rutasPlaceholder,
      ...(import.meta.env.DEV ? rutasDev : []),
    ],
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

let hidratacionInicial = false;

router.beforeEach(async (to) => {
  const authStore = useAuthStore();

  if (!hidratacionInicial) {
    await authStore.inicializar();
    hidratacionInicial = true;
  }

  const meta = to.meta as MetaRuta;

  if (authStore.estaAutenticado && (to.name === 'login' || to.name === 'home' || to.path === '/')) {
    if (authStore.debeCambiarPassword) {
      return { name: 'primer-acceso' };
    }
    return { name: 'inicio' };
  }

  if (meta.publica === true) {
    return true;
  }

  if (!authStore.estaAutenticado) {
    return { name: 'login', query: { redirigir: to.fullPath } };
  }

  if (authStore.debeCambiarPassword) {
    if (to.name !== 'primer-acceso') {
      return { name: 'primer-acceso' };
    }
    return true;
  }

  if (!authStore.debeCambiarPassword && to.name === 'primer-acceso') {
    return { name: 'inicio' };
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
