import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  evaluacionTutoriaService,
  type DetalleSeccionTutoria,
} from '../../../services/evaluacionTutoriaService';
import RegistroConductaTutoria from '../RegistroConductaTutoria.vue';

const DETALLE_MOCK: DetalleSeccionTutoria = {
  periodo: {
    id: 'p1',
    orden: 1,
    estado: 'ABIERTO',
    abierto: true,
  },
  periodosDisponibles: [
    { id: 'p1', orden: 1, estado: 'ABIERTO', abierto: true },
    { id: 'p2', orden: 2, estado: 'POR_ABRIR', abierto: false },
  ],
  seccion: {
    id: 's1',
    nombre: 'A',
    grado: '3.° Primaria',
    tutor: 'Prof. Carlos Perez',
  },
  puedeEditar: true,
  estudiantes: [
    {
      matriculaId: 'm1',
      estudianteId: 'e1',
      codigo: 'EST-001',
      dni: '12345678',
      nombre: 'Perez Juan',
      conducta: 'AD',
      apreciacion: 'Excelente conducta y colaboración',
      estado: 'CALIFICADO',
    },
    {
      matriculaId: 'm2',
      estudianteId: 'e2',
      codigo: 'EST-002',
      dni: '87654321',
      nombre: 'Soto Maria',
      conducta: null,
      apreciacion: null,
      estado: 'PENDIENTE',
    },
  ],
};

describe('RegistroConductaTutoria', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.clearAllMocks();
  });

  it('carga y renderiza la planilla con los estudiantes y sus notas de conducta', async () => {
    vi.spyOn(evaluacionTutoriaService, 'consultar').mockResolvedValue(DETALLE_MOCK);

    const wrapper = mount(RegistroConductaTutoria, {
      props: { seccionId: 's1' },
    });

    await flushPromises();

    expect(wrapper.text()).toContain('Conducta y Apreciaciones de la Sección');
    expect(wrapper.text()).toContain('Perez Juan');
    expect(wrapper.text()).toContain('Soto Maria');
    expect(wrapper.find('select.selector-conducta').exists()).toBe(true);
    expect(wrapper.find('textarea.campo-apreciacion').exists()).toBe(true);
  });

  it('en un periodo cerrado muestra aviso de solo lectura y bloquea los inputs', async () => {
    vi.spyOn(evaluacionTutoriaService, 'consultar').mockResolvedValue({
      ...DETALLE_MOCK,
      puedeEditar: false,
      periodo: { ...DETALLE_MOCK.periodo, abierto: false, estado: 'CERRADO' },
    });

    const wrapper = mount(RegistroConductaTutoria, {
      props: { seccionId: 's1' },
    });

    await flushPromises();

    expect(wrapper.text()).toContain('Periodo cerrado para edición');
    const select = wrapper.find<HTMLSelectElement>('select.selector-conducta');
    expect(select.element.disabled).toBe(true);
    const textarea = wrapper.find<HTMLTextAreaElement>('textarea.campo-apreciacion');
    expect(textarea.element.disabled).toBe(true);
  });

  it('guarda los cambios cuando el usuario modifica la conducta y pulsa guardar', async () => {
    vi.spyOn(evaluacionTutoriaService, 'consultar').mockResolvedValue(DETALLE_MOCK);
    const guardarSpy = vi.spyOn(evaluacionTutoriaService, 'guardar').mockResolvedValue({
      mensaje: 'Evaluaciones guardadas correctamente',
      totalGuardados: 2,
    });

    const wrapper = mount(RegistroConductaTutoria, {
      props: { seccionId: 's1' },
    });

    await flushPromises();

    // Modificar la conducta del segundo estudiante
    const selects = wrapper.findAll<HTMLSelectElement>('select.selector-conducta');
    expect(selects.length).toBeGreaterThan(1);
    await selects[1]!.setValue('A');

    // Pulsar botón de guardar
    const btnGuardar = wrapper.find('button.base-boton');
    await btnGuardar.trigger('click');
    await flushPromises();

    expect(guardarSpy).toHaveBeenCalledWith('s1', 'p1', expect.any(Array));
    expect(wrapper.emitted('guardado')).toBeTruthy();
  });

  it('muestra aviso de periodo no habilitado cuando el estado es POR_ABRIR', async () => {
    vi.spyOn(evaluacionTutoriaService, 'consultar').mockResolvedValue({
      ...DETALLE_MOCK,
      puedeEditar: false,
      periodo: { id: 'p2', orden: 2, estado: 'POR_ABRIR', abierto: false },
    });

    const wrapper = mount(RegistroConductaTutoria, {
      props: { seccionId: 's1' },
    });

    await flushPromises();

    expect(wrapper.text()).toContain('Periodo no habilitado (Por abrir)');
    const select = wrapper.find<HTMLSelectElement>('select.selector-conducta');
    expect(select.element.disabled).toBe(true);
  });
});
