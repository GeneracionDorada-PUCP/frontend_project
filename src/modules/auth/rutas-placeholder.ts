import {
  BarChart3,
  BookOpen,
  Calendar,
  ChartColumn,
  ClipboardCheck,
  CreditCard,
  FileSignature,
  KeyRound,
  UserCheck,
  UserMinus,
  Users,
} from '@lucide/vue';
import type { RouteRecordRaw } from 'vue-router';

import type { MetaRuta } from '@/shared/router/tipos';

const VistaEnConstruccion = () => import('@/shared/views/VistaEnConstruccion.vue');
<<<<<<< Updated upstream
const CalificacionesView = () => import('@/modules/academico/views/CalificacionesView.vue');
const PersonalAdministrativoView = () =>
  import('@/modules/usuarios/views/PersonalAdministrativoView.vue');
const LibretaNotasView = () => import('@/modules/academico/views/LibretaNotasView.vue');
=======
const LibretaNotasView = () => import('@/modules/academico/views/LibretaNotasView.vue');
const MisCursosNotasView = () => import('@/modules/academico/views/MisCursosNotasView.vue');
>>>>>>> Stashed changes

/**
 * Rutas temporales de módulos en construcción organizadas por rol. Todas muestran
 * `VistaEnConstruccion` y sirven de guía para que el menú lateral (`useMenu`) tenga la estructura
 * de cada perfil. Cuando un módulo implementa una pantalla, su ruta se declara en el `rutas.ts`
 * de ese módulo y la entrada de aquí se quita.
 */
export const rutasPlaceholder: RouteRecordRaw[] = [
  // --- Módulos Director ---
  // Menú del Director: Inicio, Mis cursos, Evaluaciones/Notas, Asistencia, Personal Administrativo
  // y Administración. Personal Administrativo vive en `modules/usuarios/rutas.ts` y Administración
  // en `modules/academico/rutas.ts` (configuración académica).
  {
    path: '/director/mis-cursos',
    name: 'director-mis-cursos',
    component: VistaEnConstruccion,
    meta: {
      titulo: 'Mis cursos',
      icono: BookOpen,
      roles: ['Director'],
      menu: true,
      orden: 2,
    } satisfies MetaRuta,
  },
  {
    path: '/director/evaluaciones-notas',
    name: 'director-evaluaciones-notas',
    component: LibretaNotasView,
    meta: {
      titulo: 'Evaluaciones/Notas',
      icono: ChartColumn,
      roles: ['Director'],
      menu: true,
      orden: 3,
    } satisfies MetaRuta,
  },
  {
    path: '/director/asistencia',
    name: 'director-asistencia',
    component: VistaEnConstruccion,
    meta: {
      titulo: 'Asistencia',
      icono: ClipboardCheck,
      roles: ['Director'],
      menu: true,
      orden: 4,
    } satisfies MetaRuta,
  },

  // --- Módulos Administrador (Director y Administrador) ---
  {
    path: '/admin/estudiantes-apoderados',
    name: 'admin-estudiantes-apoderados',
    component: VistaEnConstruccion,
    meta: {
      titulo: 'Estudiantes y apoderados',
      icono: Users,
      roles: ['Director', 'Administrador'],
      menuRoles: ['Administrador'],
      menu: false,
    } satisfies MetaRuta,
  },
  // Matrícula (admin-matricula) vive en `modules/matricula/rutas.ts`.
  {
    path: '/admin/pagos',
    name: 'admin-pagos',
    component: VistaEnConstruccion,
    meta: {
      titulo: 'Pagos',
      icono: CreditCard,
      roles: ['Director', 'Administrador'],
      menuRoles: ['Administrador'],
      menu: true,
      orden: 4,
    } satisfies MetaRuta,
  },
  {
    path: '/admin/credenciales-apoderado',
    name: 'admin-credenciales-apoderado',
    component: VistaEnConstruccion,
    meta: {
      titulo: 'Credenciales de apoderado',
      icono: KeyRound,
      roles: ['Director', 'Administrador'],
      menuRoles: ['Administrador'],
      menu: false,
    } satisfies MetaRuta,
  },
  {
    path: '/admin/retiros',
    name: 'admin-retiros',
    component: VistaEnConstruccion,
    meta: {
      titulo: 'Retiros y bajas',
      icono: UserMinus,
      roles: ['Director', 'Administrador'],
      menuRoles: ['Administrador'],
      menu: false,
    } satisfies MetaRuta,
  },
  {
    path: '/admin/libreta-notas',
    name: 'admin-libreta-notas',
    component: LibretaNotasView,
<<<<<<< Updated upstream
=======
    meta: {
      titulo: 'Libreta de notas',
      icono: BarChart3,
      roles: ['Administrador'],
      menu: true,
      orden: 5,
    } satisfies MetaRuta,
  },
  {
    path: '/admin/usuarios-permisos',
    name: 'admin-usuarios-permisos',
    component: VistaEnConstruccion,
>>>>>>> Stashed changes
    meta: {
      titulo: 'Libreta de notas',
      icono: BarChart3,
      roles: ['Administrador'],
      menu: true,
      orden: 5,
    } satisfies MetaRuta,
  },
  // Personal Administrativo (admin-personal-administrativo) vive en `modules/usuarios/rutas.ts`.

  // --- Módulos Docente ---
<<<<<<< Updated upstream
  // Mis cursos vive en `modules/academico/rutas.ts` (cursos asignados y entregables).
=======
  {
    path: '/docente/rendimiento',
    name: 'docente-rendimiento',
    component: MisCursosNotasView,
    meta: {
      titulo: 'Mis cursos',
      icono: BookOpen,
      roles: ['Docente', 'Tutor'],
      menu: true,
      orden: 2,
    } satisfies MetaRuta,
  },
>>>>>>> Stashed changes
  {
    path: '/docente/entregables',
    name: 'docente-entregables',
    component: CalificacionesView,
    meta: {
      titulo: 'Evaluaciones/Notas',
      icono: ChartColumn,
      roles: ['Docente'],
      menu: true,
      orden: 3,
    } satisfies MetaRuta,
  },
  {
    path: '/docente/libreta',
    name: 'docente-libreta',
    component: LibretaNotasView,
    meta: {
      titulo: 'Libreta de notas',
      icono: BarChart3,
      roles: ['Docente', 'Tutor'],
      menu: false,
      orden: 4,
    } satisfies MetaRuta,
  },
  {
    path: '/docente/horario',
    name: 'docente-horario',
    component: VistaEnConstruccion,
    meta: {
      titulo: 'Mi horario',
      icono: Calendar,
      roles: ['Docente'],
      menu: true,
      orden: 5,
    } satisfies MetaRuta,
  },
  {
    path: '/docente/excepciones',
    name: 'docente-excepciones',
    component: VistaEnConstruccion,
    meta: {
      titulo: 'Excepciones de asistencia',
      icono: UserCheck,
      roles: ['Docente'],
      menu: false,
      orden: 6,
    } satisfies MetaRuta,
  },

  // --- Módulos Tutor ---
  {
    path: '/tutor/justificaciones',
    name: 'tutor-justificaciones',
    component: VistaEnConstruccion,
    meta: {
      titulo: 'Justificaciones',
      icono: FileSignature,
      roles: ['Tutor'],
      menu: true,
      orden: 6,
    } satisfies MetaRuta,
  },

  // --- Módulos Estudiante ---
  {
    path: '/estudiante/libreta',
    name: 'estudiante-libreta',
    component: VistaEnConstruccion,
    meta: {
      titulo: 'Mi libreta',
      icono: BarChart3,
      roles: ['Estudiante'],
      menu: true,
      orden: 2,
    } satisfies MetaRuta,
  },
  {
    path: '/estudiante/horario',
    name: 'estudiante-horario',
    component: VistaEnConstruccion,
    meta: {
      titulo: 'Mi horario',
      icono: Calendar,
      roles: ['Estudiante'],
      menu: true,
      orden: 3,
    } satisfies MetaRuta,
  },
  {
    path: '/estudiante/asistencia',
    name: 'estudiante-asistencia',
    component: VistaEnConstruccion,
    meta: {
      titulo: 'Mi asistencia',
      icono: ClipboardCheck,
      roles: ['Estudiante'],
      menu: true,
      orden: 4,
    } satisfies MetaRuta,
  },

  // --- Módulos Apoderado ---
  {
    path: '/apoderado/libreta',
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
  {
    path: '/apoderado/horario',
    name: 'apoderado-horario',
    component: VistaEnConstruccion,
    meta: {
      titulo: 'Horario de mi representado',
      icono: Calendar,
      roles: ['Apoderado'],
      menu: true,
      orden: 3,
    } satisfies MetaRuta,
  },
  {
    path: '/apoderado/asistencia',
    name: 'apoderado-asistencia',
    component: VistaEnConstruccion,
    meta: {
      titulo: 'Asistencia de mi representado',
      icono: ClipboardCheck,
      roles: ['Apoderado'],
      menu: true,
      orden: 4,
    } satisfies MetaRuta,
  },
  // Matrícula (apoderado-matricula) y Pagos y pensiones (apoderado-pagos) viven en
  // `modules/matricula/rutas.ts` y `modules/financiero/rutas.ts`.
];
