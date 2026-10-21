import {
  BarChart3,
  BookOpen,
  Calendar,
  ChartColumn,
  ClipboardCheck,
  ClipboardList,
  CreditCard,
  FileSignature,
  FileSpreadsheet,
  KeyRound,
  UserCheck,
  UserCog,
  UserMinus,
  Users,
} from '@lucide/vue';
import type { RouteRecordRaw } from 'vue-router';

import type { MetaRuta } from '@/shared/router/tipos';

const VistaEnConstruccion = () => import('@/shared/views/VistaEnConstruccion.vue');
const CalificacionesView = () => import('@/modules/academico/views/CalificacionesView.vue');

/**
 * Rutas temporales de módulos en construcción organizadas por rol.
 * Permiten que la sidebar (`useMenu`) filtre y renderice los accesos correspondientes a cada perfil.
 */
export const rutasPlaceholder: RouteRecordRaw[] = [
  // --- Módulos Director ---
  // Menú del Director: Inicio, Mis cursos, Evaluaciones/Notas, Asistencia, Usuarios y permisos y
  // Administración. Esta última vive en `modules/academico/rutas.ts` (configuración académica).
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
    component: VistaEnConstruccion,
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
  {
    path: '/director/usuarios-permisos',
    name: 'director-usuarios-permisos',
    component: VistaEnConstruccion,
    meta: {
      titulo: 'Usuarios y permisos',
      icono: UserCog,
      roles: ['Director'],
      menu: true,
      orden: 5,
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
  {
    path: '/admin/matricula',
    name: 'admin-matricula',
    component: VistaEnConstruccion,
    meta: {
      titulo: 'Matrícula',
      icono: ClipboardList,
      roles: ['Director', 'Administrador'],
      menuRoles: ['Administrador'],
      menu: true,
      orden: 2,
    } satisfies MetaRuta,
  },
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
    path: '/admin/usuarios-permisos',
    name: 'admin-usuarios-permisos',
    component: VistaEnConstruccion,
    meta: {
      titulo: 'Usuarios y permisos',
      icono: UserCog,
      roles: ['Administrador'],
      menu: true,
      orden: 6,
    } satisfies MetaRuta,
  },

  // --- Módulos Docente ---
  {
    path: '/docente/rendimiento',
    name: 'docente-rendimiento',
    component: VistaEnConstruccion,
    meta: {
      titulo: 'Mis cursos',
      icono: BookOpen,
      roles: ['Docente'],
      menu: true,
      orden: 2,
    } satisfies MetaRuta,
  },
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
    component: VistaEnConstruccion,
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
      roles: ['Docente', 'Tutor'],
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
    path: '/tutor/asistencia',
    name: 'tutor-asistencia',
    component: VistaEnConstruccion,
    meta: {
      titulo: 'Registro de asistencia',
      icono: ClipboardCheck,
      roles: ['Tutor'],
      menu: true,
      orden: 2,
    } satisfies MetaRuta,
  },
  {
    path: '/tutor/reportes-asistencia',
    name: 'tutor-reportes-asistencia',
    component: VistaEnConstruccion,
    meta: {
      titulo: 'Reportes de asistencia',
      icono: FileSpreadsheet,
      roles: ['Tutor'],
      menu: true,
      orden: 3,
    } satisfies MetaRuta,
  },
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
    component: VistaEnConstruccion,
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
  {
    path: '/apoderado/pagos',
    name: 'apoderado-pagos',
    component: VistaEnConstruccion,
    meta: {
      titulo: 'Estado de pagos',
      icono: CreditCard,
      roles: ['Apoderado'],
      menu: true,
      orden: 5,
    } satisfies MetaRuta,
  },
  {
    path: '/apoderado/verificar-datos',
    name: 'apoderado-verificar-datos',
    component: VistaEnConstruccion,
    meta: {
      titulo: 'Verificar datos',
      icono: UserCheck,
      roles: ['Apoderado'],
      menu: true,
      orden: 6,
    } satisfies MetaRuta,
  },
];
