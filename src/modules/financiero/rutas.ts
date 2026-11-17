import { CreditCard, Wallet } from '@lucide/vue';
import type { RouteRecordRaw } from 'vue-router';

import type { MetaRuta } from '@/shared/router/tipos';

/**
 * Rutas de "Pagos y pensiones" del apoderado: estado de cuenta por hijo y periodo, detalle de un
 * cobro, pago por la pasarela (AD-H06) y comprobante digital. Reemplaza el placeholder
 * "Estado de pagos" con el nombre y el orden del prototipo.
 */
const ROLES_ADMINISTRACION = ['Director', 'Administrador'];

export const rutasFinanciero: RouteRecordRaw[] = [
  // --- Pagos del administrador: reporte (AD-H12) y cobros adicionales (AD-H11) ---
  {
    path: '/admin/pagos',
    name: 'admin-pagos',
    component: () => import('./views/PagosAdminView.vue'),
    meta: {
      titulo: 'Pagos',
      icono: Wallet,
      roles: ROLES_ADMINISTRACION,
      menuRoles: ['Administrador'],
      menu: true,
      orden: 4,
    } satisfies MetaRuta,
  },
  {
    // Va antes de la ruta con parámetro para que "nuevo" no se tome como un id
    path: '/admin/pagos/cobros/nuevo',
    name: 'admin-pagos-cobro-nuevo',
    component: () => import('./views/NuevoCobroAdicionalView.vue'),
    meta: { titulo: 'Nuevo cobro adicional', roles: ROLES_ADMINISTRACION } satisfies MetaRuta,
  },
  {
    path: '/admin/pagos/cobros/:id',
    name: 'admin-pagos-cobro-detalle',
    component: () => import('./views/DetalleCobroAdicionalView.vue'),
    meta: { titulo: 'Detalle del cobro adicional', roles: ROLES_ADMINISTRACION } satisfies MetaRuta,
  },
  {
    path: '/admin/pagos/estudiantes/:matriculaId',
    name: 'admin-pagos-estudiante',
    component: () => import('./views/DetalleFinancieroEstudianteView.vue'),
    meta: { titulo: 'Detalle financiero', roles: ROLES_ADMINISTRACION } satisfies MetaRuta,
  },

  // --- Apoderado ---
  {
    path: '/apoderado/pagos',
    name: 'apoderado-pagos',
    component: () => import('./views/EstadoCuentaView.vue'),
    meta: {
      titulo: 'Pagos y pensiones',
      icono: CreditCard,
      roles: ['Apoderado'],
      menu: true,
      orden: 6,
    } satisfies MetaRuta,
  },
  {
    // Va antes de la ruta con parámetro para que "resultado" no se tome como un id
    path: '/apoderado/pagos/resultado',
    name: 'apoderado-pago-resultado',
    component: () => import('./views/ResultadoPagoView.vue'),
    meta: { titulo: 'Confirmación de pago', roles: ['Apoderado'] } satisfies MetaRuta,
  },
  {
    path: '/apoderado/pagos/cobros/:obligacionId',
    name: 'apoderado-pago-detalle',
    component: () => import('./views/DetallePagoView.vue'),
    meta: { titulo: 'Detalle del pago', roles: ['Apoderado'] } satisfies MetaRuta,
  },
  {
    path: '/apoderado/pagos/cobros/:obligacionId/pagar',
    name: 'apoderado-pago-realizar',
    component: () => import('./views/RealizarPagoView.vue'),
    meta: { titulo: 'Realizar pago', roles: ['Apoderado'] } satisfies MetaRuta,
  },
  {
    path: '/comprobantes/:id',
    name: 'comprobante-pago',
    component: () => import('./views/ComprobantePagoView.vue'),
    meta: {
      titulo: 'Comprobante de pago',
      roles: ['Apoderado', 'Director', 'Administrador'],
    } satisfies MetaRuta,
  },
];
