import { Settings } from '@lucide/vue';
import type { RouteRecordRaw } from 'vue-router';

import type { MetaRuta } from '@/shared/router/tipos';

const ConfiguracionAcademicaView = () => import('./views/ConfiguracionAcademicaView.vue');

/**
 * Rutas privadas de Administración del Director (van bajo el LayoutAutenticado). La opción
 * "Administración" del menú lleva a la configuración académica (AC-H22 y AC-H23).
 */
export const rutasAcademicoPrivadas: RouteRecordRaw[] = [
  {
    path: 'director/administracion',
    name: 'director-administracion',
    redirect: { name: 'director-configuracion-academica' },
    meta: {
      titulo: 'Administración',
      icono: Settings,
      roles: ['Director'],
      menu: true,
      orden: 6,
    } satisfies MetaRuta,
    children: [
      {
        path: 'configuracion-academica',
        name: 'director-configuracion-academica',
        component: ConfiguracionAcademicaView,
        meta: { titulo: 'Configuración académica', roles: ['Director'] } satisfies MetaRuta,
      },
    ],
  },
  {
  path: 'docente/registro-entregables',
  name: 'docente-cursos-entregables',
  component: () => import('./views/CursosAsignadosView.vue'),
  meta: {
    titulo: 'Mis cursos asignados',
    roles: ['Docente'],
  } satisfies MetaRuta,
},
{
  path: 'docente/registro-entregables/:asignacionCursoId',
  name: 'docente-registro-entregables',
  component: () => import('./views/RegistroEntregablesView.vue'),
  meta: {
    titulo: 'Registro de entregables',
    roles: ['Docente'],
  } satisfies MetaRuta,
},
];
