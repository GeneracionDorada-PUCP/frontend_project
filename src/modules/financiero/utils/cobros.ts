import type { TipoPago } from '@/modules/matricula/types/Matricula';

/** Nombre de cada tipo de cobro tal como lo ve la familia. */
export const ETIQUETA_TIPO_PAGO: Record<TipoPago, string> = {
  MATRICULA: 'Matrícula escolar',
  PENSION: 'Pensión escolar',
  COBRO_ADICIONAL: 'Actividad escolar',
};

/**
 * Título del cobro en el detalle y en el resumen del pago: el derecho de matrícula se muestra como
 * "Matrícula escolar 2027"; el resto con su propio concepto ("Pensión de marzo", "Viaje escolar").
 */
export function tituloCobro(cobro: { tipoPago: TipoPago; concepto: string; anio: number }): string {
  return cobro.tipoPago === 'MATRICULA' ? `Matrícula escolar ${cobro.anio}` : cobro.concepto;
}
