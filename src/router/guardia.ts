import type { RouteLocationNormalized } from 'vue-router';

import { obtenerMetaRuta, type MetaRuta } from '@/shared/router/tipos';

/** Resultado de la decisión: dejar pasar o llevar a otra ruta por su nombre. */
export type Decision = true | { name: string; query?: Record<string, string> };

/** Lo que el guard necesita saber de la sesión. */
export interface SesionParaGuardia {
  estaAutenticado: boolean;
  debeCambiarPassword: boolean;
  roles: readonly string[];
}

export type DestinoParaGuardia = Pick<
  RouteLocationNormalized,
  'name' | 'path' | 'fullPath' | 'meta'
>;

/** Pantallas de entrada (login, raíz y pedir el enlace de recuperación) a las que una sesión abierta no vuelve. */
function esPantallaDeEntrada(destino: DestinoParaGuardia): boolean {
  return (
    destino.name === 'login' ||
    destino.name === 'home' ||
    destino.name === 'recuperar-contrasena' ||
    destino.path === '/'
  );
}

/** Una ruta sin roles la visita cualquier sesión; con roles, basta con tener uno de ellos. */
function tieneAcceso(meta: MetaRuta, roles: readonly string[]): boolean {
  return !meta.roles?.length || meta.roles.some((rol) => roles.includes(rol));
}

/**
 * Decide a dónde va la navegación según la sesión. Las reglas se evalúan en este orden:
 * 1. Con sesión abierta, las pantallas de entrada llevan al inicio, o al primer acceso si la
 *    contraseña es temporal.
 * 2. Las rutas públicas se muestran.
 * 3. Sin sesión, se lleva al login recordando a dónde iba.
 * 4. Con contraseña temporal, solo se puede estar en el primer acceso.
 * 5. Con la contraseña ya cambiada, el primer acceso lleva al inicio.
 * 6. Una ruta con roles exige que el usuario tenga alguno de ellos.
 */
export function decidirDestino(destino: DestinoParaGuardia, sesion: SesionParaGuardia): Decision {
  if (sesion.estaAutenticado && esPantallaDeEntrada(destino)) {
    return { name: sesion.debeCambiarPassword ? 'primer-acceso' : 'inicio' };
  }
  const meta = obtenerMetaRuta(destino);
  if (meta.publica === true) {
    return true;
  }
  if (!sesion.estaAutenticado) {
    return { name: 'login', query: { redirigir: destino.fullPath } };
  }
  if (sesion.debeCambiarPassword) {
    return destino.name === 'primer-acceso' ? true : { name: 'primer-acceso' };
  }
  if (destino.name === 'primer-acceso') {
    return { name: 'inicio' };
  }
  return tieneAcceso(meta, sesion.roles) ? true : { name: 'no-autorizado' };
}
