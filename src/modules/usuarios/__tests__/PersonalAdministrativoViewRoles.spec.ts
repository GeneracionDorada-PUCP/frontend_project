import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import ListaAdministrativos from '../components/ListaAdministrativos.vue';
import ModalDetallePersona from '../components/ModalDetallePersona.vue';
import ModalGestionarRoles from '../components/ModalGestionarRoles.vue';
import { usuariosService } from '../services/usuariosService';
import type {
  DocenteItem,
  EstudianteItem,
  OpcionRol,
  RolNombre,
  VistaRolesPersona,
} from '../types/usuarios';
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
    listarCursosPorAnio: vi.fn<() => Promise<unknown>>(),
    obtenerTutoriasDocente: vi.fn<() => Promise<unknown>>(),
    obtenerAsignacionesDocente: vi.fn<() => Promise<unknown>>(),
    obtenerRolesPersona: vi.fn<(personaId: string) => Promise<unknown>>(),
    fijarRolesPersona: vi.fn<(personaId: string, roles: string[]) => Promise<unknown>>(),
    listarAdministrativos: vi.fn<(filtro?: unknown) => Promise<unknown>>(),
  },
}));

const ORDEN: RolNombre[] = [
  'Director',
  'Administrador',
  'Docente',
  'Tutor',
  'Apoderado',
  'Estudiante',
];

function docente(indice: number, nombres: string, roles: string[]): DocenteItem {
  return {
    id: `doc-${indice}`,
    personaId: `per-${indice}`,
    codigoDocente: `DOC-00${indice}`,
    fechaIngreso: '2024-01-01',
    activo: true,
    persona: { id: `per-${indice}`, nombres, apellidoPaterno: 'Prueba', dni: `4000000${indice}` },
    roles,
  };
}

const estudianteMock = {
  id: 'est-1',
  personaId: 'per-9',
  codigoEstudiante: 'EST-0412',
  persona: { id: 'per-9', nombres: 'Camila', apellidoPaterno: 'Paredes', dni: '70000009' },
} as EstudianteItem;

/** Vista de roles tal como la devuelve el servidor para `per-1`. */
function vistaDe(roles: RolNombre[]): VistaRolesPersona {
  const opciones: OpcionRol[] = ORDEN.map((rol) => ({
    rol,
    marcado: roles.includes(rol),
    tienePerfil: false,
    editable: rol !== 'Tutor' && rol !== 'Estudiante',
    motivo: null,
    cantidad: null,
  }));
  return {
    personaId: 'per-1',
    nombre: 'Marta Prueba',
    tieneCuenta: true,
    correoAcceso: 'marta@colegio.edu.pe',
    estadoCuenta: 'ACTIVA',
    roles,
    opciones,
    directoresActivosOtros: 0,
    cursosAnteriores: [],
  };
}

const LISTA_ADMINISTRATIVOS = {
  items: [1, 2, 3].map((n) => ({
    personaId: `adm-${n}`,
    cuentaId: `cuenta-${n}`,
    nombres: `Admin${n}`,
    apellidoPaterno: 'Prueba',
    apellidoMaterno: null,
    dni: `5000000${n}`,
    correoAcceso: `admin${n}@colegio.edu.pe`,
    estadoCuenta: 'ACTIVA',
    roles: ['Administrador' as const],
    fechaNacimiento: '1985-05-12',
    genero: 'Femenino',
    telefono: null,
    direccion: null,
  })),
  resumen: { directores: 1, administradores: 3 },
};

function montar(): VueWrapper {
  return mount(PersonalAdministrativoView, {
    global: { stubs: { teleport: true, RouterLink: true } },
  });
}

function filasDocentes(wrapper: VueWrapper): ReturnType<VueWrapper['findAll']> {
  return wrapper.findAll('tbody tr');
}

function pastillasDeFila(wrapper: VueWrapper, fila: number): string[] {
  return filasDocentes(wrapper)
    [fila]!.findAll('.pastilla-rol')
    .map((p) => p.text());
}

function boton(wrapper: VueWrapper, texto: string): ReturnType<VueWrapper['find']> {
  return wrapper.findAll('button').find((b) => b.text().includes(texto))!;
}

describe('PersonalAdministrativoView: roles', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.resetAllMocks();
    vi.mocked(usuariosService.listarDocentes).mockResolvedValue([
      docente(1, 'Marta', ['Docente', 'Director']),
      docente(2, 'Jorge', ['Tutor', 'Docente']),
      docente(3, 'Ana', ['Docente']),
    ]);
    vi.mocked(usuariosService.listarEstudiantes).mockResolvedValue([estudianteMock]);
    vi.mocked(usuariosService.listarApoderados).mockResolvedValue([]);
    vi.mocked(usuariosService.listarAniosEscolares).mockResolvedValue([]);
    vi.mocked(usuariosService.listarCursosPorAnio).mockResolvedValue([]);
    vi.mocked(usuariosService.obtenerTutoriasDocente).mockResolvedValue([]);
    vi.mocked(usuariosService.obtenerAsignacionesDocente).mockResolvedValue([]);
    vi.mocked(usuariosService.obtenerRolesPersona).mockResolvedValue(vistaDe(['Docente']));
    vi.mocked(usuariosService.listarAdministrativos).mockResolvedValue(LISTA_ADMINISTRATIVOS);
  });

  it('CA-16: la tabla Docentes muestra bajo el nombre los roles adicionales y nada para quien solo es Docente', async () => {
    const wrapper = montar();
    await flushPromises();

    expect(pastillasDeFila(wrapper, 0)).toEqual(['Director']);
    expect(pastillasDeFila(wrapper, 1)).toEqual(['Tutor']);
    expect(filasDocentes(wrapper)[2]!.find('.pastillas-rol').exists()).toBe(false);
  });

  it('CA-16: la ficha pide gestionar roles y la vista abre la ventana con esa persona, sin cerrar la ficha', async () => {
    const wrapper = montar();
    await flushPromises();
    await boton(wrapper, 'Ver Ficha').trigger('click');
    await flushPromises();

    await boton(wrapper, 'Gestionar roles').trigger('click');
    await flushPromises();

    const ventana = wrapper.getComponent(ModalGestionarRoles);
    expect(ventana.props('abierto')).toBe(true);
    expect(ventana.props('personaId')).toBe('per-1');
    expect(wrapper.getComponent(ModalDetallePersona).props('abierto')).toBe(true);
  });

  it('CA-16: al guardar los roles recarga la lista de docentes y la ficha abierta', async () => {
    let rolesGuardados: RolNombre[] = ['Docente'];
    vi.mocked(usuariosService.obtenerRolesPersona).mockImplementation(async () =>
      vistaDe(rolesGuardados),
    );
    vi.mocked(usuariosService.fijarRolesPersona).mockImplementation(async (_id, roles) => {
      rolesGuardados = roles as RolNombre[];
      vi.mocked(usuariosService.listarDocentes).mockResolvedValue([
        docente(1, 'Marta', roles),
        docente(2, 'Jorge', ['Tutor', 'Docente']),
        docente(3, 'Ana', ['Docente']),
      ]);
      return { roles, advertencias: [], perfilesActivados: [], perfilesDadosDeBaja: [] };
    });
    const wrapper = montar();
    await flushPromises();
    expect(pastillasDeFila(wrapper, 0)).toEqual(['Director']);
    await boton(wrapper, 'Ver Ficha').trigger('click');
    await flushPromises();
    await boton(wrapper, 'Gestionar roles').trigger('click');
    await flushPromises();

    await wrapper.get('[data-rol="Administrador"] input[type="checkbox"]').setValue(true);
    await boton(wrapper, 'Guardar cambios').trigger('click');
    await flushPromises();

    expect(usuariosService.fijarRolesPersona).toHaveBeenCalledWith(
      'per-1',
      ['Administrador', 'Docente'],
      undefined,
    );
    expect(usuariosService.listarDocentes).toHaveBeenCalledTimes(2);
    expect(pastillasDeFila(wrapper, 0)).toEqual(['Administrador']);
    const bloque = wrapper.getComponent(ModalDetallePersona).get('[data-testid="bloque-roles"]');
    expect(bloque.findAll('.pastilla-rol').map((p) => p.text())).toEqual([
      'Administrador',
      'Docente',
    ]);
    expect(wrapper.getComponent(ModalGestionarRoles).props('abierto')).toBe(false);
  });

  it('CA-16: en la ficha de un estudiante no hay botón de gestionar roles', async () => {
    vi.mocked(usuariosService.obtenerRolesPersona).mockResolvedValue({
      ...vistaDe(['Estudiante']),
      personaId: 'per-9',
    });
    const wrapper = montar();
    await flushPromises();
    await wrapper.findAll('[role="tab"]')[1]!.trigger('click');
    await boton(wrapper, 'Ver Ficha').trigger('click');
    await flushPromises();

    const bloque = wrapper.getComponent(ModalDetallePersona).get('[data-testid="bloque-roles"]');
    expect(bloque.text()).toContain('El rol de Estudiante es exclusivo');
    expect(wrapper.findAll('button').some((b) => b.text().includes('Gestionar roles'))).toBe(false);
  });
  it('CA-16: la cuarta pestaña «Administrativos» muestra como contador el total de filas', async () => {
    const wrapper = montar();
    await flushPromises();

    const pestanas = wrapper.findAll('[role="tab"]');
    expect(pestanas).toHaveLength(4);
    expect(pestanas[3]!.text()).toContain('Administrativos');
    expect(pestanas[3]!.find('.tab-badge').text()).toBe('3');
  });

  it('CA-16: al abrir la pestaña se ve la lista de administrativos y desaparecen los filtros de las otras pestañas', async () => {
    const wrapper = montar();
    await flushPromises();
    expect(wrapper.findComponent(ListaAdministrativos).exists()).toBe(false);
    expect(wrapper.find('.filtros-panel').exists()).toBe(true);

    await wrapper.findAll('[role="tab"]')[3]!.trigger('click');

    expect(wrapper.findComponent(ListaAdministrativos).exists()).toBe(true);
    expect(wrapper.find('.filtros-panel').exists()).toBe(false);
    expect(wrapper.find('.registros-panel').exists()).toBe(false);
  });

  it('CA-16: al guardar roles desde otra pestaña también se actualiza la lista de administrativos', async () => {
    vi.mocked(usuariosService.fijarRolesPersona).mockResolvedValue({
      roles: ['Docente', 'Administrador'],
      advertencias: [],
      perfilesActivados: [],
      perfilesDadosDeBaja: [],
    });
    const wrapper = montar();
    await flushPromises();
    await boton(wrapper, 'Ver Ficha').trigger('click');
    await flushPromises();
    await boton(wrapper, 'Gestionar roles').trigger('click');
    await flushPromises();
    expect(usuariosService.listarAdministrativos).toHaveBeenCalledTimes(1);

    await wrapper.get('[data-rol="Administrador"] input[type="checkbox"]').setValue(true);
    await boton(wrapper, 'Guardar cambios').trigger('click');
    await flushPromises();

    expect(usuariosService.listarAdministrativos).toHaveBeenCalledTimes(2);
  });

  it('CA-19: si al guardar roles la persona sale de la lista de su pestaña, se cierra su ficha', async () => {
    const wrapper = montar();
    await flushPromises();
    await boton(wrapper, 'Ver Ficha').trigger('click');
    await flushPromises();
    expect(wrapper.getComponent(ModalDetallePersona).props('abierto')).toBe(true);

    vi.mocked(usuariosService.listarDocentes).mockResolvedValue([
      docente(2, 'Jorge', ['Tutor', 'Docente']),
      docente(3, 'Ana', ['Docente']),
    ]);
    wrapper.getComponent(ModalGestionarRoles).vm.$emit('guardado', []);
    await flushPromises();

    expect(wrapper.getComponent(ModalDetallePersona).props('abierto')).toBe(false);
  });

  it('CA-19: si al guardar roles la persona sigue en la lista, su ficha sigue abierta', async () => {
    const wrapper = montar();
    await flushPromises();
    await boton(wrapper, 'Ver Ficha').trigger('click');
    await flushPromises();

    wrapper.getComponent(ModalGestionarRoles).vm.$emit('guardado', []);
    await flushPromises();

    expect(wrapper.getComponent(ModalDetallePersona).props('abierto')).toBe(true);
  });
});
