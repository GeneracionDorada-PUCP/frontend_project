import type {
  EstadoAlumnoCobro,
  EstadoReporte,
  SituacionFinanciera,
} from '@/modules/financiero/types/PagosAdmin';

/** Tono de la pastilla según el estado; coincide con las clases de pagosAdmin.css. */
export type TonoPastilla = 'exito' | 'advertencia' | 'error' | 'neutro' | 'info';

export const ETIQUETA_ESTADO_REPORTE: Record<EstadoReporte, string> = {
  PAGADO: 'Pagado',
  PENDIENTE: 'Pendiente',
  VENCIDO: 'Vencido',
  NO_PARTICIPANTE: 'No participa',
};

export const TONO_ESTADO_REPORTE: Record<EstadoReporte, TonoPastilla> = {
  PAGADO: 'exito',
  PENDIENTE: 'advertencia',
  VENCIDO: 'error',
  NO_PARTICIPANTE: 'neutro',
};

export const ETIQUETA_ESTADO_ALUMNO_COBRO: Record<EstadoAlumnoCobro, string> = {
  PAGADO: 'Pagó',
  PENDIENTE: 'Pendiente',
  NO_PARTICIPANTE: 'No participa',
};

export const TONO_ESTADO_ALUMNO_COBRO: Record<EstadoAlumnoCobro, TonoPastilla> = {
  PAGADO: 'exito',
  PENDIENTE: 'advertencia',
  NO_PARTICIPANTE: 'neutro',
};

export const ETIQUETA_SITUACION_FINANCIERA: Record<SituacionFinanciera, string> = {
  AL_DIA: 'Al día',
  POR_PAGAR: 'Por pagar',
  CON_DEUDA_VENCIDA: 'Deuda vencida',
};

export const TONO_SITUACION_FINANCIERA: Record<SituacionFinanciera, TonoPastilla> = {
  AL_DIA: 'exito',
  POR_PAGAR: 'advertencia',
  CON_DEUDA_VENCIDA: 'error',
};

/**
 * Porcentaje entero de una parte sobre el total, para las barras de avance
 *
 * @param parte cantidad lograda
 * @param total cantidad total
 */
export function porcentaje(parte: number, total: number): number {
  return total > 0 ? Math.round((parte / total) * 100) : 0;
}

/** Fecha de hoy en formato YYYY-MM-DD según el navegador, para los campos de fecha. */
export function hoyIso(): string {
  const hoy = new Date();
  const mes = String(hoy.getMonth() + 1).padStart(2, '0');
  const dia = String(hoy.getDate()).padStart(2, '0');
  return `${hoy.getFullYear()}-${mes}-${dia}`;
}

/** Descarga un archivo recibido como Blob con el nombre indicado. */
export function descargarArchivo(contenido: Blob, nombre: string): void {
  const url = URL.createObjectURL(contenido);
  const enlace = document.createElement('a');
  enlace.href = url;
  enlace.download = nombre;
  enlace.click();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
