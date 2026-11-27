import { http } from '@/shared/api/http';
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

/** Tiempo de espera para exportar: armar el libro de Excel tarda más que una consulta. */
const TIEMPO_ESPERA_EXPORTAR_MS = 60000;

/** Quita los filtros vacíos para no enviarlos como parámetros. */
function limpiarFiltro(filtro: FiltroReportePagos): Record<string, string> {
  return Object.fromEntries(
    Object.entries(filtro).filter(
      (entrada): entrada is [string, string] =>
        typeof entrada[1] === 'string' && entrada[1].trim() !== '',
    ),
  );
}

/** Años escolares que se pueden consultar (incluye los cerrados). */
async function listarAnios(): Promise<AnioFinanciero[]> {
  const respuesta = await http.get<AnioFinanciero[]>('/reporte-pagos/anios');
  return respuesta.data;
}

// ---------- Cobros adicionales (AD-H11) ----------

async function listarCobros(anioEscolarId?: string): Promise<CobroAdicional[]> {
  const respuesta = await http.get<CobroAdicional[]>('/cobros-adicionales', {
    params: { anioEscolarId: anioEscolarId || undefined },
  });
  return respuesta.data;
}

async function obtenerCobro(id: string): Promise<DetalleCobroAdicional> {
  const respuesta = await http.get<DetalleCobroAdicional>(`/cobros-adicionales/${id}`);
  return respuesta.data;
}

async function listarCandidatos(
  anioEscolarId: string,
  seccionIds: string[],
): Promise<CandidatoCobro[]> {
  const respuesta = await http.get<CandidatoCobro[]>('/cobros-adicionales/candidatos', {
    params: { anioEscolarId, seccionIds: seccionIds.join(',') },
  });
  return respuesta.data;
}

async function publicarCobro(datos: CreateCobroAdicionalDto): Promise<DetalleCobroAdicional> {
  const respuesta = await http.post<DetalleCobroAdicional>('/cobros-adicionales', datos);
  return respuesta.data;
}

// ---------- Reporte de pagos (AD-H12) ----------

async function generarReporte(filtro: FiltroReportePagos): Promise<ReportePagos> {
  const respuesta = await http.get<ReportePagos>('/reporte-pagos', {
    params: limpiarFiltro(filtro),
  });
  return respuesta.data;
}

async function exportarReporte(filtro: FiltroReportePagos): Promise<Blob> {
  const respuesta = await http.get<Blob>('/reporte-pagos/exportar', {
    params: limpiarFiltro(filtro),
    responseType: 'blob',
    timeout: TIEMPO_ESPERA_EXPORTAR_MS,
  });
  return respuesta.data;
}

async function obtenerDetalleEstudiante(matriculaId: string): Promise<DetalleFinancieroEstudiante> {
  const respuesta = await http.get<DetalleFinancieroEstudiante>(
    `/reporte-pagos/matriculas/${matriculaId}`,
  );
  return respuesta.data;
}

/** Registra el pago de un cobro hecho en el colegio (efectivo, transferencia o depósito). */
async function registrarPagoManual(
  obligacionId: string,
  pago: PagoManual,
): Promise<ComprobantePago> {
  const respuesta = await http.post<ComprobantePago>(
    `/pagos/cobros/${obligacionId}/pago-manual`,
    pago,
  );
  return respuesta.data;
}

/** Pagos del administrador: cobros adicionales (AD-H11) y reporte de pagos (AD-H12). */
export const pagosAdminService = {
  listarAnios,
  listarCobros,
  obtenerCobro,
  listarCandidatos,
  publicarCobro,
  generarReporte,
  exportarReporte,
  obtenerDetalleEstudiante,
  registrarPagoManual,
};
