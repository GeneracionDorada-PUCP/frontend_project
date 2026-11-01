import { Calendar } from '@lucide/vue';
import type { RouteRecordRaw } from 'vue-router';

import type { MetaRuta } from '@/shared/router/tipos';

const SeccionesHorarioView = () => import('./views/SeccionesHorarioView.vue');
const ArmadoHorarioView = () => import('./views/ArmadoHorarioView.vue');
const ConfiguracionHorarioView = () => import('./views/ConfiguracionHorarioView.vue');

/**
 * Rutas privadas de los horarios (van bajo el LayoutAutenticado). El Administrador arma y aprueba los
 * horarios de las secciones. La configuración de la jornada es solo del Director y se abre desde su
 * Administración.
 */
export const rutasHorariosPrivadas: RouteRecordRaw[] = [
  {
    path: 'director/administracion/horarios',
    name: 'director-configuracion-horario',
    component: ConfiguracionHorarioView,
    meta: {
      titulo: 'Configuración de horarios',
      roles: ['Director'],
      menu: true,
      menuPadre: 'director-administracion',
      menuActivo: 'director-administracion',
    } satisfies MetaRuta,
  },
  {
    path: 'admin/horarios',
    name: 'admin-horarios',
    component: SeccionesHorarioView,
    meta: {
      titulo: 'Horarios',
      icono: Calendar,
      roles: ['Administrador'],
      menu: true,
      orden: 3,
    } satisfies MetaRuta,
  },
  {
    path: 'admin/horarios/:seccionId',
    name: 'admin-horario-seccion',
    component: ArmadoHorarioView,
    meta: {
      titulo: 'Horario de la sección',
      roles: ['Administrador'],
    } satisfies MetaRuta,
  },
];
