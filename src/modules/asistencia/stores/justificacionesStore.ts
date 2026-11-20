import { defineStore } from 'pinia';
import { computed, ref } from 'vue';

import { asistenciaService } from '@/modules/asistencia/services/asistenciaService';
import type {
  IncidenciaJustificable,
  MotivoJustificacion,
} from '@/modules/asistencia/types/Asistencia';

/** Tipo de incidencia por el que se filtra; `todas` no restringe. */
export type FiltroTipoIncidencia = 'todas' | 'AUSENTE' | 'TARDANZA';

/** Situación de la justificación por la que se filtra; `todas` no restringe. */
export type FiltroJustificacion = 'todas' | 'SIN_JUSTIFICAR' | 'JUSTIFICADAS';

/**
 * Estado de las justificaciones de la sección: la lista de incidencias guardada en memoria y los filtros
 * elegidos sobre ella. La lista se pide una sola vez al abrir la pantalla; las fechas, el tipo y la
 * justificación se filtran en el navegador, sin volver al servidor. Los errores se propagan a la pantalla.
 */
// oxlint-disable-next-line max-lines-per-function -- el setup de Pinia reúne el estado y las acciones del módulo; cada acción interna sí cumple el límite.
export const useJustificacionesStore = defineStore('justificaciones', () => {
  const incidencias = ref<IncidenciaJustificable[]>([]);
  const cargada = ref(false);
  /** Se está pidiendo la lista por primera vez: es la única carga que tapa la tabla. */
  const cargando = ref(false);
  /** Se está haciendo una actualización pedida desde el botón «Actualizar». */
  const actualizando = ref(false);
  const guardando = ref(false);
  // Última carga pedida: una respuesta que llega después de otra más reciente se descarta.
  let versionCarga = 0;

  /** Fechas `AAAA-MM-DD` del rango; vacías no restringen. */
  const desde = ref('');
  const hasta = ref('');
  const tipo = ref<FiltroTipoIncidencia>('todas');
  const justificacion = ref<FiltroJustificacion>('todas');

  /** «Desde» es posterior a «hasta»: ninguna incidencia puede cumplirlo. */
  const rangoInvertido = computed(
    () => desde.value !== '' && hasta.value !== '' && desde.value > hasta.value,
  );

  const resultados = computed(() =>
    incidencias.value.filter(
      (item) =>
        !rangoInvertido.value &&
        (desde.value === '' || item.fecha >= desde.value) &&
        (hasta.value === '' || item.fecha <= hasta.value) &&
        (tipo.value === 'todas' || item.estado === tipo.value) &&
        coincideConJustificacion(item, justificacion.value),
    ),
  );

  const hayFiltros = computed(
    () =>
      desde.value !== '' ||
      hasta.value !== '' ||
      tipo.value !== 'todas' ||
      justificacion.value !== 'todas',
  );

  /** Lo que se está viendo: cuántas incidencias hay y cuántas de ellas faltan por justificar. */
  const resumen = computed(() => ({
    total: resultados.value.length,
    sinJustificar: resultados.value.filter((item) => item.justificacion === null).length,
  }));

  function coincideConJustificacion(
    item: IncidenciaJustificable,
    filtro: FiltroJustificacion,
  ): boolean {
    if (filtro === 'todas') {
      return true;
    }
    return filtro === 'SIN_JUSTIFICAR' ? item.justificacion === null : item.justificacion !== null;
  }

  /** Pide la lista; una respuesta atrasada se descarta y, si falla, se conserva lo que ya había. */
  async function cargar(): Promise<void> {
    const version = ++versionCarga;
    const lista = await asistenciaService.listarIncidencias();
    if (version === versionCarga) {
      incidencias.value = lista;
      cargada.value = true;
    }
  }

  /** Pide la lista solo si todavía no está en memoria; al volver a la pantalla se muestra al instante. */
  async function inicializar(): Promise<void> {
    if (cargada.value) {
      return;
    }
    cargando.value = true;
    try {
      await cargar();
    } finally {
      cargando.value = false;
    }
  }

  /**
   * «Actualizar»: vuelve a pedir la lista conservando los filtros. Con `silencioso` (el refresco periódico)
   * no enciende `actualizando`. Si falla se conserva lo que se ve y el error se propaga.
   */
  async function actualizar({ silencioso = false }: { silencioso?: boolean } = {}): Promise<void> {
    if (!silencioso) {
      actualizando.value = true;
    }
    try {
      await cargar();
    } finally {
      if (!silencioso) {
        actualizando.value = false;
      }
    }
  }

  /** Registra o edita la justificación y deja en la lista la fila que devuelve el servidor. */
  async function guardar(
    incidencia: IncidenciaJustificable,
    motivo: MotivoJustificacion,
  ): Promise<void> {
    guardando.value = true;
    try {
      const guardada = incidencia.justificacion
        ? await asistenciaService.editarJustificacion(incidencia.justificacion.id, motivo)
        : await asistenciaService.justificar(incidencia.registroAsistenciaId, motivo);
      incidencias.value = incidencias.value.map((item) =>
        item.registroAsistenciaId === guardada.registroAsistenciaId ? guardada : item,
      );
    } finally {
      guardando.value = false;
    }
  }

  function limpiarFiltros(): void {
    desde.value = '';
    hasta.value = '';
    tipo.value = 'todas';
    justificacion.value = 'todas';
  }

  return {
    cargando,
    actualizando,
    guardando,
    desde,
    hasta,
    tipo,
    justificacion,
    rangoInvertido,
    resultados,
    hayFiltros,
    resumen,
    inicializar,
    actualizar,
    guardar,
    limpiarFiltros,
  };
});
