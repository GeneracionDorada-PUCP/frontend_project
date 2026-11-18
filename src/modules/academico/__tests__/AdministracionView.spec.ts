import { flushPromises, mount } from '@vue/test-utils';
import { createMemoryHistory, createRouter } from 'vue-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import AdministracionView from '@/modules/academico/views/AdministracionView.vue';
import { configuracionEvaluacionService } from '@/modules/academico/services/configuracionEvaluacionService';
import { espaciosService } from '@/modules/estructura-escolar/services/espaciosService';
import { estructuraEscolarService } from '@/modules/estructura-escolar/services/estructuraEscolarService';
import { configuracionHorarioService } from '@/modules/horarios/services/configuracionHorarioService';
import { configuracionFinancieraService } from '@/modules/financiero/services/configuracionFinancieraService';
import type { ConfiguracionFinanciera } from '@/modules/financiero/types/ConfiguracionFinanciera';
import type { AnioEscolar } from '@/modules/estructura-escolar/types/EstructuraEscolar';
import { jornadaDePrueba } from '@/modules/horarios/__tests__/jornadaDePrueba';

vi.mock('@/modules/academico/services/configuracionEvaluacionService');
vi.mock('@/modules/estructura-escolar/services/espaciosService');
vi.mock('@/modules/estructura-escolar/services/estructuraEscolarService');
vi.mock('@/modules/horarios/services/configuracionHorarioService');
vi.mock('@/modules/financiero/services/configuracionFinancieraService');

const ACTIVO: AnioEscolar = { id: 'a26', anio: 2026, activo: 'ACTIVO' };
const POR_ABRIR: AnioEscolar = { id: 'a27', anio: 2027, activo: 'POR_ABRIR' };

const FINANCIERA: ConfiguracionFinanciera = {
  anioEscolarId: 'a26',
  anio: 2026,
  configurado: true,
  puedeEditar: false,
  motivoBloqueo: 'Este año ya tiene obligaciones de pago generadas.',
  montoMatricula: 600,
  montoPension: 650,
  numeroPensiones: 10,
  aplicaMora: true,
  porcentajeMora: 5,
  diasGracia: 5,
  cronograma: [],
};

describe('AdministracionView', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(configuracionFinancieraService.obtenerConfiguracionFinanciera).mockResolvedValue(
      FINANCIERA,
    );
    vi.mocked(espaciosService.listar).mockResolvedValue([
      {
        id: 'e1',
        nombre: 'Aula 1.° A',
        tipo: 'AULA',
        descripcion: null,
        capacidad: 30,
        activo: true,
      },
      {
        id: 'e2',
        nombre: 'Sala de música',
        tipo: 'SALA_DE_MUSICA',
        descripcion: null,
        capacidad: 25,
        activo: true,
      },
      {
        id: 'e3',
        nombre: 'Taller de arte',
        tipo: 'TALLER',
        descripcion: null,
        capacidad: 20,
        activo: false,
      },
    ]);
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
        {
          path: '/director/administracion',
          name: 'director-administracion',
          component: AdministracionView,
        },
        {
          path: '/secciones',
          name: 'director-configuracion-secciones',
          component: { template: '<div />' },
        },
        {
          path: '/horarios',
          name: 'director-configuracion-horario',
          component: { template: '<div />' },
        },
        {
          path: '/espacios',
          name: 'director-configuracion-espacios',
          component: { template: '<div />' },
        },
        {
          path: '/academica',
          name: 'director-configuracion-academica',
          component: { template: '<div />' },
        },
        {
          path: '/financiera',
          name: 'director-configuracion-financiera',
          component: { template: '<div />' },
        },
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
        {
          path: '/director/administracion',
          name: 'director-administracion',
          component: AdministracionView,
        },
        {
          path: '/secciones',
          name: 'director-configuracion-secciones',
          component: { template: '<div />' },
        },
        {
          path: '/horarios',
          name: 'director-configuracion-horario',
          component: { template: '<div />' },
        },
        {
          path: '/espacios',
          name: 'director-configuracion-espacios',
          component: { template: '<div />' },
        },
        {
          path: '/academica',
          name: 'director-configuracion-academica',
          component: { template: '<div />' },
        },
        {
          path: '/financiera',
          name: 'director-configuracion-financiera',
          component: { template: '<div />' },
        },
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

  it('carga el resumen al volver al panel desde una ruta hija en la que se montó la vista', async () => {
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
        {
          path: '/horarios',
          name: 'director-configuracion-horario',
          component: { template: '<div />' },
        },
        {
          path: '/espacios',
          name: 'director-configuracion-espacios',
          component: { template: '<div />' },
        },
        {
          path: '/academica',
          name: 'director-configuracion-academica',
          component: { template: '<div />' },
        },
        {
          path: '/financiera',
          name: 'director-configuracion-financiera',
          component: { template: '<div />' },
        },
      ],
    });
    await router.push({ name: 'director-configuracion-secciones' });
    const wrapper = mount(AdministracionView, { global: { plugins: [router] } });
    await flushPromises();
    expect(estructuraEscolarService.listarAniosEscolares).not.toHaveBeenCalled();

    await router.push({ name: 'director-administracion' });
    await flushPromises();

    expect(wrapper.text()).not.toContain('Cargando el resumen institucional');
    expect(wrapper.text()).toContain('Año escolar 2026');
    expect(wrapper.text()).toContain('1 secciones');
  });

  it('actualiza el resumen cada vez que se vuelve al panel', async () => {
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
              component: { template: '<div />' },
            },
          ],
        },
        {
          path: '/horarios',
          name: 'director-configuracion-horario',
          component: { template: '<div />' },
        },
        {
          path: '/espacios',
          name: 'director-configuracion-espacios',
          component: { template: '<div />' },
        },
        {
          path: '/academica',
          name: 'director-configuracion-academica',
          component: { template: '<div />' },
        },
        {
          path: '/financiera',
          name: 'director-configuracion-financiera',
          component: { template: '<div />' },
        },
      ],
    });
    await router.push({ name: 'director-administracion' });
    const wrapper = mount(AdministracionView, { global: { plugins: [router] } });
    await flushPromises();
    expect(wrapper.text()).toContain('1 secciones');

    vi.mocked(estructuraEscolarService.listarSecciones).mockResolvedValue([
      { id: 's1', nombre: 'A', aforo: 30, gradoId: 'g1', anioEscolarId: 'a26' },
      { id: 's2', nombre: 'B', aforo: 30, gradoId: 'g1', anioEscolarId: 'a26' },
    ]);
    await router.push({ name: 'director-configuracion-secciones' });
    await router.push({ name: 'director-administracion' });
    await flushPromises();

    expect(wrapper.text()).toContain('2 secciones');
  });

  describe('tarjeta de configuración financiera', () => {
    async function montarPanel() {
      const router = createRouter({
        history: createMemoryHistory(),
        routes: [
          {
            path: '/director/administracion',
            name: 'director-administracion',
            component: AdministracionView,
          },
          {
            path: '/secciones',
            name: 'director-configuracion-secciones',
            component: { template: '<div />' },
          },
          {
            path: '/horarios',
            name: 'director-configuracion-horario',
            component: { template: '<div />' },
          },
          {
            path: '/espacios',
            name: 'director-configuracion-espacios',
            component: { template: '<div />' },
          },
          {
            path: '/academica',
            name: 'director-configuracion-academica',
            component: { template: '<div />' },
          },
          {
            path: '/financiera',
            name: 'director-configuracion-financiera',
            component: { template: '<div />' },
          },
        ],
      });
      await router.push({ name: 'director-administracion' });
      const wrapper = mount(AdministracionView, { global: { plugins: [router] } });
      await flushPromises();
      const tarjeta = wrapper
        .findAll('.configuracion-card')
        .find((card) => card.text().includes('Configuración financiera'));
      return { wrapper, tarjeta };
    }

    it('es un enlace a la pantalla de configuración financiera', async () => {
      const { tarjeta } = await montarPanel();

      expect(tarjeta?.element.tagName).toBe('A');
      expect(tarjeta?.attributes('href')).toBe('/financiera');
    });

    it('resume los montos del año activo', async () => {
      const { tarjeta } = await montarPanel();

      expect(configuracionFinancieraService.obtenerConfiguracionFinanciera).toHaveBeenCalledWith(
        'a26',
      );
      expect(tarjeta?.text()).toContain('Información disponible');
      expect(tarjeta?.text()).toContain('Matrícula S/ 600.00');
      expect(tarjeta?.text()).toContain('Pensión S/ 650.00 × 10');
      expect(tarjeta?.text()).toContain('Configuración en solo lectura');
    });

    it('indica que está pendiente cuando el año no tiene configuración', async () => {
      vi.mocked(configuracionFinancieraService.obtenerConfiguracionFinanciera).mockResolvedValue({
        ...FINANCIERA,
        configurado: false,
        puedeEditar: true,
        motivoBloqueo: null,
        montoMatricula: null,
        montoPension: null,
        numeroPensiones: null,
      });
      const { tarjeta } = await montarPanel();

      expect(tarjeta?.text()).toContain('La configuración financiera está pendiente.');
    });

    it('avisa si no se pudo consultar sin afectar a las demás tarjetas', async () => {
      vi.mocked(configuracionFinancieraService.obtenerConfiguracionFinanciera).mockRejectedValue(
        new Error('caída'),
      );
      const { wrapper, tarjeta } = await montarPanel();

      expect(tarjeta?.text()).toContain('No se pudo consultar la configuración financiera.');
      expect(wrapper.text()).toContain('1 secciones');
    });
  });

  describe('tarjeta de configuración de espacios', () => {
    async function montarPanel() {
      const router = createRouter({
        history: createMemoryHistory(),
        routes: [
          {
            path: '/director/administracion',
            name: 'director-administracion',
            component: AdministracionView,
          },
          {
            path: '/secciones',
            name: 'director-configuracion-secciones',
            component: { template: '<div />' },
          },
          {
            path: '/horarios',
            name: 'director-configuracion-horario',
            component: { template: '<div />' },
          },
          {
            path: '/espacios',
            name: 'director-configuracion-espacios',
            component: { template: '<div />' },
          },
          {
            path: '/academica',
            name: 'director-configuracion-academica',
            component: { template: '<div />' },
          },
          {
            path: '/financiera',
            name: 'director-configuracion-financiera',
            component: { template: '<div />' },
          },
        ],
      });
      await router.push({ name: 'director-administracion' });
      const wrapper = mount(AdministracionView, { global: { plugins: [router] } });
      await flushPromises();
      const tarjeta = wrapper
        .findAll('.configuracion-card')
        .find((card) => card.text().includes('Configuración de espacios'));
      return { wrapper, tarjeta };
    }

    it('es un enlace a la pantalla de configuración de espacios', async () => {
      const { tarjeta } = await montarPanel();

      expect(tarjeta?.element.tagName).toBe('A');
      expect(tarjeta?.attributes('href')).toBe('/espacios');
    });

    it('resume cuántos espacios activos hay', async () => {
      const { tarjeta } = await montarPanel();

      expect(tarjeta?.text()).toContain('Información disponible');
      expect(tarjeta?.text()).toContain('2 espacios activos');
    });

    it('indica que no hay espacios cuando la lista está vacía', async () => {
      vi.mocked(espaciosService.listar).mockResolvedValue([]);
      const { tarjeta } = await montarPanel();

      expect(tarjeta?.text()).toContain('Aún no hay espacios registrados.');
    });

    it('avisa si no se pudo consultar sin afectar a las demás tarjetas', async () => {
      vi.mocked(espaciosService.listar).mockRejectedValue(new Error('caída'));
      const { wrapper, tarjeta } = await montarPanel();

      expect(tarjeta?.text()).toContain('No se pudo consultar los espacios.');
      expect(wrapper.text()).toContain('1 secciones');
    });
  });
});
