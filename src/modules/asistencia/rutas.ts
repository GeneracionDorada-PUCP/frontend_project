import { ClipboardCheck } from '@lucide/vue';
import type { RouteRecordRaw } from 'vue-router';

import type { MetaRuta } from '@/shared/router/tipos';

const AsistenciaDiariaView = () => import('./views/AsistenciaDiariaView.vue');

/** Rutas privadas de la asistencia diaria (van bajo el LayoutAutenticado). */
export const rutasAsistenciaPrivadas: RouteRecordRaw[] = [
  {
    path: 'tutor/asistencia',
    name: 'tutor-asistencia',
    component: AsistenciaDiariaView,
    meta: {
      titulo: 'Registro de asistencia',
      icono: ClipboardCheck,
      roles: ['Tutor'],
      menu: true,
      orden: 2,
    } satisfies MetaRuta,
  },
];
