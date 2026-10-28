import { BookOpen, Calendar, ChartColumn, House, LayoutGrid } from '@lucide/vue';
import type { RouteRecordRaw } from 'vue-router';

import type { MetaRuta } from '@/shared/router/tipos';

const vistaDemo = () => import('@/shared/dev/LayoutDemoView.vue');

/**
 * Rutas de prueba para ver el layout en desarrollo. Solo se registran cuando
 * `import.meta.env.DEV` es verdadero, así que no existen en la compilación de producción.
 */
export const rutasDev: RouteRecordRaw[] = [
  {
    path: '/dev/inicio',
    name: 'dev-inicio',
    component: vistaDemo,
    meta: {
      titulo: 'Inicio',
      icono: House,
      orden: 1,
    } satisfies MetaRuta,
  },
  {
    path: '/dev/cursos',
    name: 'dev-cursos',
    component: vistaDemo,
    meta: {
      titulo: 'Mis cursos',
      icono: BookOpen,
      roles: ['DEMO'],
      menu: true,
      orden: 2,
    } satisfies MetaRuta,
  },
  {
    path: '/dev/notas',
    name: 'dev-notas',
    component: vistaDemo,
    meta: {
      titulo: 'Evaluaciones/Notas',
      icono: ChartColumn,
      roles: ['DEMO'],
      menu: true,
      orden: 3,
    } satisfies MetaRuta,
  },
  {
    path: '/dev/horarios',
    name: 'dev-horarios',
    component: vistaDemo,
    meta: {
      titulo: 'Horarios',
      icono: Calendar,
      roles: ['DEMO'],
      menu: true,
      orden: 4,
    } satisfies MetaRuta,
  },
  {
    path: '/dev/componentes',
    name: 'dev-componentes',
    component: () => import('@/shared/dev/ComponentesDemoView.vue'),
    meta: {
      titulo: 'Componentes',
      icono: LayoutGrid,
      roles: ['DEMO'],
      menu: true,
      orden: 5,
    } satisfies MetaRuta,
  },
  {
    path: '/dev/gestion-periodos-escolares',
    name: 'dev-gestion-periodos-escolares',
    component: () => import('@/modules/estructura-escolar/views/GestionPeriodosEscolaresView.vue'),
    meta: {
      titulo: 'Gestión de períodos escolares',
      roles: ['Director', 'Administrador'],
    } satisfies MetaRuta,
  },
];
