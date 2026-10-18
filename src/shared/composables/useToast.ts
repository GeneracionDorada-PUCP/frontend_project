import { useNotificacionesStore } from '../stores/useNotificacionesStore';

/** Punto de entrada para mostrar avisos: `toast.exito('Horario guardado')`. */
export function useToast() {
  const notificaciones = useNotificacionesStore();

  return {
    exito: (mensaje: string) => notificaciones.agregar('exito', mensaje),
    info: (mensaje: string) => notificaciones.agregar('info', mensaje),
    advertencia: (mensaje: string) => notificaciones.agregar('advertencia', mensaje),
    error: (mensaje: string) => notificaciones.agregar('error', mensaje),
    cerrar: (id: number) => notificaciones.quitar(id),
  };
}
