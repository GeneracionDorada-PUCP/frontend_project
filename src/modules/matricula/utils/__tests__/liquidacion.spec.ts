import { describe, expect, it } from 'vitest';

import { calcularLiquidacion } from '../liquidacion';

describe('calcularLiquidacion', () => {
  it('aplica el descuento y redondea a céntimos como el backend', () => {
    expect(calcularLiquidacion(350, 10)).toEqual({ montoBase: 350, descuento: 35, montoNeto: 315 });
    expect(calcularLiquidacion(333.33, 12.5)).toEqual({
      montoBase: 333.33,
      descuento: 41.67,
      montoNeto: 291.66,
    });
  });

  it('limita el porcentaje entre 0 y 100 mientras el usuario escribe', () => {
    expect(calcularLiquidacion(100, 150).montoNeto).toBe(0);
    expect(calcularLiquidacion(100, -5).montoNeto).toBe(100);
  });
});
