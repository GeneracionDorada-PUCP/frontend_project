import { UserCog } from '@lucide/vue';
import type { RouteRecordRaw } from 'vue-router';

import type { MetaRuta } from '@/shared/router/tipos';

const PersonalAdministrativoView = () => import('./views/PersonalAdministrativoView.vue');

/**
 * Rutas privadas del módulo de usuarios (van bajo el LayoutAutenticado). El Director y el
 * Administrador entran a la misma pantalla de personal, cada uno con su propia ruta para que la
 * opción del menú quede bajo su sección.
 */
export const rutasUsuariosPrivadas: RouteRecordRaw[] = [
  {
    path: 'director/personal-administrativo',
    name: 'director-personal-administrativo',
    component: PersonalAdministrativoView,
    meta: {
      titulo: 'Personal Administrativo',
      icono: UserCog,
      roles: ['Director'],
      menu: true,
      orden: 5,
    } satisfies MetaRuta,
  },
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
