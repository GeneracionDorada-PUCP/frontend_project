import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { createMemoryHistory, createRouter } from 'vue-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import SituacionPromocionView from '../SituacionPromocionView.vue';
import BaseCardKPI from '@/shared/components/data/BaseCardKPI.vue';
import { promocionService } from '../../services/promocionService';
import type { SituacionAcademica } from '../../types/Promocion';

vi.mock('../../services/promocionService');

const router = createRouter({
  history: createMemoryHistory(),
  routes: [{ path: '/matricula', name: 'admin-matricula', component: { template: 'div' } }],
});

const MOCK_NOMINA: SituacionAcademica[] = [
  {
    matriculaId: 'm1',
    estudiante: { nombre: 'Ana Ruiz García', codigo: 'EST-001', dni: '71234567' },
    grado: '5.º Primaria',
    seccion: 'A',
    anio: 2026,
    situacion: 'PROMOVIDO',
    politica: { nombre: 'CNEB', version: '2026', fuente: null },
    fechaCalculo: '2026-12-15T10:00:00Z',
    detalle: {
      regla: 'PROMOVIDO',
      motivos: [],
      areas: [
        {
          areaId: 'a1',
          area: 'Matemática',
          requiereAtencion: false,
          competencias: [
            { competenciaId: 'c1', competencia: 'Resuelve problemas de cantidad', nivel: 'A' },
          ],
        },
      ],
    },
  },
  {
    matriculaId: 'm2',
    estudiante: { nombre: 'Carlos Mendoza', codigo: 'EST-002', dni: '72345678' },
    grado: '5.º Primaria',
    seccion: 'A',
    anio: 2026,
    situacion: 'REQUIERE_RECUPERACION',
    politica: { nombre: 'CNEB', version: '2026', fuente: null },
    fechaCalculo: '2026-12-15T10:00:00Z',
    detalle: {
      regla: 'REQUIERE_RECUPERACION',
      motivos: [],
      areas: [
        {
          areaId: 'a2',
          area: 'Comunicación',
          requiereAtencion: true,
          competencias: [
            { competenciaId: 'c2', competencia: 'Lee diversos tipos de textos', nivel: 'C' },
          ],
        },
      ],
    },
  },
];

describe('SituacionPromocionView', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.resetAllMocks();
    vi.mocked(promocionService.anios).mockResolvedValue([
      { id: 'a26', anio: 2026 },
    ]);
    vi.mocked(promocionService.secciones).mockResolvedValue([
      { id: 's1', nombre: 'A', grado: { nombre: '5.º Primaria' } },
    ]);
    vi.mocked(promocionService.listar).mockResolvedValue(MOCK_NOMINA);
  });

  function montar() {
    return mount(SituacionPromocionView, {
      global: { plugins: [router] },
    });
  }

  it('renderiza tarjetas BaseCardKPI con sus valores', async () => {
    const wrapper = montar();
    await flushPromises();

    expect(wrapper.text()).toContain('Promovidos');
    expect(wrapper.text()).toContain('Requieren recuperación');
    expect(wrapper.text()).toContain('Permanecen en el grado');
    expect(wrapper.text()).toContain('Pendientes de validación');
  });

  it('renderiza la nómina con BaseTabla y avatares de estudiantes', async () => {
    const wrapper = montar();
    await flushPromises();

    expect(wrapper.find('.base-tabla').exists()).toBe(true);
    expect(wrapper.text()).toContain('Ana Ruiz García');
    expect(wrapper.text()).toContain('Carlos Mendoza');
    expect(wrapper.find('.base-avatar').exists()).toBe(true);
  });

  it('muestra el panel de detalle enmarcado con BaseCard al seleccionar un estudiante', async () => {
    const wrapper = montar();
    await flushPromises();

    // El primer estudiante se selecciona por defecto
    const ficha = wrapper.find('#ficha-promocion');
    expect(ficha.exists()).toBe(true);
    expect(ficha.classes()).toContain('promocion__panel-detalle--tintado');
    expect(ficha.text()).toContain('Ana Ruiz García');
    expect(ficha.text()).toContain('PROMOVIDO');
  });

  it('filtra por situación al hacer clic en una tarjeta KPI', async () => {
    const wrapper = montar();
    await flushPromises();

    const kpiCards = wrapper.findAllComponents(BaseCardKPI);
    const kpiRecuperacion = kpiCards.find((c) => c.text().includes('Requieren recuperación'));
    expect(kpiRecuperacion).toBeDefined();

    await kpiRecuperacion!.vm.$emit('click');
    await flushPromises();

    // Solo debe mostrar a Carlos Mendoza en la nómina filtrada
    expect(wrapper.find('.base-tabla').text()).toContain('Carlos Mendoza');
    expect(wrapper.find('.base-tabla').text()).not.toContain('Ana Ruiz García');
  });

  it('cambia el estudiante seleccionado al hacer clic en una fila de la nómina', async () => {
    const wrapper = montar();
    await flushPromises();

    // Seleccionar la segunda fila (Carlos Mendoza)
    const filas = wrapper.findAll('.base-tabla tbody tr');
    expect(filas).toHaveLength(2);

    await filas[1]!.trigger('click');
    await flushPromises();

    const ficha = wrapper.find('#ficha-promocion');
    expect(ficha.text()).toContain('Carlos Mendoza');
    expect(ficha.text()).toContain('REQUIERE RECUPERACIÓN');
  });
});
