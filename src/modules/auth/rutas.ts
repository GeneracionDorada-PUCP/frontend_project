import { House } from '@lucide/vue';
import type { RouteRecordRaw } from 'vue-router';

import type { MetaRuta } from '@/shared/router/tipos';

const HomeView = () => import('./views/HomeView.vue');
const LoginView = () => import('./views/LoginView.vue');
const PrimerAccesoView = () => import('./views/PrimerAccesoView.vue');
const RecuperarContrasenaView = () => import('./views/RecuperarContrasenaView.vue');
const RestablecerContrasenaView = () => import('./views/RestablecerContrasenaView.vue');
const MenuPrincipalView = () => import('./views/MenuPrincipalView.vue');
const CambiarContrasenaView = () => import('./views/CambiarContrasenaView.vue');

/** Rutas públicas o de acceso especial del módulo auth (sin layout). */
export const rutasAuthPublicas: RouteRecordRaw[] = [
  {
    path: '/',
    name: 'home',
    component: HomeView,
    meta: { titulo: 'Inicio', publica: true } satisfies MetaRuta,
  },
  {
    path: '/login',
    name: 'login',
    component: LoginView,
    meta: { titulo: 'Iniciar sesión', publica: true } satisfies MetaRuta,
  },
  {
    path: '/recuperar-contrasena',
    name: 'recuperar-contrasena',
    component: RecuperarContrasenaView,
    meta: { titulo: 'Recuperar contraseña', publica: true } satisfies MetaRuta,
  },
  {
    // Se abre desde el enlace del correo, con o sin sesión en el navegador.
    path: '/restablecer-contrasena',
    name: 'restablecer-contrasena',
    component: RestablecerContrasenaView,
    meta: { titulo: 'Crear nueva contraseña', publica: true } satisfies MetaRuta,
  },
  {
    path: '/primer-acceso',
    name: 'primer-acceso',
    component: PrimerAccesoView,
    meta: { titulo: 'Establecer contraseña' } satisfies MetaRuta,
  },
];

/** Rutas privadas del módulo auth (van bajo el LayoutAutenticado). */
export const rutasAuthPrivadas: RouteRecordRaw[] = [
  {
    path: 'inicio',
    name: 'inicio',
    component: MenuPrincipalView,
    meta: { titulo: 'Inicio', icono: House, menu: true, orden: 1 } satisfies MetaRuta,
  },
  {
    // Se llega desde la tarjeta «Seguridad» de Mi Perfil, por eso no tiene entrada propia en el menú.
    path: 'mi-perfil/cambiar-contrasena',
    name: 'cambiar-contrasena',
    component: CambiarContrasenaView,
    meta: { titulo: 'Cambiar contraseña' } satisfies MetaRuta,
  },
];
