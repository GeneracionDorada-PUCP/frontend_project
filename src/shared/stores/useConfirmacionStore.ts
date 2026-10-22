import { ref } from 'vue';
import { defineStore } from 'pinia';

export interface OpcionesConfirmacion {
  titulo: string;
  mensaje: string;
  textoConfirmar?: string;
  textoCancelar?: string;
  peligro?: boolean;
  critica?: boolean;
}

interface SolicitudConfirmacion {
  opciones: OpcionesConfirmacion;
  resolver: (confirmado: boolean) => void;
}

export const useConfirmacionStore = defineStore('confirmacion', () => {
  const solicitud = ref<SolicitudConfirmacion | null>(null);

  /** Abre la confirmación y devuelve `true` si el usuario acepta, `false` si cancela o la descarta. */
  function pedir(opciones: OpcionesConfirmacion): Promise<boolean> {
    // Solo hay una confirmación a la vez: si llega otra, la anterior se da por cancelada.
    solicitud.value?.resolver(false);

    return new Promise<boolean>((resolver) => {
      solicitud.value = { opciones, resolver };
    });
  }

  function responder(confirmado: boolean): void {
    const actual = solicitud.value;
    solicitud.value = null;
    actual?.resolver(confirmado);
  }

  return { solicitud, pedir, responder };
});
