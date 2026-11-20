import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import ListaAdministrativos from '../components/ListaAdministrativos.vue';
import ModalAsignarCursos from '../components/ModalAsignarCursos.vue';
import ModalAsignarTutoria from '../components/ModalAsignarTutoria.vue';
import ModalGestionarRoles from '../components/ModalGestionarRoles.vue';
import { usuariosService } from '../services/usuariosService';
import { useCatalogosUsuariosStore } from '../stores/catalogosUsuariosStore';
import type { ApoderadoItem, DocenteItem, EstudianteItem } from '../types/usuarios';
import PersonalAdministrativoView from '../views/PersonalAdministrativoView.vue';

// La vista lee la pestaña de la ruta y navega con el router: se simulan sin instalar uno.
vi.mock('vue-router', async (importarOriginal) => ({
  ...(await importarOriginal<typeof import('vue-router')>()),
  useRouter: () => ({ push: vi.fn<(destino: unknown) => Promise<void>>() }),
  useRoute: () => ({ query: {} }),
}));

vi.mock('../services/usuariosService', () => ({
  usuariosService: {
    listarDocentes: vi.fn<() => Promise<unknown>>(),
    listarEstudiantes: vi.fn<() => Promise<unknown>>(),
    listarApoderados: vi.fn<() => Promise<unknown>>(),
    listarAniosEscolares: vi.fn<() => Promise<unknown>>(),
    listarCursos: vi.fn<() => Promise<unknown>>(),
    listarCursosPorAnio: vi.fn<() => Promise<unknown>>(),
    listarAdministrativos: vi.fn<() => Promise<unknown>>(),
  },
}));

const DOCENTE = {
  id: 'doc-1',
  personaId: 'per-1',
  codigoDocente: 'DOC-001',
  fechaIngreso: '2024-01-01',
  activo: true,
  persona: { id: 'per-1', nombres: 'Carlos', apellidoPaterno: 'Mendoza', dni: '44556677' },
} as DocenteItem;
const ESTUDIANTE = {
  id: 'est-1',
  personaId: 'per-2',
  codigoEstudiante: 'EST-01',
  persona: { id: 'per-2', nombres: 'Lucía', apellidoPaterno: 'Ramos', dni: '77889900' },
} as EstudianteItem;
const APODERADO = {
  id: 'apo-1',
  personaId: 'per-3',
  persona: { id: 'per-3', nombres: 'Roberto', apellidoPaterno: 'Ramos', dni: '11223344' },
} as ApoderadoItem;

function montar(): VueWrapper {
  return mount(PersonalAdministrativoView, {
    global: { stubs: { teleport: true, RouterLink: true } },
  });
}

function boton(wrapper: VueWrapper, texto: string): ReturnType<VueWrapper['find']> {
  return wrapper.findAll('button').find((b) => b.text() === texto)!;
}

/** Cuenta cada petición de lista desde el montaje. */
function llamadas(): Record<'docentes' | 'estudiantes' | 'apoderados' | 'anios', number> {
  return {
    docentes: vi.mocked(usuariosService.listarDocentes).mock.calls.length,
    estudiantes: vi.mocked(usuariosService.listarEstudiantes).mock.calls.length,
    apoderados: vi.mocked(usuariosService.listarApoderados).mock.calls.length,
    anios: vi.mocked(usuariosService.listarAniosEscolares).mock.calls.length,
  };
}

describe('PersonalAdministrativoView: qué se vuelve a pedir tras guardar', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.resetAllMocks();
    vi.mocked(usuariosService.listarDocentes).mockResolvedValue([DOCENTE]);
    vi.mocked(usuariosService.listarEstudiantes).mockResolvedValue([ESTUDIANTE]);
    vi.mocked(usuariosService.listarApoderados).mockResolvedValue([APODERADO]);
    vi.mocked(usuariosService.listarAniosEscolares).mockResolvedValue([]);
    vi.mocked(usuariosService.listarCursos).mockResolvedValue([]);
    vi.mocked(usuariosService.listarCursosPorAnio).mockResolvedValue([]);
    vi.mocked(usuariosService.listarAdministrativos).mockResolvedValue({
      items: [],
      resumen: { directores: 0, administradores: 0 },
    });
  });

  it('F9: al montar pide cada lista y los años una sola vez', async () => {
    montar();
    await flushPromises();

    expect(llamadas()).toEqual({ docentes: 1, estudiantes: 1, apoderados: 1, anios: 1 });
  });

  it('F9: guardar roles recarga solo la lista de su pestaña y la de administrativos, sin tocar las otras listas ni los años', async () => {
    const wrapper = montar();
    await flushPromises();

    wrapper.getComponent(ModalGestionarRoles).vm.$emit('guardado', []);
    await flushPromises();

    expect(llamadas()).toEqual({ docentes: 2, estudiantes: 1, apoderados: 1, anios: 1 });
    expect(usuariosService.listarAdministrativos).toHaveBeenCalledTimes(2);
  });

  it('F9: tras guardar roles, las otras pestañas se actualizan al abrirlas y no antes', async () => {
    const wrapper = montar();
    await flushPromises();
    wrapper.getComponent(ModalGestionarRoles).vm.$emit('guardado', []);
    await flushPromises();
    expect(llamadas().apoderados).toBe(1);

    await wrapper.findAll('[role="tab"]')[2]!.trigger('click');
    await flushPromises();
    expect(llamadas()).toEqual({ docentes: 2, estudiantes: 1, apoderados: 2, anios: 1 });

    await wrapper.findAll('[role="tab"]')[0]!.trigger('click');
    await wrapper.findAll('[role="tab"]')[2]!.trigger('click');
    await flushPromises();
    expect(llamadas().apoderados).toBe(2);
  });

  it('F9: guardar roles desde la pestaña Apoderados recarga solo los apoderados', async () => {
    const wrapper = montar();
    await flushPromises();
    await wrapper.findAll('[role="tab"]')[2]!.trigger('click');

    wrapper.getComponent(ModalGestionarRoles).vm.$emit('guardado', []);
    await flushPromises();

    expect(llamadas()).toEqual({ docentes: 1, estudiantes: 1, apoderados: 2, anios: 1 });
  });

  it('CA-19b: guardar roles desde Administrativos deja Docentes y Apoderados para pedirse al abrirlas', async () => {
    const wrapper = montar();
    await flushPromises();
    await wrapper.findAll('[role="tab"]')[3]!.trigger('click');

    wrapper.getComponent(ListaAdministrativos).vm.$emit('rolesGuardados');
    await flushPromises();
    expect(llamadas()).toEqual({ docentes: 1, estudiantes: 1, apoderados: 1, anios: 1 });

    await wrapper.findAll('[role="tab"]')[0]!.trigger('click');
    await flushPromises();
    await wrapper.findAll('[role="tab"]')[2]!.trigger('click');
    await flushPromises();
    expect(llamadas()).toEqual({ docentes: 2, estudiantes: 1, apoderados: 2, anios: 1 });
  });

  it('CA-19b: sin guardar roles en Administrativos, volver a Docentes y Apoderados no pide nada', async () => {
    const wrapper = montar();
    await flushPromises();
    await wrapper.findAll('[role="tab"]')[3]!.trigger('click');

    await wrapper.findAll('[role="tab"]')[0]!.trigger('click');
    await wrapper.findAll('[role="tab"]')[2]!.trigger('click');
    await flushPromises();

    expect(llamadas()).toEqual({ docentes: 1, estudiantes: 1, apoderados: 1, anios: 1 });
  });

  it('F9: guardar la tutoría recarga solo los docentes', async () => {
    const wrapper = montar();
    await flushPromises();

    wrapper.getComponent(ModalAsignarTutoria).vm.$emit('guardado');
    await flushPromises();

    expect(llamadas()).toEqual({ docentes: 2, estudiantes: 1, apoderados: 1, anios: 1 });
  });

  it('F9: guardar cursos recarga solo los docentes y deja los cursos del catálogo para pedirlos de nuevo', async () => {
    const wrapper = montar();
    await flushPromises();
    const catalogos = useCatalogosUsuariosStore();
    await catalogos.cargarCursos();
    expect(usuariosService.listarCursos).toHaveBeenCalledTimes(1);

    wrapper.getComponent(ModalAsignarCursos).vm.$emit('guardado', DOCENTE);
    await flushPromises();
    await catalogos.cargarCursos();

    expect(llamadas()).toEqual({ docentes: 2, estudiantes: 1, apoderados: 1, anios: 1 });
    expect(usuariosService.listarCursos).toHaveBeenCalledTimes(2);
  });

  it('F9: «Actualizar» recarga todas las listas y vuelve a pedir años y cursos', async () => {
    const wrapper = montar();
    await flushPromises();
    const catalogos = useCatalogosUsuariosStore();
    await catalogos.cargarCursos();

    await boton(wrapper, 'Actualizar').trigger('click');
    await flushPromises();
    await catalogos.cargarCursos();

    expect(llamadas()).toEqual({ docentes: 2, estudiantes: 2, apoderados: 2, anios: 2 });
    expect(usuariosService.listarCursos).toHaveBeenCalledTimes(2);
  });

  it('F9: al salir de la pantalla los catálogos quedan para pedirse de nuevo en la próxima visita', async () => {
    const wrapper = montar();
    await flushPromises();
    const catalogos = useCatalogosUsuariosStore();
    await catalogos.cargarCursos();

    wrapper.unmount();
    await catalogos.cargarCursos();

    expect(usuariosService.listarCursos).toHaveBeenCalledTimes(2);
  });
});
