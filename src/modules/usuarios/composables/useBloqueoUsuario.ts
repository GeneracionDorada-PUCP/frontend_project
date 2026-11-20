import { useConfirmar } from '@/shared/composables/useConfirmar';
import { useToast } from '@/shared/composables/useToast';

import { useBloqueoStore } from '../stores/bloqueoStore';
import type { VistaBloqueo } from '../types/usuarios';
import { textosConfirmacion } from '../utils/bloqueo';

/**
 * Flujo de bloquear o desbloquear a una persona, compartido por el menú de la fila y la ficha: pide
 * confirmación, ejecuta la acción que corresponde a la cuenta y avisa del resultado.
 */
export function useBloqueoUsuario(): {
  cambiarBloqueo: (personaId: string, nombre: string, vista: VistaBloqueo) => Promise<boolean>;
} {
  const store = useBloqueoStore();
  const confirmar = useConfirmar();
  const toast = useToast();

  /** @returns `true` si la cuenta quedó bloqueada o desbloqueada; `false` si se canceló o el servidor lo rechazó. */
  async function cambiarBloqueo(
    personaId: string,
    nombre: string,
    vista: VistaBloqueo,
  ): Promise<boolean> {
    const accion = vista.accion;
    if (accion === null) {
      return false;
    }
    if (!(await confirmar(textosConfirmacion(accion, nombre, vista.avisaSinDirector)))) {
      return false;
    }

    const hecho =
      accion === 'BLOQUEAR' ? await store.bloquear(personaId) : await store.desbloquear(personaId);
    if (hecho) {
      toast.exito(accion === 'BLOQUEAR' ? `Se bloqueó a ${nombre}.` : `Se desbloqueó a ${nombre}.`);
    } else {
      toast.error(store.error ?? 'No se pudo completar la operación. Intente nuevamente.');
    }
    return hecho;
  }

  return { cambiarBloqueo };
}
