import { Calendar, Settings2 } from '@lucide/vue';
import type { RouteRecordRaw } from 'vue-router';

import type { MetaRuta } from '@/shared/router/tipos';

const SeccionesHorarioView = () => import('./views/SeccionesHorarioView.vue');
const ArmadoHorarioView = () => import('./views/ArmadoHorarioView.vue');
const ConfiguracionHorarioView = () => import('./views/ConfiguracionHorarioView.vue');

/**
 * Rutas privadas del armado de horarios (van bajo el LayoutAutenticado). El Administrador arma y
 * aprueba; el Director puede entrar a verlos pero la opción solo aparece en el menú del
 * Administrador.
 */
export const rutasHorariosPrivadas: RouteRecordRaw[] = [
  {
    path: 'admin/horarios/configuracion',
    name: 'admin-configuracion-horario',
    component: ConfiguracionHorarioView,
    meta: {
      titulo: 'Configuración de horario',
      icono: Settings2,
      roles: ['Administrador'],
      menuActivo: 'admin-horarios',
    } satisfies MetaRuta,
  },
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
      roles: ['Director', 'Administrador'],
      menuRoles: ['Administrador'],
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
      roles: ['Director', 'Administrador'],
    } satisfies MetaRuta,
  },
];
