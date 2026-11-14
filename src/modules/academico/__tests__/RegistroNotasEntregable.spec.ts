import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import RegistroNotasEntregable from '../components/evaluaciones/RegistroNotasEntregable.vue';
import { calificacionesService } from '../services/calificacionesService';
import type { DetalleCalificaciones } from '../types/Calificaciones';
import type { HojaCursoNotas } from '../types/EvaluacionesNotas';

const hojaBase: HojaCursoNotas = {
  id: 'h1',
  titulo: 'Actividad 1 — ADN',
  descripcion: null,
  estado: 'HABILITADO',
  fechaLimite: '2026-11-15',
  pesoComponente: 30,
  unidad: { id: 'u1', titulo: 'Unidad 1 — Genética', pesoComponente: 50 },
  competencia: { id: 'c1', nombre: 'Indaga mediante métodos científicos' },
  total: 3,
  calificados: 1,
  exonerados: 1,
  pendientes: 2,
  noVerificables: 0,
};

const hermana: HojaCursoNotas = {
  ...hojaBase,
  id: 'h2',
  titulo: 'Actividad 2',
  pesoComponente: 70,
};

const detalle: DetalleCalificaciones = {
  entregable: {
    id: 'h1',
    titulo: 'Actividad 1 — ADN',
    fechaLimite: '2026-11-15',
    peso: 30,
    competencia: 'Indaga',
  },
  curso: 'Biología',
  seccion: '3.º A',
  anio: 2026,
  configuracion: { tipoRegistro: 'CUANTITATIVO', minimo: 0, maximo: 20, niveles: [] },
  estudiantes: [
    {
      matriculaId: 'm1',
      codigo: 'E1',
      nombre: 'Alarcón, Carla',
      nota: 18,
      nivel: null,
      estado: 'CALIFICADA',
    },
    {
      matriculaId: 'm2',
      codigo: 'E2',
      nombre: 'Flores, Mateo',
      nota: null,
      nivel: null,
      estado: 'PENDIENTE',
    },
    {
      matriculaId: 'm3',
      codigo: 'E3',
      nombre: 'Morales, Sofía',
      nota: null,
      nivel: null,
      estado: 'EXONERADO',
      coberturaExoneracion: 'APLICA',
    },
    {
      matriculaId: 'm4',
      codigo: 'E4',
      nombre: 'Ramos, Diego',
      nota: null,
      nivel: null,
      estado: 'PENDIENTE',
      coberturaExoneracion: 'NO_VERIFICABLE',
      motivoExoneracion: 'La autorización es parcial',
    },
  ],
};

async function montar(cursoEditable = true, hojas: HojaCursoNotas[] = [hojaBase, hermana]) {
  const wrapper = mount(RegistroNotasEntregable, {
    props: { hojas, cursoEditable, hojaId: 'h1' },
  });
  await flushPromises();
  return wrapper;
}

function botonGuardar(wrapper: Awaited<ReturnType<typeof montar>>) {
  return wrapper.findAll('button').find((b) => b.text() === 'Guardar notas')!;
}

describe('RegistroNotasEntregable', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.spyOn(calificacionesService, 'obtener').mockResolvedValue(detalle);
  });
  afterEach(() => vi.restoreAllMocks());

  it('muestra el resumen del entregable: unidad, fecha, ponderación y competencia', async () => {
    const wrapper = await montar();

    const info = wrapper.get('.selector__info').text();
    expect(info).toContain('Unidad 1 — Genética');
    expect(info).toContain('15/11/2026');
    expect(info).toContain('30% del peso de la unidad');
    expect(info).toContain('Indaga mediante métodos científicos');
  });

  it('cuenta calificados, pendientes y exonerados; NO_VERIFICABLE no cuenta como exonerado', async () => {
    const wrapper = await montar();

    const conteos = wrapper.get('.selector__conteos').text();
    expect(conteos).toContain('Calificados: 1');
    expect(conteos).toContain('Pendientes: 2');
    expect(conteos).toContain('Exonerados: 1');
    expect(wrapper.text()).toContain('Exoneración por verificar');
  });

  it('filtra quiénes faltan calificar en el entregable elegido', async () => {
    const wrapper = await montar();

    await wrapper.findAll('.listado__filtro')[1]!.trigger('click');

    const filas = wrapper.findAll('tbody tr').map((fila) => fila.text());
    expect(filas).toHaveLength(2);
    expect(filas.join()).toContain('Flores, Mateo');
    expect(filas.join()).toContain('Ramos, Diego');
    expect(filas.join()).not.toContain('Alarcón');
  });

  it('un exonerado muestra EXO y no tiene campo de nota', async () => {
    const wrapper = await montar();

    expect(wrapper.text()).toContain('EXO');
    expect(wrapper.find('input[aria-label="Nota de Morales, Sofía"]').exists()).toBe(false);
  });

  it('guarda solo los valores escritos: el campo vacío sigue pendiente, no es cero', async () => {
    const guardar = vi
      .spyOn(calificacionesService, 'guardar')
      .mockResolvedValue({ mensaje: 'Guardado', guardados: 2 });
    const wrapper = await montar();

    await wrapper.get('input[aria-label="Nota de Flores, Mateo"]').setValue('15');
    await botonGuardar(wrapper).trigger('click');
    await flushPromises();

    expect(guardar).toHaveBeenCalledWith(
      'h1',
      [
        { matriculaId: 'm1', nota: 18 },
        { matriculaId: 'm2', nota: 15 },
      ],
      [],
    );
    expect(wrapper.emitted('guardado')).toHaveLength(1);
    expect(wrapper.text()).toContain('Guardado');
  });

  it('sin cambios no permite guardar', async () => {
    const wrapper = await montar();

    expect(botonGuardar(wrapper).attributes('disabled')).toBeDefined();
  });

  it('un curso no editable queda en solo lectura', async () => {
    const guardar = vi.spyOn(calificacionesService, 'guardar');
    const wrapper = await montar(false);

    expect(
      wrapper.get('input[aria-label="Nota de Flores, Mateo"]').attributes('disabled'),
    ).toBeDefined();
    expect(wrapper.find('[title="Eliminar resultado"]').exists()).toBe(false);
    await botonGuardar(wrapper).trigger('click');
    expect(guardar).not.toHaveBeenCalled();
  });

  it('un entregable CERRADO se consulta aunque el curso esté abierto', async () => {
    const wrapper = await montar(true, [{ ...hojaBase, estado: 'CERRADO' }]);

    expect(
      wrapper.get('input[aria-label="Nota de Flores, Mateo"]').attributes('disabled'),
    ).toBeDefined();
  });

  it('muestra el rechazo del backend y conserva lo escrito', async () => {
    vi.spyOn(calificacionesService, 'guardar').mockRejectedValue(
      new Error('El periodo está cerrado'),
    );
    const wrapper = await montar();

    await wrapper.get('input[aria-label="Nota de Flores, Mateo"]').setValue('15');
    await botonGuardar(wrapper).trigger('click');
    await flushPromises();

    expect(wrapper.text()).toContain('El periodo está cerrado');
    expect(
      (wrapper.get('input[aria-label="Nota de Flores, Mateo"]').element as HTMLInputElement).value,
    ).toBe('15');
  });

  it('valida rango de notas e impide guardar valores mayores a 20 o menores a 0', async () => {
    const guardar = vi.spyOn(calificacionesService, 'guardar');
    const wrapper = await montar();

    const inputMateo = wrapper.get('input[aria-label="Nota de Flores, Mateo"]');
    await inputMateo.setValue('11111111');
    await flushPromises();

    expect(wrapper.text()).toContain('Existen calificaciones fuera del rango permitido');
    expect(inputMateo.classes()).toContain('input--invalido');
    expect(botonGuardar(wrapper).attributes('disabled')).toBeDefined();

    await botonGuardar(wrapper).trigger('click');
    expect(guardar).not.toHaveBeenCalled();

    await inputMateo.setValue('-5');
    await flushPromises();
    expect(botonGuardar(wrapper).attributes('disabled')).toBeDefined();
    expect(guardar).not.toHaveBeenCalled();

    await inputMateo.setValue('17');
    await flushPromises();
    expect(inputMateo.classes()).not.toContain('input--invalido');
    expect(botonGuardar(wrapper).attributes('disabled')).toBeUndefined();
  });
});
