import { UserCog } from '@lucide/vue';
import type { RouteRecordRaw } from 'vue-router';

import type { MetaRuta } from '@/shared/router/tipos';

const PersonalAdministrativoView = () => import('./views/PersonalAdministrativoView.vue');

/**
 * Ruta privada del módulo de usuarios para el Administrador.
 */
export const rutasUsuariosPrivadas: RouteRecordRaw[] = [
  {
    path: 'admin/personal-administrativo',
    name: 'admin-personal-administrativo',
    component: PersonalAdministrativoView,
    meta: {
      titulo: 'Personal Administrativo',
      icono: UserCog,
      roles: ['Administrador'],
      menu: true,
      orden: 6,
    } satisfies MetaRuta,
  },
];
