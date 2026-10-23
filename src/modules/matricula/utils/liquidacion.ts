/**
 * Cálculo del monto neto con el porcentaje de descuento (AD-H04). Replica el cálculo del backend
 * (en céntimos enteros) para mostrar la liquidación mientras el usuario escribe; el monto que
 * vale es siempre el que devuelve el servidor.
 */
export interface Liquidacion {
  montoBase: number;
  descuento: number;
  montoNeto: number;
}

export function calcularLiquidacion(montoBase: number, porcentajeDescuento: number): Liquidacion {
  const porcentaje = Math.min(Math.max(porcentajeDescuento, 0), 100);
  const baseCentimos = Math.round(montoBase * 100);
  const descuentoCentimos = Math.round((baseCentimos * porcentaje) / 100);
  return {
    montoBase: baseCentimos / 100,
    descuento: descuentoCentimos / 100,
    montoNeto: (baseCentimos - descuentoCentimos) / 100,
  };
}
