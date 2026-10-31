import { flushPromises, mount } from '@vue/test-utils';
import { createMemoryHistory, createRouter } from 'vue-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import AdministracionView from '@/modules/academico/views/AdministracionView.vue';
import { configuracionEvaluacionService } from '@/modules/academico/services/configuracionEvaluacionService';
import { estructuraEscolarService } from '@/modules/estructura-escolar/services/estructuraEscolarService';
import { configuracionHorarioService } from '@/modules/horarios/services/configuracionHorarioService';
import type { AnioEscolar } from '@/modules/estructura-escolar/types/EstructuraEscolar';
import { jornadaDePrueba } from '@/modules/horarios/__tests__/jornadaDePrueba';

vi.mock('@/modules/academico/services/configuracionEvaluacionService');
vi.mock('@/modules/estructura-escolar/services/estructuraEscolarService');
vi.mock('@/modules/horarios/services/configuracionHorarioService');

const ACTIVO: AnioEscolar = { id: 'a26', anio: 2026, activo: 'ACTIVO' };
const POR_ABRIR: AnioEscolar = { id: 'a27', anio: 2027, activo: 'POR_ABRIR' };

describe('AdministracionView', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(estructuraEscolarService.listarAniosEscolares).mockResolvedValue([POR_ABRIR, ACTIVO]);
    vi.mocked(estructuraEscolarService.listarGradosVigentes).mockResolvedValue([
      { id: 'g1', nombre: 'Primero', vigente: true },
    ]);
    vi.mocked(estructuraEscolarService.listarSecciones).mockResolvedValue([
      { id: 's1', nombre: 'A', aforo: 30, gradoId: 'g1', anioEscolarId: 'a26' },
    ]);
    vi.mocked(configuracionHorarioService.consultar).mockResolvedValue(jornadaDePrueba());
    vi.mocked(configuracionEvaluacionService.obtener).mockResolvedValue({
      id: 'ce1',
      anioEscolarId: 'a26',
      anio: 2026,
      configurada: true,
      tipoRegistro: 'CUANTITATIVO',
      idStep: 3,
      valorMinimo: 0,
      valorMaximo: 20,
      notaMinimaAprobatoria: 11,
      equivalencias: [],
      bloqueado: false,
      motivosBloqueo: [],
    });
  });

  it('consulta el único año ACTIVO y no muestra selector de año', async () => {
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: '/director/administracion', name: 'director-administracion', component: AdministracionView },
        { path: '/secciones', name: 'director-configuracion-secciones', component: { template: '<div />' } },
        { path: '/horarios', name: 'director-configuracion-horario', component: { template: '<div />' } },
        { path: '/academica', name: 'director-configuracion-academica', component: { template: '<div />' } },
      ],
    });
    await router.push({ name: 'director-administracion' });
    const wrapper = mount(AdministracionView, { global: { plugins: [router] } });
    await flushPromises();

    expect(wrapper.text()).toContain('Año escolar 2026');
    expect(wrapper.text()).toContain('1 secciones');
    expect(wrapper.text()).toContain('Información disponible');
    expect(wrapper.find('select').exists()).toBe(false);
    expect(configuracionHorarioService.consultar).toHaveBeenCalledWith('a26');
    expect(configuracionEvaluacionService.obtener).toHaveBeenCalledWith('a26');
  });

  it('advierte si no existe un año ACTIVO', async () => {
    vi.mocked(estructuraEscolarService.listarAniosEscolares).mockResolvedValue([POR_ABRIR]);
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: '/director/administracion', name: 'director-administracion', component: AdministracionView },
        { path: '/secciones', name: 'director-configuracion-secciones', component: { template: '<div />' } },
        { path: '/horarios', name: 'director-configuracion-horario', component: { template: '<div />' } },
        { path: '/academica', name: 'director-configuracion-academica', component: { template: '<div />' } },
      ],
    });
    await router.push({ name: 'director-administracion' });
    const wrapper = mount(AdministracionView, { global: { plugins: [router] } });
    await flushPromises();

    expect(wrapper.text()).toContain('No existe un año escolar ACTIVO');
    expect(configuracionHorarioService.consultar).not.toHaveBeenCalled();
  });

  it('monta la vista hija en lugar del resumen cuando se visita una ruta hija', async () => {
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        {
          path: '/director/administracion',
          name: 'director-administracion',
          component: AdministracionView,
          children: [
            {
              path: 'secciones',
              name: 'director-configuracion-secciones',
              component: { template: '<div data-test="vista-secciones">Secciones reales</div>' },
            },
          ],
        },
      ],
    });
    await router.push({ name: 'director-configuracion-secciones' });
    const wrapper = mount(AdministracionView, { global: { plugins: [router] } });
    await flushPromises();

    expect(wrapper.find('.administracion').exists()).toBe(false);
    expect(wrapper.find('[data-test="vista-secciones"]').exists()).toBe(true);
  });
});
