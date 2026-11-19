import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { configuracionFinancieraService } from '@/modules/financiero/services/configuracionFinancieraService';
import type { ConfiguracionFinanciera } from '@/modules/financiero/types/ConfiguracionFinanciera';
import ConfiguracionFinancieraView from '@/modules/financiero/views/ConfiguracionFinancieraView.vue';
import BaseAlerta from '@/shared/components/feedback/BaseAlerta.vue';
import BaseLoader from '@/shared/components/feedback/BaseLoader.vue';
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
    { id: 'a2026', anio: 2026, activo: 'ACTIVO' },
    { id: 'a2027', anio: 2027, activo: 'POR_ABRIR' },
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
      expect.objectContaining({ valor: 'a2027', etiqueta: '2027' }),
      expect.objectContaining({ valor: 'a2026', etiqueta: '2026' }),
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

  it('cada año del selector trae su estado como pastilla, igual que en Secciones', async () => {
    const wrapper = await montar();

    const opciones = wrapper.getComponent(BaseSelect).props('opciones');

    expect(opciones.map((o) => o.insignia?.etiqueta)).toEqual(['Por abrir', 'Activo']);
  });
});

describe('ConfiguracionFinancieraView: cargas y avisos estándar', () => {
  it('mientras carga muestra el loader estándar', async () => {
    let resolver!: (valor: ConfiguracionFinanciera) => void;
    vi.mocked(configuracionFinancieraService.listarAniosEscolares).mockResolvedValue([
      { id: 'a2027', anio: 2027, activo: 'POR_ABRIR' },
    ]);
    vi.mocked(configuracionFinancieraService.obtenerConfiguracionFinanciera).mockReturnValue(
      new Promise((res) => {
        resolver = res;
      }),
    );
    const wrapper = mount(ConfiguracionFinancieraView, { attachTo: document.body });
    montados.push(wrapper);
    await flushPromises();

    expect(wrapper.getComponent(BaseLoader).text()).toContain('Cargando configuración financiera');

    resolver(CONFIGURADA);
    await flushPromises();
    expect(wrapper.findComponent(BaseLoader).exists()).toBe(false);
  });

  it('un año sin configuración lo avisa con la alerta estándar de advertencia', async () => {
    const wrapper = await montar({ ...CONFIGURADA, configurado: false });

    const alerta = wrapper.getComponent(BaseAlerta);

    expect(alerta.props('tipo')).toBe('advertencia');
    expect(alerta.text()).toContain('todavía no tiene una configuración financiera');
    expect(wrapper.find('.mensaje').exists()).toBe(false);
  });

  it('una configuración no editable explica el motivo con título', async () => {
    const wrapper = await montar({
      ...CONFIGURADA,
      puedeEditar: false,
      motivoBloqueo: 'El año ya tiene matrículas pagadas',
    });

    const alerta = wrapper.getComponent(BaseAlerta);

    expect(alerta.props('titulo')).toBe('Configuración no editable');
    expect(alerta.text()).toContain('El año ya tiene matrículas pagadas');
  });

  it('si no se pudo cargar, muestra una alerta de error', async () => {
    vi.mocked(configuracionFinancieraService.listarAniosEscolares).mockRejectedValue(
      new Error('x'),
    );
    const wrapper = mount(ConfiguracionFinancieraView, { attachTo: document.body });
    montados.push(wrapper);
    await flushPromises();

    const alerta = wrapper.getComponent(BaseAlerta);

    expect(alerta.props('tipo')).toBe('error');
    expect(alerta.text()).toContain('No se pudieron cargar los años escolares');
  });

  it('«Volver a Configuración» está en la cabecera, igual que en las demás configuraciones', async () => {
    const wrapper = await montar();

    expect(wrapper.get('.encabezado').text()).toContain('Volver a Configuración');
  });
});
