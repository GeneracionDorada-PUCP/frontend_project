import { User, UserCog } from '@lucide/vue';
import type { RouteRecordRaw } from 'vue-router';

import type { MetaRuta } from '@/shared/router/tipos';

const PersonalAdministrativoView = () => import('./views/PersonalAdministrativoView.vue');
const MiPerfilView = () => import('./views/MiPerfilView.vue');

/**
 * Rutas privadas del módulo de usuarios.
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
  {
    path: 'mi-perfil',
    name: 'mi-perfil',
    component: MiPerfilView,
    meta: {
      titulo: 'Mi Perfil',
      icono: User,
      menu: true,
      orden: 99,
    } satisfies MetaRuta,
  },
];
