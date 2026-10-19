import { Calendar } from '@lucide/vue';
import type { RouteRecordRaw } from 'vue-router';

import type { MetaRuta } from '@/shared/router/tipos';

const SeccionesHorarioView = () => import('./views/SeccionesHorarioView.vue');
const ArmadoHorarioView = () => import('./views/ArmadoHorarioView.vue');

/**
 * Rutas privadas del armado de horarios (van bajo el LayoutAutenticado). El Administrador arma y
 * aprueba; el Director puede entrar a verlos pero la opción solo aparece en el menú del
 * Administrador.
 */
export const rutasHorariosPrivadas: RouteRecordRaw[] = [
  {
    path: 'admin/horarios',
    name: 'admin-horarios',
    component: SeccionesHorarioView,
    meta: {
      titulo: 'Horarios',
      icono: Calendar,
      roles: ['Director', 'Administrador'],
      menuRoles: ['Administrador'],
      menu: true,
      orden: 12,
    } satisfies MetaRuta,
  },
  {
    path: 'admin/horarios/:seccionId',
    name: 'admin-horario-seccion',
    component: ArmadoHorarioView,
    meta: {
      titulo: 'Horario de la sección',
      roles: ['Director', 'Administrador'],
    } satisfies MetaRuta,
  },
];
