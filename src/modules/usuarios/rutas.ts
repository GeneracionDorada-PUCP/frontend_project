import { User, UserCog } from '@lucide/vue';
import type { RouteRecordRaw } from 'vue-router';

import type { MetaRuta } from '@/shared/router/tipos';

const PersonalAdministrativoView = () => import('./views/PersonalAdministrativoView.vue');
const RegistrarPersonaView = () => import('./views/RegistrarPersonaView.vue');
const EditarPersonaView = () => import('./views/EditarPersonaView.vue');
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
    path: 'admin/personal-administrativo/nuevo',
    name: 'admin-personal-administrativo-nuevo',
    component: RegistrarPersonaView,
    meta: {
      titulo: 'Registrar persona',
      roles: ['Administrador'],
      // Sin opción propia en el menú: se resalta «Personal administrativo» desde donde se llega.
      menuActivo: 'admin-personal-administrativo',
    } satisfies MetaRuta,
  },
  {
    // Alta de estudiantes separada de «Registrar persona»: sin roles ni cuenta de acceso
    path: 'admin/personal-administrativo/estudiante/nuevo',
    name: 'admin-personal-administrativo-estudiante-nuevo',
    component: RegistrarPersonaView,
    meta: {
      titulo: 'Registrar estudiante',
      roles: ['Administrador'],
      menuActivo: 'admin-personal-administrativo',
    } satisfies MetaRuta,
  },
  {
    path: 'admin/personal-administrativo/editar/:tipo/:id',
    name: 'admin-personal-administrativo-editar',
    component: EditarPersonaView,
    meta: {
      titulo: 'Editar persona',
      roles: ['Administrador'],
      menuActivo: 'admin-personal-administrativo',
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
