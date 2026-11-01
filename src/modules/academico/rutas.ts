import { BookOpen, Settings } from '@lucide/vue';
import type { RouteRecordRaw } from 'vue-router';

import type { MetaRuta } from '@/shared/router/tipos';

const ConfiguracionAcademicaView = () => import('./views/ConfiguracionAcademicaView.vue');
const MisCursosNotasView = () => import('./views/MisCursosNotasView.vue');

/**
 * Rutas privadas del módulo académico (van bajo el LayoutAutenticado). La opción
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
  {
    path: 'docente/registro-entregables',
    name: 'docente-rendimiento',
    redirect: { name: 'docente-cursos-entregables' },
    meta: {
      titulo: 'Mis cursos',
      icono: BookOpen,
      roles: ['Docente', 'Tutor'],
      menu: true,
      orden: 2,
    } satisfies MetaRuta,
    children: [
      {
        path: '',
        alias: '/docente/rendimiento',
        name: 'docente-cursos-entregables',
        component: MisCursosNotasView,
        meta: { titulo: 'Mis cursos', roles: ['Docente', 'Tutor'] } satisfies MetaRuta,
      },
      {
        path: ':asignacionCursoId',
        alias: '/docente/rendimiento/:asignacionCursoId',
        name: 'docente-registro-entregables',
        component: () => import('./views/RegistroEntregablesView.vue'),
        meta: {
          titulo: 'Registro de entregables',
          roles: ['Docente'],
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
