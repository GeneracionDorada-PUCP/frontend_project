import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import BaseSelect from '@/shared/components/forms/BaseSelect.vue';
import { useConfirmacionStore } from '@/shared/stores/useConfirmacionStore';

import { usuariosService } from '../services/usuariosService';
import type { ApoderadoItem, DocenteItem, EstudianteItem } from '../types/usuarios';
import PersonalAdministrativoView from '../views/PersonalAdministrativoView.vue';

const consulta = vi.hoisted(() => ({ pestana: undefined as string | undefined }));
vi.mock('vue-router', async (importarOriginal) => ({
  ...(await importarOriginal<typeof import('vue-router')>()),
  useRouter: () => ({ push: vi.fn<(destino: unknown) => Promise<void>>() }),
  useRoute: () => ({ query: { pestana: consulta.pestana } }),
}));

vi.mock('../services/usuariosService', () => ({
  usuariosService: {
    listarDocentes: vi.fn<(filtro?: unknown) => Promise<unknown>>(),
    listarEstudiantes: vi.fn<() => Promise<unknown>>(),
    listarApoderados: vi.fn<() => Promise<unknown>>(),
    listarCursos: vi.fn<() => Promise<unknown>>(),
    listarAniosEscolares: vi.fn<() => Promise<unknown>>(),
    listarAdministrativos: vi.fn<() => Promise<unknown>>(),
    obtenerBloqueo: vi.fn<(personaId: string) => Promise<unknown>>(),
    bloquearUsuario: vi.fn<(personaId: string) => Promise<unknown>>(),
  },
}));

function docente(
  n: number,
  activo: boolean,
  estadoCuenta: string | null | undefined,
): Record<string, unknown> {
  return {
    id: `doc-${n}`,
    personaId: `per-${n}`,
    codigoDocente: `DOC-00${n}`,
    fechaIngreso: '2024-01-01',
    activo,
    ...(estadoCuenta === undefined ? {} : { estadoCuenta }),
    persona: {
      id: `per-${n}`,
      nombres: `Docente${n}`,
      apellidoPaterno: 'Prueba',
      dni: `4000000${n}`,
    },
    componentesCurriculares: [],
    docente_componente: [],
  };
}

function apoderado(n: number, estadoCuenta: string | null | undefined): Record<string, unknown> {
  return {
    id: `apo-${n}`,
    personaId: `per-${n + 7}`,
    ...(estadoCuenta === undefined ? {} : { estadoCuenta }),
    persona: {
      id: `per-${n + 7}`,
      nombres: `Apoderado${n}`,
      apellidoPaterno: 'Prueba',
      dni: `5000000${n}`,
    },
    estudiante_apoderado: [],
  };
}

const APODERADOS = [
  apoderado(1, 'ACTIVA'),
  apoderado(2, 'PENDIENTE'),
  apoderado(3, 'BLOQUEADA'),
  apoderado(4, null),
];

const DOCENTES = [
  docente(1, true, 'ACTIVA'),
  docente(2, false, 'ACTIVA'),
  docente(3, true, 'PENDIENTE'),
  docente(4, true, 'BLOQUEADA'),
];

async function montar(
  tab: 'docente' | 'estudiante' | 'apoderado' = 'docente',
): Promise<VueWrapper> {
  consulta.pestana = tab;
  const wrapper = mount(PersonalAdministrativoView, {
    global: { stubs: { teleport: true, BaseModal: true, ModalGestionarRoles: true } },
    attachTo: document.body,
  });
  await vi.dynamicImportSettled();
  await flushPromises();
  return wrapper;
}

function selectorEstado(wrapper: VueWrapper) {
  return wrapper.findAllComponents(BaseSelect).find((s) => s.props('etiqueta') === 'Estado');
}

function filas(wrapper: VueWrapper): string[] {
  return wrapper.findAll('tbody tr').map((fila) => fila.text());
}

/** El parámetro `activo` viaja al servidor al actualizar la lista, no al elegir el estado. */
async function actualizarLista(wrapper: VueWrapper): Promise<void> {
  await wrapper
    .findAll('button')
    .find((b) => b.text().includes('Actualizar'))!
    .trigger('click');
  await flushPromises();
}

async function elegirEstado(wrapper: VueWrapper, valor: string): Promise<void> {
  selectorEstado(wrapper)!.vm.$emit('update:modelValue', valor);
  await flushPromises();
}

describe('PersonalAdministrativoView: estado del docente (cuenta incluida)', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    document.body.innerHTML = '';
    vi.clearAllMocks();
    vi.mocked(usuariosService.listarDocentes).mockResolvedValue(
      DOCENTES as unknown as DocenteItem[],
    );
    vi.mocked(usuariosService.listarEstudiantes).mockResolvedValue([
      {
        id: 'est-1',
        personaId: 'per-9',
        codigoEstudiante: 'EST-1',
        persona: { id: 'per-9', nombres: 'Lucía', apellidoPaterno: 'Ramos', dni: '77889900' },
        estudiante_apoderado: [],
      },
    ] as unknown as EstudianteItem[]);
    vi.mocked(usuariosService.listarApoderados).mockResolvedValue([
      {
        id: 'apo-1',
        personaId: 'per-8',
        persona: { id: 'per-8', nombres: 'Roberto', apellidoPaterno: 'Ramos', dni: '11223344' },
        estudiante_apoderado: [],
      },
    ] as unknown as ApoderadoItem[]);
    vi.mocked(usuariosService.listarCursos).mockResolvedValue([]);
    vi.mocked(usuariosService.listarAniosEscolares).mockResolvedValue([]);
    vi.mocked(usuariosService.listarAdministrativos).mockResolvedValue({
      items: [],
      resumen: { directores: 0, administradores: 0 },
    });
    vi.mocked(usuariosService.obtenerBloqueo).mockResolvedValue({
      tieneCuenta: true,
      estadoCuenta: 'ACTIVA',
      accion: 'BLOQUEAR',
      permitido: true,
      motivo: null,
      avisaSinDirector: false,
    });
  });

  it('CA-68: la columna Estado muestra Activo, Inactivo, Pendiente y Bloqueado según perfil y cuenta', async () => {
    const wrapper = await montar();

    const [uno, dos, tres, cuatro] = filas(wrapper);
    expect(uno).toContain('Activo');
    expect(dos).toContain('Inactivo');
    expect(tres).toContain('Pendiente');
    expect(cuatro).toContain('Bloqueado');
    wrapper.unmount();
  });

  it('un docente sin el dato de la cuenta se muestra con el estado de su perfil', async () => {
    vi.mocked(usuariosService.listarDocentes).mockResolvedValue([
      docente(5, true, undefined),
      docente(6, false, undefined),
    ] as unknown as DocenteItem[]);
    const wrapper = await montar();

    const [activo, inactivo] = filas(wrapper);
    expect(activo).toContain('Activo');
    expect(inactivo).toContain('Inactivo');
    wrapper.unmount();
  });

  it('CA-68: el selector de la pestaña Docentes ofrece todos los estados', async () => {
    const wrapper = await montar();

    const opciones = selectorEstado(wrapper)!.props('opciones') as { etiqueta: string }[];
    expect(opciones.map((o) => o.etiqueta)).toEqual([
      'Todos',
      'Activos',
      'Pendientes',
      'Bloqueados',
      'Inactivos',
    ]);
    wrapper.unmount();
  });

  it('CA-68: «Bloqueados» deja solo a los docentes con la cuenta bloqueada, sin pedir `activo` al servidor', async () => {
    const wrapper = await montar();

    await elegirEstado(wrapper, 'bloqueados');
    vi.mocked(usuariosService.listarDocentes).mockClear();
    await actualizarLista(wrapper);

    const lista = filas(wrapper);
    expect(lista).toHaveLength(1);
    expect(lista[0]).toContain('Docente4');
    const [filtro] = vi.mocked(usuariosService.listarDocentes).mock.lastCall ?? [];
    expect(filtro).not.toHaveProperty('activo');
    wrapper.unmount();
  });

  it('CA-68: «Pendientes» deja solo a los docentes con la cuenta pendiente', async () => {
    const wrapper = await montar();

    await elegirEstado(wrapper, 'pendientes');

    const lista = filas(wrapper);
    expect(lista).toHaveLength(1);
    expect(lista[0]).toContain('Docente3');
    wrapper.unmount();
  });

  it('«Activos» e «Inactivos» piden `activo` al actualizar y no mezclan cuentas pendientes ni bloqueadas', async () => {
    const wrapper = await montar();

    await elegirEstado(wrapper, 'activos');
    expect(filas(wrapper)).toHaveLength(1);
    expect(filas(wrapper)[0]).toContain('Docente1');
    vi.mocked(usuariosService.listarDocentes).mockClear();
    await actualizarLista(wrapper);
    expect(vi.mocked(usuariosService.listarDocentes).mock.lastCall?.[0]).toMatchObject({
      activo: true,
    });

    await elegirEstado(wrapper, 'inactivos');
    expect(filas(wrapper)).toHaveLength(1);
    expect(filas(wrapper)[0]).toContain('Docente2');
    await actualizarLista(wrapper);
    expect(vi.mocked(usuariosService.listarDocentes).mock.lastCall?.[0]).toMatchObject({
      activo: false,
    });
    wrapper.unmount();
  });

  it('CA-68: la pestaña Estudiantes no tiene selector de estado ni lista filtrada por él', async () => {
    const wrapper = await montar('estudiante');

    expect(selectorEstado(wrapper)).toBeUndefined();
    expect(wrapper.findAll('tbody tr')).toHaveLength(1);
    wrapper.unmount();
  });

  it('CA-68: la tabla de Estudiantes tiene la columna Estado: Activo, o Inactivo si fue dado de baja', async () => {
    vi.mocked(usuariosService.listarEstudiantes).mockResolvedValue([
      {
        id: 'est-1',
        personaId: 'per-9',
        codigoEstudiante: 'EST-1',
        activo: true,
        persona: { id: 'per-9', nombres: 'Lucía', apellidoPaterno: 'Ramos', dni: '77889900' },
        estudiante_apoderado: [],
      },
      {
        id: 'est-2',
        personaId: 'per-10',
        codigoEstudiante: 'EST-2',
        activo: false,
        persona: { id: 'per-10', nombres: 'Mario', apellidoPaterno: 'Paz', dni: '77889901' },
        estudiante_apoderado: [],
      },
    ] as unknown as EstudianteItem[]);
    const wrapper = await montar('estudiante');

    expect(wrapper.findAll('thead th').map((th) => th.text())).toContain('Estado');
    const [uno, dos] = filas(wrapper);
    expect(uno).toContain('Activo');
    expect(dos).toContain('Inactivo');
    wrapper.unmount();
  });

  it('un estudiante sin el dato de baja se muestra Activo', async () => {
    const wrapper = await montar('estudiante');

    expect(filas(wrapper)[0]).toContain('Activo');
    wrapper.unmount();
  });

  it('CA-68: la tabla de Apoderados tiene la columna Estado con el estado de cada cuenta', async () => {
    vi.mocked(usuariosService.listarApoderados).mockResolvedValue(
      APODERADOS as unknown as ApoderadoItem[],
    );
    const wrapper = await montar('apoderado');

    expect(wrapper.findAll('thead th').map((th) => th.text())).toContain('Estado');
    const [activo, pendiente, bloqueado, sinCuenta] = filas(wrapper);
    expect(activo).toContain('Activo');
    expect(pendiente).toContain('Pendiente');
    expect(bloqueado).toContain('Bloqueado');
    // Sin cuenta no es un estado: la celda queda vacía, sin pastilla.
    expect(sinCuenta).not.toMatch(/Activo|Pendiente|Bloqueado|Inactivo|Sin cuenta/);
    wrapper.unmount();
  });

  it('CA-68: el selector de Apoderados ofrece los estados de la cuenta y filtra la lista', async () => {
    vi.mocked(usuariosService.listarApoderados).mockResolvedValue(
      APODERADOS as unknown as ApoderadoItem[],
    );
    const wrapper = await montar('apoderado');

    const opciones = selectorEstado(wrapper)!.props('opciones') as { etiqueta: string }[];
    expect(opciones.map((o) => o.etiqueta)).toEqual([
      'Todos',
      'Activos',
      'Pendientes',
      'Bloqueados',
    ]);

    await elegirEstado(wrapper, 'bloqueados');
    expect(filas(wrapper)).toHaveLength(1);
    expect(filas(wrapper)[0]).toContain('Apoderado3');
    wrapper.unmount();
  });

  it('el contacto del apoderado pone el teléfono y el correo cada uno en su fila, con su emoji de siempre', async () => {
    vi.mocked(usuariosService.listarApoderados).mockResolvedValue([
      {
        ...apoderado(1, 'ACTIVA'),
        persona: {
          id: 'per-8',
          nombres: 'Apoderado1',
          apellidoPaterno: 'Prueba',
          dni: '50000001',
          telefono: '919808361',
          correo: 'alimana@gmail.com',
        },
      },
    ] as unknown as ApoderadoItem[]);
    const wrapper = await montar('apoderado');

    const telefono = wrapper.get('.contacto-tel');
    const correo = wrapper.get('.contacto-mail');
    expect(telefono.text()).toBe('📞 919808361');
    expect(correo.text()).toBe('✉️ alimana@gmail.com');
    expect(wrapper.find('.contacto-col svg').exists()).toBe(false);
    wrapper.unmount();
  });

  it('el filtro de estado de Docentes no afecta a la lista de Apoderados', async () => {
    vi.mocked(usuariosService.listarApoderados).mockResolvedValue(
      APODERADOS as unknown as ApoderadoItem[],
    );
    const wrapper = await montar('docente');
    await elegirEstado(wrapper, 'bloqueados');

    await wrapper.findAll('.tab-btn')[2]!.trigger('click');
    await flushPromises();

    expect(filas(wrapper)).toHaveLength(4);
    wrapper.unmount();
  });

  it('CA-69: tras bloquear desde el menú de un apoderado, la tabla se vuelve a pedir', async () => {
    vi.spyOn(useConfirmacionStore(), 'pedir').mockResolvedValue(true);
    vi.mocked(usuariosService.bloquearUsuario).mockResolvedValue({
      estadoCuenta: 'BLOQUEADA',
      advertencias: [],
    });
    vi.mocked(usuariosService.listarApoderados).mockResolvedValue(
      APODERADOS as unknown as ApoderadoItem[],
    );
    const wrapper = await montar('apoderado');
    vi.mocked(usuariosService.listarApoderados).mockClear();

    await wrapper.get('tbody tr button[aria-haspopup="menu"]').trigger('click');
    await flushPromises();
    await wrapper
      .findAll('[role="menuitem"]')
      .find((o) => o.text().includes('Bloquear'))!
      .trigger('click');
    await flushPromises();

    expect(usuariosService.bloquearUsuario).toHaveBeenCalledWith('per-8');
    expect(usuariosService.listarApoderados).toHaveBeenCalledTimes(1);
    wrapper.unmount();
  });

  it('CA-69: tras bloquear desde el menú de la fila, la tabla se vuelve a pedir', async () => {
    vi.spyOn(useConfirmacionStore(), 'pedir').mockResolvedValue(true);
    vi.mocked(usuariosService.bloquearUsuario).mockResolvedValue({
      estadoCuenta: 'BLOQUEADA',
      advertencias: [],
    });
    const wrapper = await montar();
    vi.mocked(usuariosService.listarDocentes).mockClear();

    await wrapper.get('tbody tr button[aria-haspopup="menu"]').trigger('click');
    await flushPromises();
    const bloquear = wrapper
      .findAll('[role="menuitem"]')
      .find((o) => o.text().includes('Bloquear'))!;
    await bloquear.trigger('click');
    await flushPromises();

    expect(usuariosService.bloquearUsuario).toHaveBeenCalledWith('per-1');
    expect(usuariosService.listarDocentes).toHaveBeenCalledTimes(1);
    wrapper.unmount();
  });
});
