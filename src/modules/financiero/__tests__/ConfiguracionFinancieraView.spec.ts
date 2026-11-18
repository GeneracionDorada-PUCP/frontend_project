import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { configuracionFinancieraService } from '@/modules/financiero/services/configuracionFinancieraService';
import type { ConfiguracionFinanciera } from '@/modules/financiero/types/ConfiguracionFinanciera';
import ConfiguracionFinancieraView from '@/modules/financiero/views/ConfiguracionFinancieraView.vue';
import BaseSelect from '@/shared/components/forms/BaseSelect.vue';

vi.mock('@/modules/financiero/services/configuracionFinancieraService');

const CONFIGURADA: ConfiguracionFinanciera = {
  anioEscolarId: 'a2027',
  anio: 2027,
  configurado: true,
  puedeEditar: true,
  motivoBloqueo: null,
  montoMatricula: 300,
  montoPension: 250,
  numeroPensiones: 10,
  aplicaMora: false,
  porcentajeMora: null,
  diasGracia: null,
  cronograma: [{ numeroCuota: 1, concepto: 'Pensión 1', fechaVencimiento: '2027-03-31' }],
};

const montados: VueWrapper[] = [];

async function montar(configuracion: ConfiguracionFinanciera = CONFIGURADA) {
  vi.mocked(configuracionFinancieraService.listarAniosEscolares).mockResolvedValue([
    { id: 'a2026', anio: 2026 },
    { id: 'a2027', anio: 2027 },
  ]);
  vi.mocked(configuracionFinancieraService.obtenerConfiguracionFinanciera).mockResolvedValue(
    configuracion,
  );
  const wrapper = mount(ConfiguracionFinancieraView, { attachTo: document.body });
  montados.push(wrapper);
  await flushPromises();
  return wrapper;
}

function botonEditar(wrapper: VueWrapper) {
  return wrapper.findAll('button').find((b) => b.text().includes('Editar configuración'));
}

beforeEach(() => {
  vi.resetAllMocks();
});

afterEach(() => {
  montados.splice(0).forEach((w) => w.unmount());
  document.body.innerHTML = '';
});

describe('ConfiguracionFinancieraView: cabecera', () => {
  it('el año escolar se elige con el selector base, con los años de más reciente a más antiguo', async () => {
    const wrapper = await montar();

    const selector = wrapper.getComponent(BaseSelect);

    expect(selector.props('etiqueta')).toBe('Año escolar');
    expect(selector.props('opciones')).toEqual([
      { valor: 'a2027', etiqueta: '2027' },
      { valor: 'a2026', etiqueta: '2026' },
    ]);
    expect(wrapper.find('#anio-escolar').exists()).toBe(false);
  });

  it('cambiar el año con el selector pide la configuración de ese año', async () => {
    const wrapper = await montar();

    wrapper.getComponent(BaseSelect).vm.$emit('update:modelValue', 'a2026');
    await flushPromises();

    expect(configuracionFinancieraService.obtenerConfiguracionFinanciera).toHaveBeenLastCalledWith(
      'a2026',
    );
  });

  it('«Editar configuración» está arriba, junto al selector, y no al final de la pantalla', async () => {
    const wrapper = await montar();

    const cabecera = wrapper.get('.encabezado');

    expect(cabecera.text()).toContain('Editar configuración');
    expect(wrapper.get('.acciones').text()).not.toContain('Editar configuración');
  });

  it('sin permiso para editar no se ofrece el botón', async () => {
    const wrapper = await montar({ ...CONFIGURADA, puedeEditar: false, motivoBloqueo: 'Cerrado' });

    expect(botonEditar(wrapper)).toBeUndefined();
  });

  it('al pulsar «Editar configuración» se pasa a edición y el botón desaparece', async () => {
    const wrapper = await montar();

    await botonEditar(wrapper)!.trigger('click');

    expect(botonEditar(wrapper)).toBeUndefined();
    expect(wrapper.text()).toContain('Guardar');
  });
});
