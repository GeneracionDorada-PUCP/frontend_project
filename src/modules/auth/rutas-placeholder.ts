import {
  Award,
  BarChart3,
  Calendar,
  CalendarCheck,
  ClipboardCheck,
  ClipboardList,
  CreditCard,
  FileSignature,
  FileSpreadsheet,
  FileText,
  KeyRound,
  School,
  Settings,
  TrendingUp,
  UserCheck,
  UserMinus,
  Users,
} from '@lucide/vue';
import type { RouteRecordRaw } from 'vue-router';

import type { MetaRuta } from '@/shared/router/tipos';

const VistaEnConstruccion = () => import('@/shared/views/VistaEnConstruccion.vue');

/**
 * Rutas temporales de módulos en construcción organizadas por rol.
 * Permiten que la sidebar (`useMenu`) filtre y renderice los accesos correspondientes a cada perfil.
 */
export const rutasPlaceholder: RouteRecordRaw[] = [
  // --- Módulos Director ---
  {
    path: '/director/estructura-academica',
    name: 'director-estructura-academica',
    component: VistaEnConstruccion,
    meta: {
      titulo: 'Estructura académica',
      icono: School,
      roles: ['Director'],
      menu: true,
      orden: 2,
    } satisfies MetaRuta,
  },
  {
    path: '/director/configuracion-evaluacion',
    name: 'director-configuracion-evaluacion',
    component: VistaEnConstruccion,
    meta: {
      titulo: 'Configuración de evaluación',
      icono: Settings,
      roles: ['Director'],
      menu: true,
      orden: 3,
    } satisfies MetaRuta,
  },
  {
    path: '/director/aprobacion-horarios',
    name: 'director-aprobacion-horarios',
    component: VistaEnConstruccion,
    meta: {
      titulo: 'Aprobación de horarios',
      icono: CalendarCheck,
      roles: ['Director'],
      menu: true,
      orden: 4,
    } satisfies MetaRuta,
  },
  {
    path: '/director/consolidados',
    name: 'director-consolidados',
    component: VistaEnConstruccion,
    meta: {
      titulo: 'Consolidados y reportes',
      icono: BarChart3,
      roles: ['Director'],
      menu: true,
      orden: 5,
    } satisfies MetaRuta,
  },
  {
    path: '/director/promocion',
    name: 'director-promocion',
    component: VistaEnConstruccion,
    meta: {
      titulo: 'Promoción y actas',
      icono: Award,
      roles: ['Director'],
      menu: true,
      orden: 6,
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
      menu: true,
      orden: 7,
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
      menu: true,
      orden: 8,
    } satisfies MetaRuta,
  },
  {
    path: '/admin/pagos',
    name: 'admin-pagos',
    component: VistaEnConstruccion,
    meta: {
      titulo: 'Pagos y pensiones',
      icono: CreditCard,
      roles: ['Director', 'Administrador'],
      menu: true,
      orden: 9,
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
      menu: true,
      orden: 10,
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
      menu: true,
      orden: 11,
    } satisfies MetaRuta,
  },

  // --- Módulos Docente ---
  {
    path: '/docente/rendimiento',
    name: 'docente-rendimiento',
    component: VistaEnConstruccion,
    meta: {
      titulo: 'Rendimiento de estudiantes',
      icono: TrendingUp,
      roles: ['Docente'],
      menu: true,
      orden: 2,
    } satisfies MetaRuta,
  },
  {
    path: '/docente/entregables',
    name: 'docente-entregables',
    component: VistaEnConstruccion,
    meta: {
      titulo: 'Entregables y evidencias',
      icono: FileText,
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
      menu: true,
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
      menu: true,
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
