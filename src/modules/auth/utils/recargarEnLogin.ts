import type { Router } from 'vue-router';

/**
 * Lleva al inicio de sesión cargando la aplicación de nuevo. Al cerrar sesión las tiendas conservan los
 * datos de la cuenta anterior; recargar la página los descarta todos, también los de las pantallas que
 * aún no existen, en lugar de reiniciar tienda por tienda.
 */
export function recargarEnLogin(router: Router): void {
  window.location.assign(router.resolve({ name: 'login' }).href);
}
