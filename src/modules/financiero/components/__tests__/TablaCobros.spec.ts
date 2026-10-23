import { mount } from '@vue/test-utils';
import { BookOpen } from '@lucide/vue';
import { describe, expect, it } from 'vitest';

import type { Cobro } from '@/modules/financiero/types/Pago';
import TablaCobros from '../TablaCobros.vue';

function cobro(n: number, parcial: Partial<Cobro> = {}): Cobro {
  return {
    id: `c${n}`,
    concepto: `Pensión ${n}`,
    tipoPago: 'PENSION',
    numeroCuota: n,
    montoBase: 650,
    descuento: 0,
    mora: 0,
    montoTotal: 650,
    fechaLimitePago: `2026-0${n}-28T00:00:00.000Z`,
    fechaPago: null,
    estado: 'PENDIENTE',
    pagable: true,
    motivoNoPagable: null,
    comprobanteId: null,
    ...parcial,
  };
}

describe('TablaCobros', () => {
  it('muestra 5 filas, "Ver más" para el resto y emite pagar o ver comprobante', async () => {
    const cobros = [
      cobro(1, {
        estado: 'PAGADO',
        pagable: false,
        comprobanteId: 'comp-1',
        fechaPago: '2026-01-20T10:00:00Z',
      }),
      cobro(2),
      cobro(3),
      cobro(4),
      cobro(5),
      cobro(6),
    ];
    const wrapper = mount(TablaCobros, {
      props: {
        titulo: 'Pensiones escolares',
        icono: BookOpen,
        cobros,
        unidad: 'cuotas',
        unidadSingular: 'cuota',
      },
    });

    expect(wrapper.text()).toContain('6 cuotas');
    expect(wrapper.findAll('tbody tr')).toHaveLength(5);
    await wrapper.find('.tabla-cobros__ver-mas').trigger('click');
    expect(wrapper.findAll('tbody tr')).toHaveLength(6);

    const botones = wrapper.findAll('tbody button');
    await botones.find((b) => b.text().includes('Ver comprobante'))!.trigger('click');
    await botones.find((b) => b.text().includes('Pagar'))!.trigger('click');
    expect(wrapper.emitted('verComprobante')?.[0]).toEqual(['comp-1']);
    expect(wrapper.emitted('pagar')?.[0]?.[0]).toMatchObject({ id: 'c2' });
  });

  it('explica por qué no se puede pagar una pensión antes de la matrícula', () => {
    const wrapper = mount(TablaCobros, {
      props: {
        titulo: 'Pensiones escolares',
        icono: BookOpen,
        unidad: 'cuotas',
        unidadSingular: 'cuota',
        cobros: [
          cobro(1, { pagable: false, motivoNoPagable: 'Primero pague el derecho de matrícula' }),
        ],
      },
    });
    expect(wrapper.text()).toContain('1 cuota');
    expect(wrapper.text()).toContain('Primero pague el derecho de matrícula');
    expect(wrapper.find('tbody button').exists()).toBe(false);
  });
});
