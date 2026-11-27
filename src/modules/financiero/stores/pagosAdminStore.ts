import { defineStore } from 'pinia';
import { ref } from 'vue';

import { matriculaService } from '@/modules/matricula/services/matriculaService';
import type { SeccionVacantes } from '@/modules/matricula/types/Matricula';
import { pagosAdminService } from '@/modules/financiero/services/pagosAdminService';
import type {
  AnioFinanciero,
  CandidatoCobro,
  CobroAdicional,
  CreateCobroAdicionalDto,
  DetalleCobroAdicional,
  DetalleFinancieroEstudiante,
  FiltroReportePagos,
  PagoManual,
  ReportePagos,
} from '@/modules/financiero/types/PagosAdmin';
import type { ComprobantePago } from '@/modules/financiero/types/Pago';

/**
 * Estado y acciones de Pagos del administrador: cobros adicionales (AD-H11) y reporte de pagos
 * (AD-H12). Las pantallas llaman a la API solo a través de estas acciones.
 */
export const usePagosAdminStore = defineStore('pagosAdmin', () => {
  const anios = ref<AnioFinanciero[]>([]);
  const aniosCargados = ref(false);

  /** Carga una sola vez los años escolares que se pueden consultar. */
  async function cargarAnios(forzar = false): Promise<AnioFinanciero[]> {
    if (!aniosCargados.value || forzar) {
      anios.value = await pagosAdminService.listarAnios();
      aniosCargados.value = true;
    }
    return anios.value;
  }

  function listarSecciones(anioEscolarId: string): Promise<SeccionVacantes[]> {
    return matriculaService.listarSeccionesConVacantes(anioEscolarId);
  }

  function listarCobros(anioEscolarId?: string): Promise<CobroAdicional[]> {
    return pagosAdminService.listarCobros(anioEscolarId);
  }

  function obtenerCobro(id: string): Promise<DetalleCobroAdicional> {
    return pagosAdminService.obtenerCobro(id);
  }

  function listarCandidatos(
    anioEscolarId: string,
    seccionIds: string[],
  ): Promise<CandidatoCobro[]> {
    return pagosAdminService.listarCandidatos(anioEscolarId, seccionIds);
  }

  function publicarCobro(datos: CreateCobroAdicionalDto): Promise<DetalleCobroAdicional> {
    return pagosAdminService.publicarCobro(datos);
  }

  function generarReporte(filtro: FiltroReportePagos): Promise<ReportePagos> {
    return pagosAdminService.generarReporte(filtro);
  }

  function exportarReporte(filtro: FiltroReportePagos): Promise<Blob> {
    return pagosAdminService.exportarReporte(filtro);
  }

  function obtenerDetalleEstudiante(matriculaId: string): Promise<DetalleFinancieroEstudiante> {
    return pagosAdminService.obtenerDetalleEstudiante(matriculaId);
  }

  /** Registra un pago hecho en el colegio y devuelve el comprobante emitido. */
  function registrarPagoManual(obligacionId: string, pago: PagoManual): Promise<ComprobantePago> {
    return pagosAdminService.registrarPagoManual(obligacionId, pago);
  }

  return {
    anios,
    cargarAnios,
    listarSecciones,
    listarCobros,
    obtenerCobro,
    listarCandidatos,
    publicarCobro,
    generarReporte,
    exportarReporte,
    obtenerDetalleEstudiante,
    registrarPagoManual,
  };
});
