import { defineStore } from 'pinia';
import { computed, ref } from 'vue';

import { asistenciaService } from '@/modules/asistencia/services/asistenciaService';
import type { ArchivoReporte, ReporteDeAsistencia } from '@/modules/asistencia/types/Asistencia';

// oxlint-disable-next-line max-lines-per-function -- el setup de Pinia reúne el estado y las acciones del módulo; cada acción interna sí cumple el límite.
export const useReporteAsistenciaStore = defineStore('reporteAsistencia', () => {
  const reporte = ref<ReporteDeAsistencia | null>(null);
  const cargando = ref(false);
  const exportando = ref(false);

  // Identifica la consulta más reciente para descartar respuestas tardías al cambiar de periodo.
  let ultimaConsulta = 0;

  /** Periodo que muestra el reporte; `null` mientras no haya cargado o si ningún periodo ha empezado. */
  const periodoElegidoId = computed(() => reporte.value?.periodo?.id ?? null);
  const hayDatos = computed(
    () => reporte.value?.periodo !== null && reporte.value?.periodo !== undefined,
  );

  /** Sin `periodoId` el servidor elige el periodo en curso; `ID_PERIODO_ANIO` acumula todo el año. */
  async function cargar(periodoId?: string): Promise<void> {
    ultimaConsulta += 1;
    const consulta = ultimaConsulta;
    cargando.value = true;
    try {
      const respuesta = await asistenciaService.obtenerReporte(periodoId);
      if (consulta === ultimaConsulta) {
        reporte.value = respuesta;
      }
    } catch (error) {
      // Solo el error de la consulta vigente debe llegar a la pantalla: el de una que ya se reemplazó
      // dejaría una alerta junto al reporte correcto.
      if (consulta === ultimaConsulta) {
        throw error;
      }
    } finally {
      if (consulta === ultimaConsulta) {
        cargando.value = false;
      }
    }
  }

  /** Descarga el Excel del periodo que muestra la pantalla. */
  async function exportar(): Promise<ArchivoReporte> {
    const periodoId = periodoElegidoId.value;
    if (periodoId === null) {
      throw new Error('No hay un periodo para exportar.');
    }
    exportando.value = true;
    try {
      return await asistenciaService.exportarReporte(periodoId);
    } finally {
      exportando.value = false;
    }
  }

  return { reporte, cargando, exportando, periodoElegidoId, hayDatos, cargar, exportar };
});
