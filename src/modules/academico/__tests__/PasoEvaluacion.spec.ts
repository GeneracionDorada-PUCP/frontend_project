import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import PasoEvaluacion from '@/modules/academico/components/PasoEvaluacion.vue';
import { configuracionEvaluacionService } from '@/modules/academico/services/configuracionEvaluacionService';
import { useConfiguracionAcademicaStore } from '@/modules/academico/stores/configuracionAcademicaStore';
import type {
  ConfiguracionEvaluacion,
  NivelLogro,
} from '@/modules/academico/types/ConfiguracionEvaluacion';

vi.mock('@/modules/academico/services/configuracionEvaluacionService', () => ({
  configuracionEvaluacionService: {
    listarNivelesLogro: vi.fn<() => Promise<unknown>>(),
    obtener: vi.fn<() => Promise<unknown>>(),
    guardar: vi.fn<() => Promise<unknown>>(),
  },
}));

const niveles: NivelLogro[] = [
  { id: 'ad', nombre: 'AD', valorOrdinal: 4, orden: 1, desde: 18, hasta: 20, descripcion: 'Superior', condicion: 'APROBADO' },
  { id: 'a', nombre: 'A', valorOrdinal: 3, orden: 2, desde: 14, hasta: 17, descripcion: 'Esperado', condicion: 'APROBADO' },
  { id: 'b', nombre: 'B', valorOrdinal: 2, orden: 3, desde: 11, hasta: 13, descripcion: 'En proceso', condicion: 'APROBADO_REGULAR' },
  { id: 'c', nombre: 'C', valorOrdinal: 1, orden: 4, desde: 0, hasta: 10, descripcion: 'En inicio', condicion: 'DESAPROBADO' },
];

function configuracionVacia(extra: Partial<ConfiguracionEvaluacion> = {}): ConfiguracionEvaluacion {
  return {
    id: null,
    anioEscolarId: 'anio-1',
    anio: 2027,
    configurada: false,
    tipoRegistro: null,
    idStep: null,
    valorMinimo: null,
    valorMaximo: null,
    notaMinimaAprobatoria: null,
    equivalencias: [],
    bloqueado: false,
    motivosBloqueo: [],
    ...extra,
  };
}

function montar(configuracion: ConfiguracionEvaluacion) {
  const store = useConfiguracionAcademicaStore();
  store.niveles = niveles;
  store.anios = [{ id: 'anio-1', anio: 2027, activo: 'POR_ABRIR' }];
  store.anioSeleccionadoId = 'anio-1';
  store.configuracion = configuracion;
  return mount(PasoEvaluacion);
}

describe('PasoEvaluacion (AC-H23)', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.clearAllMocks();
  });

  it('no deja continuar hasta elegir un régimen', () => {
    const wrapper = montar(configuracionVacia());

    const continuar = wrapper.findAll('button').find((b) => b.text().includes('Continuar'));
    expect(continuar?.attributes('disabled')).toBeDefined();
    expect(wrapper.find('table').exists()).toBe(false);
  });

  it('con escala cuantitativa muestra la tabla sugerida ya validada y envía las equivalencias', async () => {
    vi.mocked(configuracionEvaluacionService.guardar).mockResolvedValue(
      configuracionVacia({ configurada: true, tipoRegistro: 'CUANTITATIVO' }),
    );
    const wrapper = montar(configuracionVacia());

    await wrapper.find('input[value="CUANTITATIVO"]').setValue();
    expect(wrapper.text()).toContain('Consistencia validada');

    const continuar = wrapper.findAll('button').find((b) => b.text().includes('Continuar'));
    await continuar?.trigger('click');
    await flushPromises();

    expect(configuracionEvaluacionService.guardar).toHaveBeenCalledWith('anio-1', {
      tipoRegistro: 'CUANTITATIVO',
      idStep: 1,
      equivalencias: [
        { nivelLogroId: 'ad', valorMinimo: 18, valorMaximo: 20 },
        { nivelLogroId: 'a', valorMinimo: 14, valorMaximo: 17 },
        { nivelLogroId: 'b', valorMinimo: 11, valorMaximo: 13 },
        { nivelLogroId: 'c', valorMinimo: 0, valorMaximo: 10 },
      ],
    });
    expect(wrapper.emitted('siguiente')).toHaveLength(1);
  });

  it('avisa del vacío y bloquea el guardado si la tabla no cubre toda la escala', async () => {
    const wrapper = montar(configuracionVacia());
    await wrapper.find('input[value="CUANTITATIVO"]').setValue();

    await wrapper.find('input[aria-label="Nota mínima del nivel A"]').setValue('15');

    expect(wrapper.text()).toContain('Hay un vacío entre B y A');
    const continuar = wrapper.findAll('button').find((b) => b.text().includes('Continuar'));
    expect(continuar?.attributes('disabled')).toBeDefined();
  });

  it('con escala cualitativa no pide tabla y no envía equivalencias', async () => {
    vi.mocked(configuracionEvaluacionService.guardar).mockResolvedValue(
      configuracionVacia({ configurada: true, tipoRegistro: 'CUALITATIVO' }),
    );
    const wrapper = montar(configuracionVacia());

    await wrapper.find('input[value="CUALITATIVO"]').setValue();
    expect(wrapper.find('input[aria-label="Nota mínima del nivel A"]').exists()).toBe(false);

    const continuar = wrapper.findAll('button').find((b) => b.text().includes('Continuar'));
    await continuar?.trigger('click');
    await flushPromises();

    expect(configuracionEvaluacionService.guardar).toHaveBeenCalledWith('anio-1', {
      tipoRegistro: 'CUALITATIVO',
      equivalencias: undefined,
      idStep: 1,
    });
  });

  it('muestra el régimen en solo lectura cuando ya hay notas registradas', () => {
    const wrapper = montar(
      configuracionVacia({
        configurada: true,
        tipoRegistro: 'CUALITATIVO',
        bloqueado: true,
        motivosBloqueo: ['Ya existen evidencias calificadas.'],
      }),
    );

    expect(wrapper.text()).toContain('no se puede modificar');
    expect(wrapper.text()).toContain('Ya existen evidencias calificadas.');
    expect(wrapper.find('fieldset').attributes('disabled')).toBeDefined();
  });

  it('muestra el mensaje del servidor si rechaza el cambio (409)', async () => {
    vi.mocked(configuracionEvaluacionService.guardar).mockRejectedValue(
      Object.assign(new Error('conflicto'), {
        isAxiosError: true,
        response: { status: 409, data: { statusCode: 409, message: 'No se puede modificar el régimen de calificación del año 2027. Ya existen evidencias calificadas.' } },
      }),
    );
    const wrapper = montar(configuracionVacia());
    await wrapper.find('input[value="CUALITATIVO"]').setValue();

    const guardar = wrapper.findAll('button').find((b) => b.text().includes('Guardar borrador'));
    await guardar?.trigger('click');
    await flushPromises();

    expect(wrapper.text()).toContain('Ya existen evidencias calificadas');
    expect(wrapper.emitted('guardado')).toBeUndefined();
  });
});
