import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import ModalCrearAnioEscolar from '@/modules/financiero/components/ModalCrearAnioEscolar.vue';
import TarjetaAnioEscolar from '@/modules/financiero/components/TarjetaAnioEscolar.vue';
import { configuracionFinancieraService } from '@/modules/financiero/services/configuracionFinancieraService';
import type { AnioEscolarDetallado } from '@/modules/financiero/types/ConfiguracionFinanciera';
import ConfiguracionFinancieraView from '@/modules/financiero/views/ConfiguracionFinancieraView.vue';
import BaseModalConfirmacion from '@/shared/components/overlays/BaseModalConfirmacion.vue';

vi.mock('@/modules/financiero/services/configuracionFinancieraService');

function crearAnioMock(
  overrides: Partial<AnioEscolarDetallado> & { id: string; anio: number; activo: AnioEscolarDetallado['activo'] },
): AnioEscolarDetallado {
  return {
    fecha_inicio: `${overrides.anio}-03-01`,
    fecha_fin: `${overrides.anio}-12-20`,
    num_periodos: 'BIMESTRE',
    configuracion_financiera: null,
    ...overrides,
  } as AnioEscolarDetallado;
}

const ANIO_2027_POR_ABRIR = crearAnioMock({ id: 'a2027', anio: 2027, activo: 'POR_ABRIR' });
const ANIO_2026_ACTIVO = crearAnioMock({ id: 'a2026', anio: 2026, activo: 'ACTIVO' });
const ANIO_2025_CERRADO = crearAnioMock({ id: 'a2025', anio: 2025, activo: 'CERRADO' });

const montados: VueWrapper[] = [];

async function montar(lista: AnioEscolarDetallado[] = [ANIO_2026_ACTIVO, ANIO_2027_POR_ABRIR]) {
  vi.mocked(configuracionFinancieraService.listarAniosEscolaresCompletos).mockResolvedValue(lista);
  const wrapper = mount(ConfiguracionFinancieraView, {
    attachTo: document.body,
    global: {
      stubs: {
        TarjetaAnioEscolar: true,
        ModalCrearAnioEscolar: true,
        BaseModalConfirmacion: true,
      },
    },
  });
  montados.push(wrapper);
  await flushPromises();
  return wrapper;
}

beforeEach(() => {
  vi.resetAllMocks();
});

afterEach(() => {
  montados.splice(0).forEach((w) => w.unmount());
  document.body.innerHTML = '';
});

describe('ConfiguracionFinancieraView: cabecera y creación de año', () => {
  it('renderiza el título principal y el botón para crear nuevo año escolar', async () => {
    const wrapper = await montar([ANIO_2026_ACTIVO]);

    expect(wrapper.get('.vista-anios-escolares__titulo').text()).toBe(
      'Configuración de años escolares',
    );
    const botonCrear = wrapper.get('.vista-anios-escolares__encabezado .boton-crear-anio');
    expect(botonCrear.text()).toContain('Crear nuevo año escolar');
    expect((botonCrear.element as HTMLButtonElement).disabled).toBe(false);
  });

  it('deshabilita el botón de crear y muestra tooltip al hacer hover si ya existe un año POR_ABRIR', async () => {
    const wrapper = await montar([ANIO_2026_ACTIVO, ANIO_2027_POR_ABRIR]);

    const botonCrear = wrapper.get('.vista-anios-escolares__encabezado .boton-crear-anio');
    expect((botonCrear.element as HTMLButtonElement).disabled).toBe(true);

    await wrapper.get('.vista-anios-escolares__encabezado .contenedor-boton-crear').trigger('mouseenter');
    const tooltip = wrapper.get('#tooltip-crear-cabecera');
    expect(tooltip.text()).toContain('Ya tienes un año en curso y otro pendiente por abrir');
  });

  it('abre el modal de creación al pulsar «Crear nuevo año escolar» cuando está habilitado', async () => {
    const wrapper = await montar([ANIO_2026_ACTIVO]);

    await wrapper.get('.vista-anios-escolares__encabezado .boton-crear-anio').trigger('click');

    const modal = wrapper.getComponent(ModalCrearAnioEscolar);
    expect(modal.props('abierto')).toBe(true);
    expect(modal.props('anioSugerido')).toBe(2027);
  });
});

describe('ConfiguracionFinancieraView: estados de carga y error', () => {
  it('mientras carga muestra el indicador de carga y lo oculta al finalizar', async () => {
    let resolver!: (valor: AnioEscolarDetallado[]) => void;
    vi.mocked(configuracionFinancieraService.listarAniosEscolaresCompletos).mockReturnValue(
      new Promise((res) => {
        resolver = res;
      }),
    );

    const wrapper = mount(ConfiguracionFinancieraView, {
      attachTo: document.body,
      global: {
        stubs: {
          TarjetaAnioEscolar: true,
          ModalCrearAnioEscolar: true,
          BaseModalConfirmacion: true,
        },
      },
    });
    montados.push(wrapper);
    await flushPromises();

    expect(wrapper.get('.estado-pantalla').text()).toContain(
      'Cargando información de años escolares...',
    );

    resolver([]);
    await flushPromises();

    expect(wrapper.find('.estado-pantalla').exists()).toBe(false);
  });

  it('si falla la carga muestra el error y permite reintentar', async () => {
    vi.mocked(configuracionFinancieraService.listarAniosEscolaresCompletos)
      .mockRejectedValueOnce(new Error('fallo de red'))
      .mockResolvedValueOnce([]);

    const wrapper = mount(ConfiguracionFinancieraView, {
      attachTo: document.body,
      global: {
        stubs: {
          TarjetaAnioEscolar: true,
          ModalCrearAnioEscolar: true,
          BaseModalConfirmacion: true,
        },
      },
    });
    montados.push(wrapper);
    await flushPromises();

    expect(wrapper.get('.estado-pantalla--error').text()).toContain(
      'No se pudieron cargar los años escolares.',
    );

    await wrapper.get('.boton-reintentar').trigger('click');
    await flushPromises();

    expect(configuracionFinancieraService.listarAniosEscolaresCompletos).toHaveBeenCalledTimes(2);
    expect(wrapper.find('.estado-pantalla--error').exists()).toBe(false);
  });
});

describe('ConfiguracionFinancieraView: escenarios de visualización y transiciones', () => {
  it('muestra estado vacío cuando no existen años escolares registrados', async () => {
    const wrapper = await montar([]);

    expect(wrapper.get('.caja-vacio__titulo').text()).toBe('No hay años escolares registrados');
  });

  it('renderiza POR_ABRIR siempre primero arriba de ACTIVO y permite desplegar cerrados', async () => {
    const wrapper = await montar([ANIO_2025_CERRADO, ANIO_2026_ACTIVO, ANIO_2027_POR_ABRIR]);

    const tarjetasPrincipales = wrapper.findAllComponents(TarjetaAnioEscolar);
    expect(tarjetasPrincipales).toHaveLength(2);
    expect(tarjetasPrincipales[0]!.props('anioEscolar')).toEqual(ANIO_2027_POR_ABRIR);
    expect(tarjetasPrincipales[0]!.props('inicialmenteAbierta')).toBe(true);
    expect(tarjetasPrincipales[1]!.props('anioEscolar')).toEqual(ANIO_2026_ACTIVO);
    expect(tarjetasPrincipales[1]!.props('inicialmenteAbierta')).toBe(false);

    // Desplegar años cerrados
    const botonCerrados = wrapper.get('.boton-alternar-cerrados');
    expect(botonCerrados.text()).toContain('Ver años escolares cerrados (1)');
    await botonCerrados.trigger('click');

    const tarjetasConCerrado = wrapper.findAllComponents(TarjetaAnioEscolar);
    expect(tarjetasConCerrado).toHaveLength(3);
    expect(tarjetasConCerrado[2]!.props('soloLectura')).toBe(true);
  });

  it('permite confirmar el paso de un año POR_ABRIR a ACTIVO', async () => {
    vi.mocked(configuracionFinancieraService.cambiarEstadoAnioEscolar).mockResolvedValue(undefined as never);
    const wrapper = await montar([ANIO_2027_POR_ABRIR]);

    const tarjeta = wrapper.getComponent(TarjetaAnioEscolar);
    tarjeta.vm.$emit('solicitar-poner-en-curso', ANIO_2027_POR_ABRIR);
    await flushPromises();

    const modales = wrapper.findAllComponents(BaseModalConfirmacion);
    const modalPonerEnCurso = modales[0]!;
    expect(modalPonerEnCurso.props('modelValue')).toBe(true);

    modalPonerEnCurso.vm.$emit('confirmar');
    await flushPromises();

    expect(configuracionFinancieraService.cambiarEstadoAnioEscolar).toHaveBeenCalledWith('a2027', {
      estado: 'ACTIVO',
    });
    expect(wrapper.get('.alerta-global--exito').text()).toContain(
      'El año escolar 2027 ahora se encuentra EN CURSO.',
    );
  });
});
