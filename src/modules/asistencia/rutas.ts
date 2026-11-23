import { ClipboardCheck, FileSignature } from '@lucide/vue';
import type { RouteRecordRaw } from 'vue-router';

import type { MetaRuta } from '@/shared/router/tipos';

const AsistenciaDiariaView = () => import('./views/AsistenciaDiariaView.vue');
const ReporteAsistenciaView = () => import('./views/ReporteAsistenciaView.vue');
const JustificacionesView = () => import('./views/JustificacionesView.vue');

/** Rutas privadas de la asistencia: registro diario, reporte y justificaciones (van bajo el LayoutAutenticado). */
export const rutasAsistenciaPrivadas: RouteRecordRaw[] = [
  {
    path: 'tutor/asistencia',
    name: 'tutor-asistencia',
    component: AsistenciaDiariaView,
    meta: {
      titulo: 'Asistencia de mi tutoría',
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
      titulo: 'Reporte de asistencia',
      roles: ['Tutor'],
      // Es una pestaña de la asistencia: en el menú sigue resaltada la opción de la asistencia de la tutoría.
      menuActivo: 'tutor-asistencia',
    } satisfies MetaRuta,
  },
  {
    path: 'tutor/asistencia/justificaciones',
    name: 'tutor-asistencia-justificaciones',
    component: JustificacionesView,
    meta: {
      titulo: 'Justificaciones',
      icono: FileSignature,
      roles: ['Tutor'],
      menu: true,
      orden: 6,
    } satisfies MetaRuta,
  },
];
