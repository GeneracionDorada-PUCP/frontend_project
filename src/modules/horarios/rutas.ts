import { Calendar } from '@lucide/vue';
import type { RouteRecordRaw } from 'vue-router';

import type { MetaRuta } from '@/shared/router/tipos';

const SeccionesHorarioView = () => import('./views/SeccionesHorarioView.vue');
const ArmadoHorarioView = () => import('./views/ArmadoHorarioView.vue');
const ConfiguracionHorarioView = () => import('./views/ConfiguracionHorarioView.vue');
const MiHorarioView = () => import('./views/MiHorarioView.vue');

/**
 * Rutas privadas de los horarios (van bajo el LayoutAutenticado). El Administrador arma y aprueba los
 * horarios de las secciones. La configuración de la jornada es solo del Director y se abre desde su
 * Administración. El Docente consulta su propio horario aprobado en «Mi horario».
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
      menuActivo: 'admin-horarios',
    } satisfies MetaRuta,
  },
  {
    path: 'docente/horario',
    name: 'docente-horario',
    component: MiHorarioView,
    meta: {
      titulo: 'Mi horario',
      icono: Calendar,
      roles: ['Docente'],
      menu: true,
      orden: 5,
    } satisfies MetaRuta,
  },
];
