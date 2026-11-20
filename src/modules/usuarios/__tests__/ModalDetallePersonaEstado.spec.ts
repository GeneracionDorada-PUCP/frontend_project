import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import ModalDetallePersona from '../components/ModalDetallePersona.vue';
import { usuariosService } from '../services/usuariosService';
import type {
  ApoderadoItem,
  DocenteItem,
  EstadoPersona,
  EstudianteItem,
  TipoPersona,
} from '../types/usuarios';

vi.mock('../services/usuariosService', () => ({
  usuariosService: {
    obtenerRolesPersona: vi.fn<(personaId: string) => Promise<unknown>>(),
    obtenerBloqueo: vi.fn<(personaId: string) => Promise<unknown>>(),
    listarAniosEscolares: vi.fn<() => Promise<unknown>>(),
    obtenerTutoriasDocente: vi.fn<() => Promise<unknown>>(),
    obtenerAsignacionesDocente: vi.fn<() => Promise<unknown>>(),
    listarCursosPorAnio: vi.fn<() => Promise<unknown>>(),
  },
}));

const persona = { id: 'per-1', nombres: 'Juanito', apellidoPaterno: 'Alimaña', dni: '75768483' };

function docente(activo: boolean, estado?: EstadoPersona | null): DocenteItem {
  return {
    id: 'doc-1',
    codigoDocente: 'DOC-001',
    fechaIngreso: '2024-01-01',
    activo,
    persona,
    ...(estado === undefined ? {} : { estado }),
  } as DocenteItem;
}

function estudiante(estado?: EstadoPersona | null): EstudianteItem {
  return {
    id: 'est-1',
    codigoEstudiante: 'EST-75768483',
    // El campo antiguo: «no eliminado». La ficha ya no debe mirarlo.
    activo: true,
    persona,
    ...(estado === undefined ? {} : { estado }),
  } as EstudianteItem;
}

function apoderado(estado?: EstadoPersona | null): ApoderadoItem {
  return { id: 'apo-1', persona, ...(estado === undefined ? {} : { estado }) } as ApoderadoItem;
}

async function abrirFicha(
  tipo: TipoPersona,
  elegida: DocenteItem | EstudianteItem | ApoderadoItem,
): Promise<VueWrapper> {
  const wrapper = mount(ModalDetallePersona, {
    props: { abierto: true, tipo, persona: elegida },
    global: { stubs: { teleport: true } },
  });
  await flushPromises();
  return wrapper;
}

describe('ModalDetallePersona: estado en el encabezado de la ficha', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.clearAllMocks();
    vi.mocked(usuariosService.obtenerRolesPersona).mockResolvedValue({
      personaId: 'per-1',
      nombre: 'Juanito Alimaña',
      tieneCuenta: false,
      correoAcceso: null,
      estadoCuenta: null,
      roles: [],
      opciones: [],
      directoresActivosOtros: 0,
      cursosDeBaja: [],
    } as never);
    vi.mocked(usuariosService.listarAniosEscolares).mockResolvedValue([]);
    vi.mocked(usuariosService.obtenerTutoriasDocente).mockResolvedValue([]);
    vi.mocked(usuariosService.obtenerAsignacionesDocente).mockResolvedValue([]);
  });

  it('CA-68: un estudiante sin matrícula vigente se ve Inactivo, igual que en la tabla, y se explica', async () => {
    const wrapper = await abrirFicha('estudiante', estudiante('INACTIVO'));

    const pastilla = wrapper.get('[data-testid="estado-persona"]');
    expect(pastilla.text()).toBe('Inactivo');
    expect(pastilla.attributes('title')).toBe(
      'No tiene matrícula vigente en el año escolar activo',
    );
  });

  it('CA-68: un estudiante con matrícula vigente se ve Activo', async () => {
    const wrapper = await abrirFicha('estudiante', estudiante('ACTIVO'));

    expect(wrapper.get('[data-testid="estado-persona"]').text()).toBe('Activo');
  });

  it('CA-68: un docente con la cuenta bloqueada se ve Bloqueado aunque su perfil esté activo', async () => {
    const wrapper = await abrirFicha('docente', docente(true, 'BLOQUEADO'));

    expect(wrapper.get('[data-testid="estado-persona"]').text()).toBe('Bloqueado');
  });

  it('CA-68: un docente con el perfil inactivo se ve Inactivo', async () => {
    const wrapper = await abrirFicha('docente', docente(false, 'INACTIVO'));

    expect(wrapper.get('[data-testid="estado-persona"]').text()).toBe('Inactivo');
  });

  it('CA-68: un apoderado con la cuenta pendiente se ve Pendiente', async () => {
    const wrapper = await abrirFicha('apoderado', apoderado('PENDIENTE'));

    expect(wrapper.get('[data-testid="estado-persona"]').text()).toBe('Pendiente');
  });

  it('CA-68: sin estado (no hay año activo o quien consulta no lo ve) la ficha no inventa uno', async () => {
    const wrapper = await abrirFicha('estudiante', estudiante(null));

    expect(wrapper.find('[data-testid="estado-persona"]').exists()).toBe(false);
  });
});
