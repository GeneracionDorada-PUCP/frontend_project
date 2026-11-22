import { defineStore } from 'pinia';
import { computed, ref } from 'vue';

import { espaciosService } from '../services/espaciosService';
import type { DatosEspacio, Espacio, TipoEspacio } from '../types/Espacio';

/** Estado por el que se filtra la lista; `todos` no restringe. */
export type FiltroEstadoEspacio = 'todos' | 'activos' | 'inactivos';

const porNombre = (a: Espacio, b: Espacio): number =>
  a.nombre.localeCompare(b.nombre, 'es', { numeric: true });

/**
 * Los espacios del colegio, guardados en memoria: se piden una vez y los filtros de estado y tipo se aplican
 * en el navegador, sin volver al servidor. Las escrituras reemplazan el espacio con lo que responde el
 * servidor. Los errores se propagan a la pantalla.
 */
export const useEspaciosStore = defineStore('espacios', () => {
  const espacios = ref<Espacio[]>([]);
  /** Ya llegó la lista una vez. */
  const cargada = ref(false);
  /** Primera carga en curso, sin nada que mostrar todavía. */
  const cargando = ref(false);
  /** «Actualizar» en curso. */
  const actualizando = ref(false);
  const filtroEstado = ref<FiltroEstadoEspacio>('todos');
  const filtroTipo = ref<'todos' | TipoEspacio>('todos');
  // Cuenta las cargas de la lista y las escrituras: una respuesta de lista que llega después de una escritura
  // (o de otra carga más reciente) está desactualizada y se descarta, para no pisar lo último que se guardó.
  let version = 0;

  const espaciosFiltrados = computed(() =>
    espacios.value.filter(
      (espacio) =>
        (filtroEstado.value === 'todos' || espacio.activo === (filtroEstado.value === 'activos')) &&
        (filtroTipo.value === 'todos' || espacio.tipo === filtroTipo.value),
    ),
  );
  const hayFiltros = computed(() => filtroEstado.value !== 'todos' || filtroTipo.value !== 'todos');
  const totalActivos = computed(() => espacios.value.filter((espacio) => espacio.activo).length);

  /** Pide la lista solo si todavía no está en memoria. */
  async function inicializar(): Promise<void> {
    if (cargada.value) {
      return;
    }
    cargando.value = true;
    const mia = ++version;
    try {
      const lista = await espaciosService.listar();
      if (mia === version) {
        espacios.value = lista;
        cargada.value = true;
      }
    } finally {
      cargando.value = false;
    }
  }

  /**
   * «Actualizar»: vuelve a pedir la lista conservando los filtros. Con `silencioso` (el refresco periódico) no
   * enciende `actualizando`. Si falla se conserva la lista y el error se propaga.
   */
  async function actualizar({ silencioso = false }: { silencioso?: boolean } = {}): Promise<void> {
    if (!silencioso) {
      actualizando.value = true;
    }
    const mia = ++version;
    try {
      const lista = await espaciosService.listar();
      if (mia === version) {
        espacios.value = lista;
        cargada.value = true;
      }
    } finally {
      if (!silencioso) {
        actualizando.value = false;
      }
    }
  }

  function limpiarFiltros(): void {
    filtroEstado.value = 'todos';
    filtroTipo.value = 'todos';
  }

  /** Reemplaza el espacio por el que devolvió el servidor (o lo agrega) y deja la lista ordenada. */
  function guardarEnLista(espacio: Espacio): Espacio {
    version += 1;
    espacios.value = [...espacios.value.filter((e) => e.id !== espacio.id), espacio].sort(
      porNombre,
    );
    return espacio;
  }

  async function crear(datos: DatosEspacio): Promise<Espacio> {
    return guardarEnLista(await espaciosService.crear(datos));
  }

  async function modificar(id: string, datos: DatosEspacio): Promise<Espacio> {
    return guardarEnLista(await espaciosService.modificar(id, datos));
  }

  async function desactivar(id: string): Promise<Espacio> {
    return guardarEnLista(await espaciosService.desactivar(id));
  }

  async function reactivar(id: string): Promise<Espacio> {
    return guardarEnLista(await espaciosService.reactivar(id));
  }

  return {
    espacios,
    cargada,
    cargando,
    actualizando,
    filtroEstado,
    filtroTipo,
    espaciosFiltrados,
    hayFiltros,
    totalActivos,
    inicializar,
    actualizar,
    limpiarFiltros,
    crear,
    modificar,
    desactivar,
    reactivar,
  };
});
