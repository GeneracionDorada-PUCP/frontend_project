import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import ModalAsignarCursos from '../components/ModalAsignarCursos.vue';
import ModalAsignarTutoria from '../components/ModalAsignarTutoria.vue';
import ModalDetallePersona from '../components/ModalDetallePersona.vue';
import ModalEditarPersona from '../components/ModalEditarPersona.vue';
import { usuariosService } from '../services/usuariosService';
import type {
  AnioEscolarItem,
  ComponenteCurricularItem,
  DocenteItem,
  TutoriaDocente,
  VistaRolesPersona,
} from '../types/usuarios';

vi.mock('../services/usuariosService', () => ({
  usuariosService: {
    listarAniosEscolares: vi.fn<() => Promise<unknown>>(),
    listarCursos: vi.fn<() => Promise<unknown>>(),
    listarCursosPorAnio: vi.fn<(anioId: string) => Promise<unknown>>(),
    obtenerTutoriasDocente: vi.fn<(id: string, anioId?: string) => Promise<unknown>>(),
    obtenerAsignacionesDocente: vi.fn<(id: string, anioId?: string) => Promise<unknown>>(),
    listarSeccionesDisponiblesTutoria: vi.fn<(anioId: string) => Promise<unknown>>(),
    obtenerRolesPersona: vi.fn<(personaId: string) => Promise<unknown>>(),
    actualizarDocente: vi.fn<() => Promise<unknown>>(),
  },
}));

const ANIOS: AnioEscolarItem[] = [{ id: 'anio-2026', anio: 2026, activo: 'ACTIVO' }];
const CURSOS: ComponenteCurricularItem[] = [
  { id: 'curso-1', nombre: 'Matemática', codigo: 'MAT' },
  { id: 'curso-2', nombre: 'Comunicación', codigo: 'COM' },
];

const DOCENTE: DocenteItem = {
  id: 'doc-1',
  codigoDocente: 'DOC-001',
  fechaIngreso: '2024-01-01',
  activo: true,
  persona: { id: 'per-1', nombres: 'María', apellidoPaterno: 'García', dni: '12345678' },
  componentesCurriculares: [{ id: 'curso-1', nombre: 'Matemática', codigo: 'MAT' }],
};

const VISTA_ROLES = {
  personaId: 'per-1',
  nombre: 'María García',
  tieneCuenta: true,
  correoAcceso: 'maria@colegio.edu.pe',
  estadoCuenta: 'ACTIVA',
  roles: ['Docente'],
  opciones: [],
  directoresActivosOtros: 0,
  cursosAnteriores: [],
} as VistaRolesPersona;

/** Promesa que la prueba resuelve a mano para comprobar qué ya salió antes de que llegue una respuesta. */
function pendiente<T>(): { promesa: Promise<T>; resolver: (valor: T) => void } {
  let resolver: (valor: T) => void = () => undefined;
  const promesa = new Promise<T>((alResolver) => {
    resolver = alResolver;
  });
  return { promesa, resolver };
}

const PIE = { global: { stubs: { teleport: true } } };

function montarCursos(abierto: boolean): VueWrapper {
  return mount(ModalAsignarCursos, { props: { abierto, docente: DOCENTE }, ...PIE });
}

function montarTutoria(abierto: boolean): VueWrapper {
  return mount(ModalAsignarTutoria, { props: { abierto, docente: DOCENTE }, ...PIE });
}

describe('Ventanas de personal: peticiones compartidas y en paralelo', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.resetAllMocks();
    vi.mocked(usuariosService.listarAniosEscolares).mockResolvedValue(ANIOS);
    vi.mocked(usuariosService.listarCursos).mockResolvedValue(CURSOS);
    vi.mocked(usuariosService.listarCursosPorAnio).mockResolvedValue(CURSOS);
    vi.mocked(usuariosService.obtenerTutoriasDocente).mockResolvedValue([]);
    vi.mocked(usuariosService.obtenerAsignacionesDocente).mockResolvedValue([]);
    vi.mocked(usuariosService.listarSeccionesDisponiblesTutoria).mockResolvedValue([]);
    vi.mocked(usuariosService.obtenerRolesPersona).mockResolvedValue(VISTA_ROLES);
  });

  it('F9: abrir «Cursos» dos veces no repite la petición de años ni la de cursos', async () => {
    const wrapper = montarCursos(true);
    await flushPromises();
    await wrapper.setProps({ abierto: false });
    await wrapper.setProps({ abierto: true });
    await flushPromises();

    expect(usuariosService.listarAniosEscolares).toHaveBeenCalledTimes(1);
    expect(usuariosService.listarCursosPorAnio).toHaveBeenCalledTimes(1);
    expect(wrapper.text()).toContain('Comunicación');
  });

  it('F9: «Cursos» y «Tutoría» abiertas una tras otra piden los años una sola vez', async () => {
    const cursos = montarCursos(true);
    await flushPromises();
    const tutoria = montarTutoria(true);
    await flushPromises();

    expect(usuariosService.listarAniosEscolares).toHaveBeenCalledTimes(1);
    expect(cursos.text()).toContain('Año escolar 2026');
    expect(tutoria.text()).toContain('Año Lectivo 2026');
  });

  it('F9: «Cursos» abierta con los años aún en camino espera la misma petición, sin repetirla', async () => {
    const anios = pendiente<AnioEscolarItem[]>();
    vi.mocked(usuariosService.listarAniosEscolares).mockReturnValue(anios.promesa);
    const cursos = montarCursos(true);
    const tutoria = montarTutoria(true);
    await flushPromises();

    anios.resolver(ANIOS);
    await flushPromises();

    expect(usuariosService.listarAniosEscolares).toHaveBeenCalledTimes(1);
    expect(cursos.text()).toContain('Comunicación');
    expect(tutoria.text()).toContain('Año Lectivo 2026');
    expect(usuariosService.listarSeccionesDisponiblesTutoria).toHaveBeenCalledTimes(1);
  });

  it('F9: «Tutoría» pide las tutorías del docente junto con los años, sin esperar a que lleguen', async () => {
    const anios = pendiente<AnioEscolarItem[]>();
    vi.mocked(usuariosService.listarAniosEscolares).mockReturnValue(anios.promesa);
    const wrapper = montarTutoria(false);

    await wrapper.setProps({ abierto: true });
    await flushPromises();

    expect(usuariosService.listarAniosEscolares).toHaveBeenCalledTimes(1);
    expect(usuariosService.obtenerTutoriasDocente).toHaveBeenCalledTimes(1);
    expect(usuariosService.listarSeccionesDisponiblesTutoria).not.toHaveBeenCalled();

    anios.resolver(ANIOS);
    await flushPromises();

    expect(usuariosService.listarSeccionesDisponiblesTutoria).toHaveBeenCalledWith('anio-2026');
  });

  it('F9: «Tutoría» con los años ya cargados pide tutorías y secciones juntas, una sola vez cada una', async () => {
    const tutorias = pendiente<TutoriaDocente[]>();
    vi.mocked(usuariosService.obtenerTutoriasDocente).mockReturnValue(tutorias.promesa);
    montarCursos(true);
    await flushPromises();
    const wrapper = montarTutoria(false);

    await wrapper.setProps({ abierto: true });
    await flushPromises();

    expect(usuariosService.obtenerTutoriasDocente).toHaveBeenCalledTimes(1);
    expect(usuariosService.listarSeccionesDisponiblesTutoria).toHaveBeenCalledTimes(1);
    tutorias.resolver([]);
    await flushPromises();
    expect(usuariosService.obtenerTutoriasDocente).toHaveBeenCalledTimes(1);
  });

  it('F9: la ficha del docente reutiliza los años y los cursos del año ya pedidos por «Cursos»', async () => {
    montarCursos(true);
    await flushPromises();
    const ficha = mount(ModalDetallePersona, {
      props: { abierto: false, tipo: 'docente', persona: DOCENTE },
      ...PIE,
    });

    await ficha.setProps({ abierto: true });
    await flushPromises();

    expect(usuariosService.listarAniosEscolares).toHaveBeenCalledTimes(1);
    expect(usuariosService.listarCursosPorAnio).toHaveBeenCalledTimes(1);
    expect(usuariosService.obtenerTutoriasDocente).toHaveBeenCalledTimes(1);
    expect(usuariosService.obtenerAsignacionesDocente).toHaveBeenCalledTimes(1);
  });

  it('F9: la ficha pide juntas las tutorías, las asignaciones y los cursos vigentes', async () => {
    const tutorias = pendiente<TutoriaDocente[]>();
    vi.mocked(usuariosService.obtenerTutoriasDocente).mockReturnValue(tutorias.promesa);
    const ficha = mount(ModalDetallePersona, {
      props: { abierto: false, tipo: 'docente', persona: DOCENTE },
      ...PIE,
    });

    await ficha.setProps({ abierto: true });
    await flushPromises();

    expect(usuariosService.obtenerTutoriasDocente).toHaveBeenCalledTimes(1);
    expect(usuariosService.obtenerAsignacionesDocente).toHaveBeenCalledTimes(1);
    expect(usuariosService.listarCursosPorAnio).toHaveBeenCalledTimes(1);
    tutorias.resolver([]);
    await flushPromises();
    expect(usuariosService.obtenerTutoriasDocente).toHaveBeenCalledTimes(1);
  });

  it('F9: abrir la ficha dos veces no repite los años ni los cursos vigentes', async () => {
    const ficha = mount(ModalDetallePersona, {
      props: { abierto: false, tipo: 'docente', persona: DOCENTE },
      ...PIE,
    });

    await ficha.setProps({ abierto: true });
    await flushPromises();
    await ficha.setProps({ abierto: false });
    await ficha.setProps({ abierto: true });
    await flushPromises();

    expect(usuariosService.listarAniosEscolares).toHaveBeenCalledTimes(1);
    expect(usuariosService.listarCursosPorAnio).toHaveBeenCalledTimes(1);
    expect(usuariosService.obtenerTutoriasDocente).toHaveBeenCalledTimes(2);
  });

  it('F9: «Editar» de un docente abierta dos veces pide el catálogo de cursos una sola vez', async () => {
    const wrapper = mount(ModalEditarPersona, {
      props: { abierto: false, tipo: 'docente', persona: DOCENTE },
      ...PIE,
    });

    await wrapper.setProps({ abierto: true });
    await flushPromises();
    await wrapper.setProps({ abierto: false });
    await wrapper.setProps({ abierto: true });
    await flushPromises();

    expect(usuariosService.listarCursos).toHaveBeenCalledTimes(1);
    expect(wrapper.text()).toContain('Comunicación');
  });
});
