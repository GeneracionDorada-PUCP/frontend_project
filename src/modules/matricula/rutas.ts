import { ClipboardCheck, ClipboardList } from '@lucide/vue';
import type { RouteRecordRaw } from 'vue-router';

import type { MetaRuta } from '@/shared/router/tipos';

const ROLES_ADMINISTRACION = ['Director', 'Administrador'];

/**
 * Rutas del proceso de matrícula (Iteración 1):
 * - Apoderado: inicia la matrícula de sus hijos (continuidad) o inscribe a uno nuevo (admisión),
 *   actualiza la ficha y la envía a revisión (AD-H01, AD-H02, AD-H05).
 * - Encargado: gestión de matrículas, revisión de fichas, descuento y aprobación con emisión de la
 *   orden de pago (AD-H01, AD-H02, AD-H04).
 * "Matrícula" del administrador conserva el nombre, título y orden del placeholder anterior.
 */
export const rutasMatricula: RouteRecordRaw[] = [
  {
    path: '/admin/matricula',
    name: 'admin-matricula',
    component: () => import('./views/GestionMatriculasView.vue'),
    meta: {
      titulo: 'Matrícula',
      icono: ClipboardList,
      roles: ROLES_ADMINISTRACION,
      menuRoles: ['Administrador'],
      menu: true,
      orden: 2,
    } satisfies MetaRuta,
  },
  {
    path: '/admin/matricula/:id/revision',
    name: 'admin-matricula-revision',
    component: () => import('./views/RevisionFichaView.vue'),
    meta: {
      titulo: 'Revisión de ficha de matrícula',
      roles: ROLES_ADMINISTRACION,
    } satisfies MetaRuta,
  },
  {
    path: '/apoderado/matricula',
    name: 'apoderado-matricula',
    component: () => import('./views/MatriculaFamiliaView.vue'),
    meta: {
      titulo: 'Matrícula',
      icono: ClipboardCheck,
      roles: ['Apoderado'],
      menu: true,
      orden: 5,
    } satisfies MetaRuta,
  },
  {
    // Va antes de la ruta con parámetro para que "nuevo" no se tome como un id
    path: '/apoderado/matricula/nuevo',
    name: 'apoderado-matricula-nuevo',
    component: () => import('./views/InscribirEstudianteView.vue'),
    meta: { titulo: 'Inscribir nuevo estudiante', roles: ['Apoderado'] } satisfies MetaRuta,
  },
  {
    path: '/apoderado/matricula/:estudianteId/ficha',
    name: 'apoderado-matricula-ficha',
    component: () => import('./views/FichaMatriculaView.vue'),
    meta: {
      titulo: 'Verificación y actualización de datos',
      roles: ['Apoderado'],
    } satisfies MetaRuta,
  },
  {
    path: '/matriculas/gestion/nuevo',
    name: 'admin-matricula-nuevo',
    component: () => import('@/modules/matricula/views/InscribirEstudianteAdminView.vue'),
    meta: {
      titulo: 'Inscribir estudiante',
      roles: ROLES_ADMINISTRACION,
    } satisfies MetaRuta,
  },
];
