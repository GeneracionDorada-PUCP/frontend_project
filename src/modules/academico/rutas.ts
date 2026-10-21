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
      menuRoles: ['Director'],
      orden: 6,
    } satisfies MetaRuta,
    children: [
      {
        path: 'configuracion-academica',
        name: 'director-configuracion-academica',
        component: ConfiguracionAcademicaView,
        meta: {
          titulo: 'Configuración académica',
          roles: ['Director', 'Administrador'],
        } satisfies MetaRuta,
      },
    ],
  },
];

/** Acceso del Administrador al módulo académico compartido con la ruta de Administración. */
rutasAcademicoPrivadas.push({
  path: 'admin/gestion-academica',
  name: 'admin-gestion-academica',
  redirect: { name: 'director-configuracion-academica' },
  meta: {
    titulo: 'Gestión Académica',
    icono: Settings,
    roles: ['Administrador'],
    menu: true,
    orden: 5,
  } satisfies MetaRuta,
});
