import { useConfirmacionStore, type OpcionesConfirmacion } from '../stores/useConfirmacionStore';

/**
 * Pide confirmación antes de una acción: obligatoria para eliminar y para cambios críticos.
 *
 * `const confirmar = useConfirmar(); if (await confirmar({ titulo, mensaje })) { ... }`
 */
export function useConfirmar(): (opciones: OpcionesConfirmacion) => Promise<boolean> {
  const confirmacion = useConfirmacionStore();

  return (opciones) => confirmacion.pedir(opciones);
}
