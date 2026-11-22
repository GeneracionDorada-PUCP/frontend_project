import type { Router } from 'vue-router';

import { recargarEnLogin } from '@/modules/auth/utils/recargarEnLogin';

interface SesionLocal {
  estaAutenticado: boolean;
  limpiarSesion: (tokenInvalido: string) => void;
}

/** Código con que el servidor rechaza un token que se cerró antes de vencer. */
const CODIGO_SESION_CERRADA = 'SESION_CERRADA';

/** Código con que el servidor rechaza la sesión de una cuenta que la administración bloqueó. */
const CODIGO_CUENTA_BLOQUEADA = 'CUENTA_BLOQUEADA';

/** Motivo que viaja al login según el código con que el servidor rechazó el token. */
function motivoDeSesionInvalida(codigo: string | undefined): string {
  if (codigo === CODIGO_CUENTA_BLOQUEADA) {
    return 'cuenta-bloqueada';
  }
  return codigo === CODIGO_SESION_CERRADA ? 'sesion-cerrada' : 'sesion-expirada';
}

/**
 * Crea la función que se ejecuta cuando el servidor rechaza el token (vencido, cerrado o inválido).
 * Si había una sesión abierta, borra solo el token que falló y recarga la aplicación en el login con el
 * aviso de sesión vencida o cerrada y la pantalla a la que volver. Sin token enviado (por ejemplo, una
 * clave errónea en el propio login, que también da 401) no hay nada que cerrar y no recarga: recargar
 * borraría lo que la persona estaba escribiendo.
 */
export function crearAlSesionInvalida(
  sesion: SesionLocal,
  router: Router,
): (token: string | null, codigo?: string) => void {
  return (token, codigo) => {
    if (token === null) {
      return;
    }
    const habiaSesion = sesion.estaAutenticado;
    sesion.limpiarSesion(token);
    if (habiaSesion) {
      recargarEnLogin(router, {
        motivo: motivoDeSesionInvalida(codigo),
        redirigir: router.currentRoute.value.fullPath,
      });
    }
  };
}
