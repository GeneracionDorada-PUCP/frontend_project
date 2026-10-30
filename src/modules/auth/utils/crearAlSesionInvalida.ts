import type { Router } from 'vue-router';

import { recargarEnLogin } from '@/modules/auth/utils/recargarEnLogin';

interface SesionLocal {
  estaAutenticado: boolean;
  limpiarSesion: () => void;
}

/**
 * Crea la función que se ejecuta cuando el servidor rechaza el token (vencido, cerrado o inválido).
 * Si había una sesión abierta, la cierra y recarga la aplicación en el login con el aviso de sesión
 * vencida y la pantalla a la que volver. Sin sesión abierta (por ejemplo, una clave errónea en el propio
 * login, que también da 401) solo limpia: recargar borraría lo que la persona estaba escribiendo.
 */
export function crearAlSesionInvalida(sesion: SesionLocal, router: Router): () => void {
  return () => {
    const habiaSesion = sesion.estaAutenticado;
    sesion.limpiarSesion();
    if (habiaSesion) {
      recargarEnLogin(router, {
        motivo: 'sesion-expirada',
        redirigir: router.currentRoute.value.fullPath,
      });
    }
  };
}
