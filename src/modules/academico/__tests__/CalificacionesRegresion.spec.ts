import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { expect, it, vi } from 'vitest';

import { useAuthStore } from '@/modules/auth/stores/authStore';
import { calificacionesService } from '../services/calificacionesService';
import { entregablesService } from '../services/entregablesService';
import CalificacionesView from '../views/CalificacionesView.vue';
import { periodoAcademicoService } from '../services/periodoAcademicoService';

it('conserva la consulta de cursos y entregables de Registro de notas sin usar AC10', async () => {
  setActivePinia(createPinia());
  useAuthStore().usuario = {
    id: 'docente',
    nombres: 'Docente',
    apellidoPaterno: 'Prueba',
    apellidoMaterno: '',
    correo: 'docente@example.com',
    roles: ['Docente'],
  };
  vi.spyOn(periodoAcademicoService, 'obtenerContexto').mockResolvedValue({
    periodo: {
      id: 'periodo-real',
      anioEscolarId: 'anio',
      orden: 1,
      estado: 'ABIERTO',
      fechaInicio: '2026-03-01',
      fechaFin: '2026-05-01',
    },
    puedeEditar: true,
    aviso: null,
  });
  vi.spyOn(calificacionesService, 'listarDocentes').mockResolvedValue([
    {
      id: 'docente',
      activo: true,
      persona: {
        nombres: 'Docente',
        apellidoPaterno: 'Prueba',
        apellidoMaterno: '',
        correo: 'docente@example.com',
      },
    },
  ]);
  vi.spyOn(calificacionesService, 'listarAsignaciones').mockResolvedValue([
    {
      asignacionId: 'asignacion',
      componenteCurricular: { id: 'biologia', nombre: 'Biología' },
      horario: { id: 'horario', estado: 'PUBLICADO' },
      seccion: { id: 'a', nombre: 'A', aforo: 30 },
      grado: { id: 'tercero', nombre: '3.º Secundaria', nivel: 'Secundaria' },
      anioEscolar: { id: 'anio', anio: 2026, estado: 'ACTIVO' },
    },
  ]);
  const listar = vi.spyOn(calificacionesService, 'listarEntregables').mockResolvedValue([
    {
      id: 'borrador',
      titulo: 'Borrador que no debe ofrecerse para calificar',
      descripcion: 'Solo visible en Registro de entregables',
      estado: 'BORRADOR',
      fechaLimite: '2026-11-10',
      pesoComponente: 1,
      entregablePadreId: null,
    },
  ]);
  vi.spyOn(calificacionesService, 'listarProgresoEntregables').mockResolvedValue([]);
  const reponderar = vi.spyOn(entregablesService, 'reponderar');
  const wrapper = mount(CalificacionesView);
  try {
    await flushPromises();
    expect(wrapper.get('h1').text()).toBe('Evaluaciones y notas');
    expect(wrapper.text()).toContain('Biología');
    await wrapper
      .findAll('button')
      .find((b) => b.text() === 'Ver entregables')!
      .trigger('click');
    await flushPromises();
    expect(listar).toHaveBeenCalledWith('asignacion', 'periodo-real');
    expect(wrapper.text()).toContain('Este curso aún no tiene entregables hoja habilitados.');
    expect(wrapper.text()).not.toContain('Borrador que no debe ofrecerse para calificar');
    await wrapper.get('button.volver').trigger('click');
    expect(wrapper.find('.tarjeta-curso').exists()).toBe(true);
    expect(reponderar).not.toHaveBeenCalled();
  } finally {
    wrapper.unmount();
    vi.restoreAllMocks();
  }
});

it('muestra Consultar notas y aviso informativo cuando el periodo está POR_ABRIR', async () => {
  setActivePinia(createPinia());
  useAuthStore().usuario = {
    id: 'docente',
    nombres: 'Docente',
    apellidoPaterno: 'Prueba',
    apellidoMaterno: '',
    correo: 'docente@example.com',
    roles: ['Docente'],
  };
  vi.spyOn(periodoAcademicoService, 'obtenerContexto').mockResolvedValue({
    periodo: {
      id: 'periodo-futuro',
      anioEscolarId: 'anio',
      orden: 2,
      estado: 'POR_ABRIR',
      fechaInicio: '2026-05-18',
      fechaFin: '2026-07-24',
    },
    puedeEditar: true,
    aviso: null,
  });
  vi.spyOn(calificacionesService, 'listarDocentes').mockResolvedValue([
    {
      id: 'docente',
      activo: true,
      persona: {
        nombres: 'Docente',
        apellidoPaterno: 'Prueba',
        apellidoMaterno: '',
        correo: 'docente@example.com',
      },
    },
  ]);
  vi.spyOn(calificacionesService, 'listarAsignaciones').mockResolvedValue([
    {
      asignacionId: 'asignacion-futura',
      componenteCurricular: { id: 'ed-fisica', nombre: 'Educación Física' },
      horario: { id: 'horario', estado: 'PUBLICADO' },
      seccion: { id: 'a', nombre: 'A', aforo: 30 },
      grado: { id: 'segundo', nombre: '2.º Secundaria', nivel: 'Secundaria' },
      anioEscolar: { id: 'anio', anio: 2026, estado: 'ACTIVO' },
    },
  ]);
  vi.spyOn(calificacionesService, 'listarEntregables').mockResolvedValue([
    {
      id: 'entregable-futuro',
      asignacionCursoId: 'asignacion-futura',
      periodoAcademicoId: 'periodo-futuro',
      titulo: 'Test de Aptitud Física',
      descripcion: 'Evaluación práctica',
      estado: 'HABILITADO',
      fechaLimite: '2026-06-10',
      pesoComponente: 1,
      entregablePadreId: null,
    },
  ]);
  vi.spyOn(calificacionesService, 'listarProgresoEntregables').mockResolvedValue([]);
  const wrapper = mount(CalificacionesView);
  try {
    await flushPromises();
    await wrapper
      .findAll('button')
      .find((b) => b.text() === 'Ver entregables')!
      .trigger('click');
    await flushPromises();

    expect(wrapper.text()).toContain('Por abrir');
    expect(wrapper.text()).toContain('Este periodo académico está por abrir.');
    const botonConsultar = wrapper.findAll('button').find((b) => b.text().includes('Consultar notas'));
    expect(botonConsultar).toBeDefined();
    expect(wrapper.text()).not.toContain('Registrar notas');
  } finally {
    wrapper.unmount();
    vi.restoreAllMocks();
  }
});
