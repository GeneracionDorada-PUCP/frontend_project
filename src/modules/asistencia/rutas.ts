import { ClipboardCheck, FileSpreadsheet } from '@lucide/vue';
import type { RouteRecordRaw } from 'vue-router';

import type { MetaRuta } from '@/shared/router/tipos';

const AsistenciaDiariaView = () => import('./views/AsistenciaDiariaView.vue');
const ReporteAsistenciaView = () => import('./views/ReporteAsistenciaView.vue');

/** Rutas privadas de la asistencia: registro diario y reporte (van bajo el LayoutAutenticado). */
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
  {
    path: 'tutor/asistencia/reporte',
    name: 'tutor-asistencia-reporte',
    component: ReporteAsistenciaView,
    meta: {
      titulo: 'Reportes de asistencia',
      icono: FileSpreadsheet,
      roles: ['Tutor'],
      menu: true,
      orden: 3,
    } satisfies MetaRuta,
  },
];
