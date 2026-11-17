import { onBeforeUnmount, onMounted } from 'vue';

/** Cada cuánto se vuelven a pedir los datos de una pantalla que los guarda en memoria. */
export const INTERVALO_REFRESCO_POR_DEFECTO_MS = 60_000;

/**
 * Refresca en segundo plano los datos que una pantalla guarda en memoria, para que no queden viejos si otra
 * persona (u otro módulo) los cambia. Mientras la pantalla está montada:
 * - refresca cuando pasó `intervaloMs` desde la última carga, con la ventana del navegador visible;
 * - al volver a la pestaña, refresca enseguida si ya pasó ese tiempo;
 * - nunca encadena dos refrescos a la vez, y un fallo no detiene los siguientes.
 *
 * @param refrescar vuelve a pedir los datos sin indicadores de carga ni avisos de error
 * @returns `marcarActualizado`, para avisar que se acaba de cargar por otro camino (por ejemplo «Actualizar»)
 */
// oxlint-disable-next-line max-lines-per-function -- el estado compartido (última carga, refresco en curso, temporizador) vive en el cierre; cada función interna sí cumple el límite.
export function useRefrescoPeriodico(
  refrescar: () => void | Promise<void>,
  intervaloMs: number = INTERVALO_REFRESCO_POR_DEFECTO_MS,
): { marcarActualizado: () => void } {
  let ultimaCarga = Date.now();
  let enCurso = false;
  let temporizador: ReturnType<typeof setInterval> | undefined;

  function marcarActualizado(): void {
    ultimaCarga = Date.now();
  }

  async function refrescarSiCorresponde(): Promise<void> {
    if (document.visibilityState === 'hidden' || enCurso) {
      return;
    }
    if (Date.now() - ultimaCarga < intervaloMs) {
      return;
    }
    enCurso = true;
    try {
      await refrescar();
    } catch {
      // Un fallo en segundo plano no se muestra: quedan los datos anteriores y se reintenta en el siguiente turno.
    } finally {
      enCurso = false;
      marcarActualizado();
    }
  }

  function alCambiarVisibilidad(): void {
    if (document.visibilityState === 'visible') {
      void refrescarSiCorresponde();
    }
  }

  onMounted(() => {
    marcarActualizado();
    // Se revisa dos veces por intervalo: el refresco llega a lo sumo medio intervalo tarde.
    temporizador = setInterval(() => void refrescarSiCorresponde(), intervaloMs / 2);
    document.addEventListener('visibilitychange', alCambiarVisibilidad);
  });

  onBeforeUnmount(() => {
    clearInterval(temporizador);
    document.removeEventListener('visibilitychange', alCambiarVisibilidad);
  });

  return { marcarActualizado };
}
