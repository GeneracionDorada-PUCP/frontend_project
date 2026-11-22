import { BarChart3, BookOpen, ChartColumn, ClipboardList, Settings } from '@lucide/vue';
import type { RouteRecordRaw } from 'vue-router';

import type { MetaRuta } from '@/shared/router/tipos';
import {
  rutaConfiguracionEspacios,
  rutaConfiguracionCurricular,
  rutaConfiguracionSecciones,
} from '@/modules/estructura-escolar/rutas';

const ConfiguracionAcademicaView = () => import('./views/ConfiguracionAcademicaView.vue');
const AdministracionView = () => import('./views/AdministracionView.vue');
const CalificacionesView = () => import('./views/CalificacionesView.vue');
const CierreGeneralView = () => import('./views/CierreGeneralView.vue');
const LibretaNotasView = () => import('./views/LibretaNotasView.vue');
const ConfiguracionFinancieraView = () =>
  import('@/modules/financiero/views/ConfiguracionFinancieraView.vue');
/**
 * Rutas privadas del módulo académico (van bajo el LayoutAutenticado). La opción
 * "Configuración" del menú concentra las configuraciones institucionales del Director.
 */
export const rutasAcademicoPrivadas: RouteRecordRaw[] = [
  {
    path: 'director/administracion',
    name: 'director-administracion',
    component: AdministracionView,
    meta: {
      titulo: 'Configuración',
      icono: Settings,
      roles: ['Director'],
      menu: true,
      menuRoles: ['Director'],
      orden: 6,
    } satisfies MetaRuta,
    children: [
      rutaConfiguracionSecciones,
      rutaConfiguracionEspacios,
      {
        path: 'configuracion-academica',
        name: 'director-configuracion-academica',
        component: ConfiguracionAcademicaView,
        meta: {
          titulo: 'Configuración académica',
          roles: ['Director'],
          menu: true,
          menuPadre: 'director-administracion',
          menuActivo: 'director-administracion',
        } satisfies MetaRuta,
      },
      rutaConfiguracionCurricular,
      {
        path: 'configuracion-financiera',
        name: 'director-configuracion-financiera',
        component: ConfiguracionFinancieraView,
        meta: {
          titulo: 'Configuración de años escolares',
          roles: ['Director'],
          menu: true,
          menuPadre: 'director-administracion',
          menuActivo: 'director-administracion',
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
        component: () => import('./views/CursosAsignadosView.vue'),
        meta: { titulo: 'Mis cursos', roles: ['Docente', 'Tutor'] } satisfies MetaRuta,
      },
      {
        path: ':asignacionCursoId',
        alias: '/docente/rendimiento/:asignacionCursoId',
        name: 'docente-registro-entregables',
        component: () => import('./views/RegistroEntregablesView.vue'),
        meta: {
          titulo: 'Registro de entregables',
          roles: ['Docente', 'Tutor'],
        } satisfies MetaRuta,
      },
    ],
  },
  {
    path: 'docente/entregables',
    name: 'docente-entregables',
    component: CalificacionesView,
    meta: {
      titulo: 'Evaluaciones/Notas',
      icono: ChartColumn,
      roles: ['Docente', 'Tutor'],
      menu: true,
      orden: 3,
    } satisfies MetaRuta,
  },
  {
    path: 'director/academico',
    name: 'director-academico',
    redirect: { name: 'director-evaluaciones-notas' },
    meta: {
      titulo: 'Académico',
      icono: ChartColumn,
      roles: ['Director'],
      menu: true,
      orden: 3,
    } satisfies MetaRuta,
    children: [
      {
        path: 'evaluaciones-notas',
        name: 'director-evaluaciones-notas',
        component: CierreGeneralView,
        meta: {
          titulo: 'Evaluaciones/Notas',
          roles: ['Director'],
          menu: true,
          menuPadre: 'director-academico',
          menuActivo: 'director-academico',
        } satisfies MetaRuta,
      },
      {
        path: 'situacion-promocion',
        name: 'director-situacion-promocion',
        component: () => import('./views/SituacionPromocionView.vue'),
        meta: {
          titulo: 'Situación y promoción',
          roles: ['Director'],
          menu: true,
          menuPadre: 'director-academico',
          menuActivo: 'director-academico',
        } satisfies MetaRuta,
      },
    ],
  },
  {
    // El Docente la consulta desde cada curso; el menú solo la ofrece a quien no tiene esa entrada.
    path: 'docente/libreta',
    name: 'docente-libreta',
    component: LibretaNotasView,
    meta: {
      titulo: 'Libreta de mi sección',
      icono: ClipboardList,
      roles: ['Tutor'],
      menu: true,
      menuRoles: ['Tutor'],
      orden: 4,
    } satisfies MetaRuta,
  },
  {
    path: 'admin/libreta-notas',
    name: 'admin-libreta-notas',
    component: LibretaNotasView,
    meta: {
      titulo: 'Libreta de notas',
      icono: BarChart3,
      roles: ['Administrador'],
      menu: true,
      orden: 5,
    } satisfies MetaRuta,
  },
  {
    path: 'apoderado/libreta',
    name: 'apoderado-libreta',
    component: LibretaNotasView,
    meta: {
      titulo: 'Libreta de mi representado',
      icono: BarChart3,
      roles: ['Apoderado'],
      menu: true,
      orden: 2,
    } satisfies MetaRuta,
  },
];
