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
  {
    id: 'ad',
    nombre: 'AD',
    valorOrdinal: 4,
    orden: 1,
    desde: 18,
    hasta: 20,
    descripcion: 'Superior',
    condicion: 'APROBADO',
  },
  {
    id: 'a',
    nombre: 'A',
    valorOrdinal: 3,
    orden: 2,
    desde: 14,
    hasta: 17,
    descripcion: 'Esperado',
    condicion: 'APROBADO',
  },
  {
    id: 'b',
    nombre: 'B',
    valorOrdinal: 2,
    orden: 3,
    desde: 11,
    hasta: 13,
    descripcion: 'En proceso',
    condicion: 'APROBADO_REGULAR',
  },
  {
    id: 'c',
    nombre: 'C',
    valorOrdinal: 1,
    orden: 4,
    desde: 0,
    hasta: 10,
    descripcion: 'En inicio',
    condicion: 'DESAPROBADO',
  },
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

  it('con escala cuantitativa valida y conserva las equivalencias como borrador local', async () => {
    const wrapper = montar(configuracionVacia());

    await wrapper.find('input[value="CUANTITATIVO"]').setValue();
    expect(wrapper.text()).toContain('Consistencia validada');

    const continuar = wrapper.findAll('button').find((b) => b.text().includes('Continuar'));
    await continuar?.trigger('click');
    await flushPromises();

    expect(configuracionEvaluacionService.guardar).not.toHaveBeenCalled();
    expect(useConfiguracionAcademicaStore().borradoresRegimenPorAnio['anio-1']).toEqual({
      tipoRegistro: 'CUANTITATIVO',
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

  it('con escala cualitativa no pide tabla y conserva el régimen como borrador local', async () => {
    const wrapper = montar(configuracionVacia());

    await wrapper.find('input[value="CUALITATIVO"]').setValue();
    expect(wrapper.find('.tarjeta-periodos').exists()).toBe(false);
    expect(wrapper.find('input[aria-label="Nota mínima del nivel A"]').exists()).toBe(false);

    const continuar = wrapper.findAll('button').find((b) => b.text().includes('Continuar'));
    await continuar?.trigger('click');
    await flushPromises();

    expect(configuracionEvaluacionService.guardar).not.toHaveBeenCalled();
    expect(useConfiguracionAcademicaStore().borradoresRegimenPorAnio['anio-1']).toEqual({
      tipoRegistro: 'CUALITATIVO',
      equivalencias: undefined,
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

  it('no muestra un botón para guardar borradores en el backend', async () => {
    const wrapper = montar(configuracionVacia());
    await wrapper.find('input[value="CUALITATIVO"]').setValue();
    expect(wrapper.text()).not.toContain('Guardar borrador');
    expect(configuracionEvaluacionService.guardar).not.toHaveBeenCalled();
  });
});
