import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useConfirmacionStore } from '@/shared/stores/useConfirmacionStore';

import ModalAsignarCursos from '../components/ModalAsignarCursos.vue';
import ModalAsignarTutoria from '../components/ModalAsignarTutoria.vue';
import ModalGestionarRoles from '../components/ModalGestionarRoles.vue';
import { usuariosService } from '../services/usuariosService';
import type { ApoderadoItem, DocenteItem, EstudianteItem, VistaBloqueo } from '../types/usuarios';
import PersonalAdministrativoView from '../views/PersonalAdministrativoView.vue';

const irA = vi.hoisted(() => vi.fn<(destino: unknown) => Promise<void>>());
const consulta = vi.hoisted(() => ({ pestana: undefined as string | undefined }));
vi.mock('vue-router', async (importarOriginal) => ({
  ...(await importarOriginal<typeof import('vue-router')>()),
  useRouter: () => ({ push: irA }),
  useRoute: () => ({ query: { pestana: consulta.pestana } }),
}));

vi.mock('../services/usuariosService', () => ({
  usuariosService: {
    listarDocentes: vi.fn<() => Promise<unknown>>(),
    listarEstudiantes: vi.fn<() => Promise<unknown>>(),
    listarApoderados: vi.fn<() => Promise<unknown>>(),
    listarCursos: vi.fn<() => Promise<unknown>>(),
    listarAniosEscolares: vi.fn<() => Promise<unknown>>(),
    listarAdministrativos: vi.fn<() => Promise<unknown>>(),
    obtenerBloqueo: vi.fn<(personaId: string) => Promise<unknown>>(),
    actualizarDocente: vi.fn<(id: string, payload: unknown) => Promise<unknown>>(),
  },
}));

const DOCENTES = [
  {
    id: 'doc-1',
    personaId: 'per-1',
    codigoDocente: 'DOC-001',
    fechaIngreso: '2024-01-01',
    activo: true,
    persona: { id: 'per-1', nombres: 'Carlos', apellidoPaterno: 'Mendoza', dni: '44556677' },
    componentesCurriculares: [],
    docente_componente: [],
  },
];
const ESTUDIANTES = [
  {
    id: 'est-1',
    personaId: 'per-2',
    codigoEstudiante: 'EST-1',
    persona: { id: 'per-2', nombres: 'Lucía', apellidoPaterno: 'Ramos', dni: '77889900' },
    estudiante_apoderado: [],
  },
];
const APODERADOS = [
  {
    id: 'apo-1',
    personaId: 'per-3',
    persona: { id: 'per-3', nombres: 'Roberto', apellidoPaterno: 'Ramos', dni: '11223344' },
    estudiante_apoderado: [],
  },
];

function vista(sobrescribir: Partial<VistaBloqueo> = {}): VistaBloqueo {
  return {
    tieneCuenta: true,
    estadoCuenta: 'ACTIVA',
    accion: 'BLOQUEAR',
    permitido: true,
    motivo: null,
    avisaSinDirector: false,
    ...sobrescribir,
  };
}

async function montar(tab: 'docente' | 'estudiante' | 'apoderado'): Promise<VueWrapper> {
  consulta.pestana = tab;
  const wrapper = mount(PersonalAdministrativoView, {
    global: { stubs: { teleport: true, BaseModal: true, ModalGestionarRoles: true } },
    attachTo: document.body,
  });
  await vi.dynamicImportSettled();
  await flushPromises();
  return wrapper;
}

async function abrirMenuDeFila(wrapper: VueWrapper): Promise<void> {
  await wrapper.get('tbody tr button[aria-haspopup="menu"]').trigger('click');
  await flushPromises();
}

function opciones(wrapper: VueWrapper): string[] {
  return wrapper.findAll('[role="menuitem"]').map((o) => o.text());
}

async function elegir(wrapper: VueWrapper, texto: string): Promise<void> {
  const opcion = wrapper.findAll('[role="menuitem"]').find((o) => o.text().includes(texto))!;
  await opcion.trigger('click');
  await flushPromises();
}

describe('PersonalAdministrativoView: menú de más acciones por fila (TR-H18)', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    document.body.innerHTML = '';
    irA.mockReset();
    vi.clearAllMocks();
    vi.mocked(usuariosService.listarDocentes).mockResolvedValue(
      DOCENTES as unknown as DocenteItem[],
    );
    vi.mocked(usuariosService.listarEstudiantes).mockResolvedValue(
      ESTUDIANTES as unknown as EstudianteItem[],
    );
    vi.mocked(usuariosService.listarApoderados).mockResolvedValue(
      APODERADOS as unknown as ApoderadoItem[],
    );
    vi.mocked(usuariosService.listarCursos).mockResolvedValue([]);
    vi.mocked(usuariosService.listarAniosEscolares).mockResolvedValue([]);
    vi.mocked(usuariosService.listarAdministrativos).mockResolvedValue({
      items: [],
      resumen: { directores: 0, administradores: 0 },
    });
    vi.mocked(usuariosService.obtenerBloqueo).mockResolvedValue(vista());
  });

  it('CA-60: la fila de un docente trae «Ver Ficha» y el menú, sin los botones Cursos y Tutoría', async () => {
    const wrapper = await montar('docente');

    const botones = wrapper.get('tbody tr').findAll('button');
    expect(botones.map((b) => b.text() || b.attributes('aria-label'))).toEqual([
      'Ver Ficha',
      'Más acciones de Carlos Mendoza',
    ]);
    wrapper.unmount();
  });

  it('CA-60: el menú del docente ofrece Editar datos, Asignar cursos, Asignar tutoría, Gestionar roles y Bloquear usuario', async () => {
    const wrapper = await montar('docente');

    await abrirMenuDeFila(wrapper);

    expect(opciones(wrapper)).toEqual([
      'Editar datos',
      'Asignar cursos',
      'Asignar tutoría',
      'Gestionar roles',
      'Inactivar docente',
      'Bloquear usuario',
    ]);
    expect(usuariosService.obtenerBloqueo).toHaveBeenCalledWith('per-1');
    wrapper.unmount();
  });

  it.each([
    ['Asignar cursos', ModalAsignarCursos],
    ['Asignar tutoría', ModalAsignarTutoria],
  ] as const)('«%s» del menú abre su ventana para ese docente', async (texto, modal) => {
    const wrapper = await montar('docente');
    await abrirMenuDeFila(wrapper);

    await elegir(wrapper, texto);

    expect(wrapper.findComponent(modal).props('abierto')).toBe(true);
    expect(wrapper.findComponent(modal).props('docente')).toMatchObject({ id: 'doc-1' });
    wrapper.unmount();
  });

  it('«Gestionar roles» del menú abre la ventana de roles de esa persona', async () => {
    const wrapper = await montar('docente');
    await abrirMenuDeFila(wrapper);

    await elegir(wrapper, 'Gestionar roles');

    const ventana = wrapper.findComponent(ModalGestionarRoles);
    expect(ventana.props('abierto')).toBe(true);
    expect(ventana.props('personaId')).toBe('per-1');
    wrapper.unmount();
  });

  it('«Editar datos» del menú lleva a la pantalla de edición del docente', async () => {
    const wrapper = await montar('docente');
    await abrirMenuDeFila(wrapper);

    await elegir(wrapper, 'Editar datos');

    expect(irA).toHaveBeenCalledWith({
      name: 'admin-personal-administrativo-editar',
      params: { tipo: 'docente', id: 'doc-1' },
    });
    wrapper.unmount();
  });

  it('CA-77: «Inactivar docente» pide confirmación, inactiva al docente y vuelve a pedir la tabla', async () => {
    vi.spyOn(useConfirmacionStore(), 'pedir').mockResolvedValue(true);
    vi.mocked(usuariosService.actualizarDocente).mockResolvedValue({} as DocenteItem);
    const wrapper = await montar('docente');
    vi.mocked(usuariosService.listarDocentes).mockClear();
    await abrirMenuDeFila(wrapper);

    await elegir(wrapper, 'Inactivar docente');
    await flushPromises();

    expect(useConfirmacionStore().pedir).toHaveBeenCalledWith(
      expect.objectContaining({ titulo: expect.stringContaining('¿Inactivar a Carlos Mendoza') }),
    );
    expect(usuariosService.actualizarDocente).toHaveBeenCalledWith('doc-1', { activo: false });
    expect(usuariosService.listarDocentes).toHaveBeenCalledTimes(1);
    wrapper.unmount();
  });

  it('CA-77: un docente inactivo ofrece «Activar docente» y lo activa', async () => {
    vi.mocked(usuariosService.listarDocentes).mockResolvedValue([
      { ...DOCENTES[0]!, activo: false },
    ] as unknown as DocenteItem[]);
    vi.spyOn(useConfirmacionStore(), 'pedir').mockResolvedValue(true);
    vi.mocked(usuariosService.actualizarDocente).mockResolvedValue({} as DocenteItem);
    const wrapper = await montar('docente');
    await abrirMenuDeFila(wrapper);

    expect(opciones(wrapper)).toContain('Activar docente');
    expect(opciones(wrapper)).not.toContain('Inactivar docente');
    await elegir(wrapper, 'Activar docente');
    await flushPromises();

    expect(usuariosService.actualizarDocente).toHaveBeenCalledWith('doc-1', { activo: true });
    wrapper.unmount();
  });

  it('CA-77: el menú del apoderado no ofrece inactivar', async () => {
    const wrapper = await montar('apoderado');
    await abrirMenuDeFila(wrapper);

    expect(opciones(wrapper).join(' ')).not.toMatch(/Inactivar|Activar docente/);
    wrapper.unmount();
  });

  it('CA-61: el menú del apoderado ofrece Editar datos, Gestionar roles y Bloquear usuario', async () => {
    const wrapper = await montar('apoderado');

    await abrirMenuDeFila(wrapper);

    expect(opciones(wrapper)).toEqual(['Editar datos', 'Gestionar roles', 'Bloquear usuario']);
    expect(usuariosService.obtenerBloqueo).toHaveBeenCalledWith('per-3');
    await elegir(wrapper, 'Editar datos');
    expect(irA).toHaveBeenCalledWith({
      name: 'admin-personal-administrativo-editar',
      params: { tipo: 'apoderado', id: 'apo-1' },
    });
    wrapper.unmount();
  });

  it('CA-62: la fila de un estudiante trae «Ver Ficha» y su matrícula, sin menú', async () => {
    const wrapper = await montar('estudiante');

    const botones = wrapper.get('tbody tr').findAll('button');
    expect(botones.map((b) => b.text())).toEqual(['Ver Ficha', 'Iniciar matrícula']);
    expect(wrapper.find('button[aria-haspopup="menu"]').exists()).toBe(false);
    wrapper.unmount();
  });

  it('CA-63: una persona sin cuenta conserva los atajos pero no ofrece el bloqueo', async () => {
    vi.mocked(usuariosService.obtenerBloqueo).mockResolvedValue(
      vista({
        tieneCuenta: false,
        estadoCuenta: null,
        accion: null,
        permitido: false,
        motivo: 'SIN_CUENTA',
      }),
    );
    const wrapper = await montar('apoderado');

    await abrirMenuDeFila(wrapper);

    expect(opciones(wrapper)).toEqual(['Editar datos', 'Gestionar roles']);
    wrapper.unmount();
  });
});
