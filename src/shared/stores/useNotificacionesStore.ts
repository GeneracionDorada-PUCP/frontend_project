import { computed, ref } from 'vue';
import { defineStore } from 'pinia';

export type TipoNotificacion = 'exito' | 'info' | 'advertencia' | 'error';

export interface Notificacion {
  id: number;
  tipo: TipoNotificacion;
  mensaje: string;
  /** Milisegundos hasta que se cierra sola. */
  duracion: number;
}

/** Cantidad máxima de avisos en pantalla; los siguientes esperan en la cola. */
export const MAXIMO_VISIBLES = 3;

/** Los avisos de error y advertencia duran más para dar tiempo a leerlos (Estándar GUI v3.0). */
const DURACION_POR_TIPO: Record<TipoNotificacion, number> = {
  exito: 4000,
  info: 4000,
  advertencia: 6000,
  error: 6000,
};

export const useNotificacionesStore = defineStore('notificaciones', () => {
  const cola = ref<Notificacion[]>([]);
  let siguienteId = 1;

  const visibles = computed(() => cola.value.slice(0, MAXIMO_VISIBLES));

  function agregar(tipo: TipoNotificacion, mensaje: string): number {
    const id = siguienteId++;
    cola.value.push({ id, tipo, mensaje, duracion: DURACION_POR_TIPO[tipo] });
    return id;
  }

  function quitar(id: number): void {
    cola.value = cola.value.filter((n) => n.id !== id);
  }

  function limpiar(): void {
    cola.value = [];
  }

  return { cola, visibles, agregar, quitar, limpiar };
});
