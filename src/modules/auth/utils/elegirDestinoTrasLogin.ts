import type { RouteLocationRaw, Router } from 'vue-router';

import { obtenerMetaRuta } from '@/shared/router/tipos';

/**
 * Decide a dónde ir después de iniciar sesión. Vuelve a la pantalla de la que se salió solo si existe y la
 * cuenta que entró puede abrirla: si entró otra cuenta, esa pantalla puede ser de un rol que no tiene y
 * mostraría «No tiene permisos» antes del inicio. En cualquier otro caso va al inicio.
 *
 * @param redirigir pantalla de origen que llegó en la dirección del login, si llegó
 * @param roles roles de la cuenta que acaba de entrar
 */
export function elegirDestinoTrasLogin(
  router: Router,
  redirigir: string | undefined,
  roles: readonly string[],
): RouteLocationRaw {
  if (redirigir === undefined) {
    return { name: 'inicio' };
  }
  const destino = router.resolve(redirigir);
  if (destino.matched.length === 0) {
    return { name: 'inicio' };
  }
  const rolesPermitidos = obtenerMetaRuta(destino).roles;
  const puedeEntrar =
    rolesPermitidos === undefined ||
    rolesPermitidos.length === 0 ||
    rolesPermitidos.some((rol) => roles.includes(rol));
  return puedeEntrar ? redirigir : { name: 'inicio' };
}
