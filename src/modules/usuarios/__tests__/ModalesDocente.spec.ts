import { mount, flushPromises } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ModalAsignarTutoria from '../components/ModalAsignarTutoria.vue';
import ModalAsignarCursos from '../components/ModalAsignarCursos.vue';
import { usuariosService } from '../services/usuariosService';
import type { DocenteItem } from '../types/usuarios';
import { useNotificacionesStore } from '@/shared/stores/useNotificacionesStore';

vi.mock('../services/usuariosService', () => ({
  usuariosService: {
    obtenerTutoriasDocente: vi.fn<() => Promise<unknown>>(),
    listarSeccionesDisponiblesTutoria: vi.fn<() => Promise<unknown>>(),
    asignarTutorSeccion: vi.fn<() => Promise<unknown>>(),
    listarAniosEscolares: vi.fn<() => Promise<unknown>>(),
    listarCursos: vi.fn<() => Promise<unknown>>(),
    listarCursosPorAnio: vi.fn<() => Promise<unknown>>(),
    actualizarDocente: vi.fn<() => Promise<unknown>>(),
  },
}));

describe('ModalAsignarTutoria - Liberar tutoría', () => {
  const docenteMock: DocenteItem = {
    id: 'doc-uuid-1',
    codigoDocente: 'DOC-001',
    fechaIngreso: '2024-01-01',
    activo: true,
    persona: {
      id: 'per-1',
      nombres: 'María',
      apellidoPaterno: 'García',
      dni: '12345678',
    },
  };

  beforeEach(() => {
    // Las ventanas piden años y cursos al store de catálogos, que necesita un Pinia activo.
    setActivePinia(createPinia());
    vi.clearAllMocks();
    vi.mocked(usuariosService.listarAniosEscolares).mockResolvedValue([
      { id: 'anio-2026', anio: 2026, activo: 'ACTIVO' },
    ]);
    vi.mocked(usuariosService.listarSeccionesDisponiblesTutoria).mockResolvedValue([]);
  });

  it('usa seccionId para liberar la tutoría cuando se hace clic en Liberar Tutoría', async () => {
    vi.mocked(usuariosService.obtenerTutoriasDocente).mockResolvedValue([
      {
        seccionId: 'seccion-uuid-99',
        seccionNombre: 'Sección B',
        aforo: 28,
        grado: { id: 'grado-1', nombre: '1ro Secundaria' },
        anioEscolar: { id: 'anio-2026', anio: 2026, estado: 'ACTIVO' },
      },
    ]);
    vi.mocked(usuariosService.asignarTutorSeccion).mockResolvedValue({});

    const wrapper = mount(ModalAsignarTutoria, {
      props: {
        abierto: true,
        docente: docenteMock,
      },
      global: {
        stubs: {
          teleport: true,
        },
      },
    });

    await flushPromises();

    expect(wrapper.text()).toContain('Sección B');

    // Click Liberar Tutoría
    const btnLiberar = wrapper.findAll('button').find((b) => b.text().includes('Liberar Tutoría'));
    expect(btnLiberar).toBeDefined();

    await btnLiberar!.trigger('click');
    await flushPromises();

    expect(usuariosService.asignarTutorSeccion).toHaveBeenCalledWith('seccion-uuid-99', null);
  });
});

describe('ModalAsignarCursos - Asignación de 0 y múltiples cursos', () => {
  const docenteMock: DocenteItem = {
    id: 'doc-uuid-1',
    codigoDocente: 'DOC-001',
    fechaIngreso: '2024-01-01',
    activo: true,
    persona: {
      id: 'per-1',
      nombres: 'María',
      apellidoPaterno: 'García',
      dni: '12345678',
    },
    componentesCurriculares: [{ id: 'curso-1', nombre: 'Matemática', codigo: 'MAT' }],
  };

  beforeEach(() => {
    // Las ventanas piden años y cursos al store de catálogos, que necesita un Pinia activo.
    setActivePinia(createPinia());
    vi.clearAllMocks();
    vi.mocked(usuariosService.listarAniosEscolares).mockResolvedValue([
      { id: 'anio-2026', anio: 2026, activo: 'ACTIVO' },
    ]);
    vi.mocked(usuariosService.listarCursosPorAnio).mockResolvedValue([
      { id: 'curso-1', nombre: 'Matemática', codigo: 'MAT' },
      { id: 'curso-2', nombre: 'Comunicación', codigo: 'COM' },
    ]);
    vi.mocked(usuariosService.listarCursos).mockResolvedValue([
      { id: 'curso-1', nombre: 'Matemática', codigo: 'MAT' },
      { id: 'curso-2', nombre: 'Comunicación', codigo: 'COM' },
    ]);
  });

  it('permite deseleccionar todos los cursos (0 cursos) y guardar', async () => {
    vi.mocked(usuariosService.actualizarDocente).mockResolvedValue(docenteMock);

    const wrapper = mount(ModalAsignarCursos, {
      props: {
        abierto: true,
        docente: docenteMock,
      },
      global: {
        stubs: {
          teleport: true,
        },
      },
    });

    await flushPromises();

    // Deseleccionar todos
    const btnDeseleccionar = wrapper
      .findAll('button')
      .find((b) => b.text().includes('Deseleccionar visibles'));
    expect(btnDeseleccionar).toBeDefined();
    await btnDeseleccionar!.trigger('click');

    // Guardar
    const btnGuardar = wrapper
      .findAll('button')
      .find((b) => b.text().includes('Guardar Asignaciones'));
    expect(btnGuardar).toBeDefined();
    await btnGuardar!.trigger('click');
    await flushPromises();

    expect(usuariosService.actualizarDocente).toHaveBeenCalledWith('doc-uuid-1', {
      componentesCurricularesIds: [],
    });
  });

  it('permite seleccionar múltiples cursos (>1 cursos) y guardar', async () => {
    vi.mocked(usuariosService.actualizarDocente).mockResolvedValue(docenteMock);

    const wrapper = mount(ModalAsignarCursos, {
      props: {
        abierto: true,
        docente: docenteMock,
      },
      global: {
        stubs: {
          teleport: true,
        },
      },
    });

    await flushPromises();

    // Seleccionar todos (2 cursos)
    const btnSeleccionarTodos = wrapper
      .findAll('button')
      .find((b) => b.text().includes('Seleccionar visibles'));
    expect(btnSeleccionarTodos).toBeDefined();
    await btnSeleccionarTodos!.trigger('click');

    // Guardar
    const btnGuardar = wrapper
      .findAll('button')
      .find((b) => b.text().includes('Guardar Asignaciones'));
    await btnGuardar!.trigger('click');
    await flushPromises();

    expect(usuariosService.actualizarDocente).toHaveBeenCalledWith('doc-uuid-1', {
      componentesCurricularesIds: ['curso-1', 'curso-2'],
    });
  });
});

describe('Avisos de éxito al guardar desde las ventanas del docente', () => {
  const docente: DocenteItem = {
    id: 'doc-1',
    codigoDocente: 'DOC-001',
    fechaIngreso: '2024-01-01',
    activo: true,
    persona: { id: 'per-1', nombres: 'María', apellidoPaterno: 'García', dni: '12345678' },
  };
  const avisos = () => useNotificacionesStore().cola.map((a) => [a.tipo, a.mensaje]);

  beforeEach(() => {
    setActivePinia(createPinia());
    vi.clearAllMocks();
    vi.mocked(usuariosService.listarAniosEscolares).mockResolvedValue([
      { id: 'anio-2026', anio: 2026, activo: 'ACTIVO' },
    ]);
    vi.mocked(usuariosService.listarSeccionesDisponiblesTutoria).mockResolvedValue([]);
  });

  it('guardar los cursos avisa que se actualizaron los cursos del docente', async () => {
    vi.mocked(usuariosService.actualizarDocente).mockResolvedValue(docente);
    const wrapper = mount(ModalAsignarCursos, {
      props: { abierto: true, docente },
      global: { stubs: { teleport: true } },
    });
    await flushPromises();

    await wrapper
      .findAll('button')
      .find((b) => b.text().includes('Guardar Asignaciones'))!
      .trigger('click');
    await flushPromises();

    expect(avisos()).toEqual([['exito', 'Cursos de María García actualizados.']]);
  });

  it('si falla guardar los cursos no hay aviso de éxito', async () => {
    vi.mocked(usuariosService.actualizarDocente).mockRejectedValue(new Error('x'));
    const wrapper = mount(ModalAsignarCursos, {
      props: { abierto: true, docente },
      global: { stubs: { teleport: true } },
    });
    await flushPromises();

    await wrapper
      .findAll('button')
      .find((b) => b.text().includes('Guardar Asignaciones'))!
      .trigger('click');
    await flushPromises();

    expect(avisos()).toEqual([]);
  });

  it('liberar la tutoría avisa que se quitó la tutoría del docente', async () => {
    vi.mocked(usuariosService.obtenerTutoriasDocente).mockResolvedValue([
      {
        seccionId: 'seccion-1',
        seccionNombre: 'Sección B',
        aforo: 28,
        grado: { id: 'grado-1', nombre: '1ro Secundaria' },
        anioEscolar: { id: 'anio-2026', anio: 2026, estado: 'ACTIVO' },
      },
    ]);
    vi.mocked(usuariosService.asignarTutorSeccion).mockResolvedValue({});
    const wrapper = mount(ModalAsignarTutoria, {
      props: { abierto: true, docente },
      global: { stubs: { teleport: true } },
    });
    await flushPromises();

    await wrapper
      .findAll('button')
      .find((b) => b.text().includes('Liberar Tutoría'))!
      .trigger('click');
    await flushPromises();

    expect(avisos()).toEqual([['exito', 'Se quitó la tutoría de María García.']]);
  });
});
