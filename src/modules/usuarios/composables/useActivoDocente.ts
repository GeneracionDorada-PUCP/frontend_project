import { useConfirmar } from '@/shared/composables/useConfirmar';
import { useToast } from '@/shared/composables/useToast';

import { useActivoDocenteStore } from '../stores/activoDocenteStore';
import { textosConfirmacionActivo } from '../utils/activoDocente';

/** Flujo de activar o inactivar a un docente desde su menú: confirmar, ejecutar y avisar del resultado. */
export function useActivoDocente(): {
  cambiarActivo: (docenteId: string, nombre: string, activoAhora: boolean) => Promise<boolean>;
} {
  const store = useActivoDocenteStore();
  const confirmar = useConfirmar();
  const toast = useToast();

  /** @returns `true` si el cambio quedó hecho; `false` si se canceló o el servidor lo rechazó. */
  async function cambiarActivo(
    docenteId: string,
    nombre: string,
    activoAhora: boolean,
  ): Promise<boolean> {
    const inactivar = activoAhora;
    if (!(await confirmar(textosConfirmacionActivo(nombre, inactivar)))) {
      return false;
    }
    const hecho = await store.cambiar(docenteId, !inactivar);
    if (hecho) {
      toast.exito(`${nombre} quedó ${inactivar ? 'inactivo' : 'activo'}.`);
    } else {
      toast.error(store.error ?? 'No se pudo completar la operación. Intente nuevamente.');
    }
    return hecho;
  }

  return { cambiarActivo };
}
