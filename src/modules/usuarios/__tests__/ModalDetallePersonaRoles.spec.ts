import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useConfirmacionStore } from '@/shared/stores/useConfirmacionStore';

import ModalDetallePersona from '../components/ModalDetallePersona.vue';
import { usuariosService } from '../services/usuariosService';
import type {
  ApoderadoItem,
  DocenteItem,
  EstudianteItem,
  OpcionRol,
  RolNombre,
  TipoPersona,
  VistaRolesPersona,
} from '../types/usuarios';

vi.mock('../services/usuariosService', () => ({
  usuariosService: {
    obtenerRolesPersona: vi.fn<(personaId: string) => Promise<unknown>>(),
    obtenerBloqueo: vi.fn<(personaId: string) => Promise<unknown>>(),
    bloquearUsuario: vi.fn<(personaId: string) => Promise<unknown>>(),
    listarAniosEscolares: vi.fn<() => Promise<unknown>>(),
    obtenerTutoriasDocente: vi.fn<() => Promise<unknown>>(),
    obtenerAsignacionesDocente: vi.fn<() => Promise<unknown>>(),
    listarCursosPorAnio: vi.fn<() => Promise<unknown>>(),
  },
}));

const PERSONA = 'per-1';
const NOTA_ESTUDIANTE =
  'El rol de Estudiante es exclusivo: no se puede combinar con otros ni cambiar desde aquí.';

const datosPersona = {
  id: PERSONA,
  nombres: 'Marta',
  apellidoPaterno: 'Quispe',
  dni: '41256789',
};

const docente = {
  id: 'doc-1',
  codigoDocente: 'DOC-001',
  fechaIngreso: '2024-01-01',
  activo: true,
  persona: datosPersona,
} as DocenteItem;
const estudiante = {
  id: 'est-1',
  codigoEstudiante: 'EST-0412',
  persona: datosPersona,
} as EstudianteItem;
const apoderado = { id: 'apo-1', persona: datosPersona } as ApoderadoItem;

function vistaDePrueba(sobrescribir: Partial<VistaRolesPersona> = {}): VistaRolesPersona {
  const roles: RolNombre[] = ['Docente', 'Director'];
  const opciones: OpcionRol[] = roles.map((rol) => ({
    rol,
    marcado: true,
    tienePerfil: false,
    editable: true,
    motivo: null,
    cantidad: null,
  }));
  return {
    personaId: PERSONA,
    nombre: 'Marta Quispe Salas',
    tieneCuenta: true,
    correoAcceso: 'mquispe@colegio.edu.pe',
    estadoCuenta: 'ACTIVA',
    roles,
    opciones,
    directoresActivosOtros: 0,
    cursosAnteriores: [],
    ...sobrescribir,
  };
}

async function abrirFicha(
  tipo: TipoPersona,
  persona: DocenteItem | EstudianteItem | ApoderadoItem,
  vista: VistaRolesPersona = vistaDePrueba(),
): Promise<VueWrapper> {
  vi.mocked(usuariosService.obtenerRolesPersona).mockResolvedValue(vista);
  const wrapper = mount(ModalDetallePersona, {
    props: { abierto: true, tipo, persona },
    global: { stubs: { teleport: true } },
  });
  await flushPromises();
  return wrapper;
}

function bloqueRoles(wrapper: VueWrapper): ReturnType<VueWrapper['get']> {
  return wrapper.get('[data-testid="bloque-roles"]');
}

function botonGestionar(wrapper: VueWrapper): ReturnType<VueWrapper['find']> | undefined {
  return wrapper.findAll('button').find((b) => b.text().includes('Gestionar roles'));
}

describe('ModalDetallePersona: bloque «Roles y acceso»', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.mocked(usuariosService.obtenerRolesPersona).mockReset();
    vi.mocked(usuariosService.obtenerBloqueo).mockReset().mockResolvedValue({
      tieneCuenta: true,
      estadoCuenta: 'ACTIVA',
      accion: 'BLOQUEAR',
      permitido: true,
      motivo: null,
      avisaSinDirector: false,
    });
    vi.mocked(usuariosService.bloquearUsuario).mockReset();
    vi.mocked(usuariosService.listarAniosEscolares).mockResolvedValue([]);
    vi.mocked(usuariosService.obtenerTutoriasDocente).mockResolvedValue([]);
    vi.mocked(usuariosService.obtenerAsignacionesDocente).mockResolvedValue([]);
    vi.mocked(usuariosService.listarCursosPorAnio).mockResolvedValue([]);
  });

  it('CA-16: carga los roles de la persona de la ficha y muestra pastillas, correo y cuenta', async () => {
    const wrapper = await abrirFicha('docente', docente);

    expect(usuariosService.obtenerRolesPersona).toHaveBeenCalledWith(PERSONA);
    const bloque = bloqueRoles(wrapper);
    expect(bloque.text()).toContain('Roles y acceso');
    expect(bloque.findAll('.pastilla-rol').map((p) => p.text())).toEqual(['Director', 'Docente']);
    expect(bloque.text()).toContain('mquispe@colegio.edu.pe');
    expect(bloque.text()).toContain('Activa');
    expect(botonGestionar(wrapper)).toBeDefined();
  });

  it('CA-64: el pie de la ficha de un docente trae «Bloquear usuario» a la izquierda de «Editar» y «Cerrar»', async () => {
    const wrapper = await abrirFicha('docente', docente);

    expect(usuariosService.obtenerBloqueo).toHaveBeenCalledWith(PERSONA);
    expect(
      wrapper
        .get('footer')
        .findAll('button')
        .map((b) => b.text()),
    ).toEqual(['Bloquear usuario', 'Editar', 'Cerrar']);
  });

  it('CA-62: la ficha de un estudiante no ofrece bloquear ni consulta el bloqueo', async () => {
    const wrapper = await abrirFicha(
      'estudiante',
      estudiante,
      vistaDePrueba({ tieneCuenta: false }),
    );

    expect(
      wrapper
        .get('footer')
        .findAll('button')
        .map((b) => b.text()),
    ).toEqual(['Editar', 'Cerrar']);
    expect(usuariosService.obtenerBloqueo).not.toHaveBeenCalled();
  });

  it('CA-68: una cuenta bloqueada se muestra en rojo en «Roles y acceso»', async () => {
    const wrapper = await abrirFicha(
      'docente',
      docente,
      vistaDePrueba({ estadoCuenta: 'BLOQUEADA' }),
    );

    const estado = wrapper.get('[data-testid="estado-cuenta"]');
    expect(estado.text()).toBe('Bloqueada');
    expect(estado.classes()).toContain('dato-item__valor--bloqueada');
  });

  it('CA-69: tras bloquear desde la ficha se vuelve a pedir el estado de la cuenta', async () => {
    vi.spyOn(useConfirmacionStore(), 'pedir').mockResolvedValue(true);
    vi.mocked(usuariosService.bloquearUsuario).mockResolvedValue({
      estadoCuenta: 'BLOQUEADA',
      advertencias: [],
    });
    const wrapper = await abrirFicha('docente', docente);
    expect(usuariosService.obtenerRolesPersona).toHaveBeenCalledTimes(1);

    await wrapper
      .findAll('button')
      .find((b) => b.text().includes('Bloquear usuario'))!
      .trigger('click');
    await flushPromises();

    expect(usuariosService.bloquearUsuario).toHaveBeenCalledWith(PERSONA);
    expect(usuariosService.obtenerRolesPersona).toHaveBeenCalledTimes(2);
  });

  it('CA-69: tras bloquear desde la ficha avisa con bloqueoCambiado para que la tabla se actualice', async () => {
    vi.spyOn(useConfirmacionStore(), 'pedir').mockResolvedValue(true);
    vi.mocked(usuariosService.bloquearUsuario).mockResolvedValue({
      estadoCuenta: 'BLOQUEADA',
      advertencias: [],
    });
    const wrapper = await abrirFicha('docente', docente);

    await wrapper
      .findAll('button')
      .find((b) => b.text().includes('Bloquear usuario'))!
      .trigger('click');
    await flushPromises();

    expect(wrapper.emitted('bloqueoCambiado')).toHaveLength(1);
  });

  it('CA-16: mientras carga muestra el indicador de carga', async () => {
    vi.mocked(usuariosService.obtenerRolesPersona).mockReturnValue(new Promise(() => undefined));
    const wrapper = mount(ModalDetallePersona, {
      props: { abierto: true, tipo: 'docente', persona: docente },
      global: { stubs: { teleport: true } },
    });
    await flushPromises();

    expect(bloqueRoles(wrapper).find('[role="status"]').exists()).toBe(true);
    expect(bloqueRoles(wrapper).find('.pastilla-rol').exists()).toBe(false);
  });

  it('CA-16: los cursos asignados en secciones muestran grado y sección para poder distinguirlos', async () => {
    vi.mocked(usuariosService.obtenerAsignacionesDocente).mockResolvedValue([
      {
        asignacionId: 'as-1',
        componenteCurricular: { id: 'c1', nombre: 'Química' },
        grado: { nombre: '4to de Secundaria' },
        seccion: { id: 's1', nombre: 'A' },
        anioEscolar: { id: 'a1', anio: 2026 },
      },
      {
        asignacionId: 'as-2',
        componenteCurricular: { id: 'c1', nombre: 'Química' },
        grado: { nombre: '5to de Secundaria' },
        seccion: { id: 's2', nombre: 'A' },
        anioEscolar: { id: 'a1', anio: 2026 },
      },
    ] as never);

    vi.mocked(usuariosService.obtenerRolesPersona).mockResolvedValue(vistaDePrueba());
    // Las asignaciones se piden al abrir la ficha, no si ya nace abierta
    const wrapper = mount(ModalDetallePersona, {
      props: { abierto: false, tipo: 'docente', persona: docente },
      global: { stubs: { teleport: true } },
    });
    await wrapper.setProps({ abierto: true });
    await flushPromises();

    const lugares = wrapper.findAll('.item-asignacion__seccion').map((e) => e.text());
    expect(lugares).toEqual([
      '4to de Secundaria - Sección A (2026)',
      '5to de Secundaria - Sección A (2026)',
    ]);
  });

  it('CA-16: «Gestionar roles» emite gestionarRoles con el id de la persona', async () => {
    const wrapper = await abrirFicha('docente', docente);

    await botonGestionar(wrapper)!.trigger('click');

    expect(wrapper.emitted('gestionarRoles')).toEqual([[PERSONA]]);
  });

  it.each([
    ['ACTIVA', 'Activa'],
    ['PENDIENTE', 'Pendiente'],
    ['BLOQUEADA', 'Bloqueada'],
    ['INACTIVA', 'Inactiva'],
  ])('CA-16: la cuenta %s se muestra como «%s»', async (estado, etiqueta) => {
    const wrapper = await abrirFicha('docente', docente, vistaDePrueba({ estadoCuenta: estado }));

    expect(bloqueRoles(wrapper).text()).toContain(`Cuenta${etiqueta}`);
  });

  it('CA-16: una persona sin cuenta muestra «Sin cuenta de acceso»', async () => {
    const wrapper = await abrirFicha(
      'apoderado',
      apoderado,
      vistaDePrueba({
        tieneCuenta: false,
        correoAcceso: null,
        estadoCuenta: null,
        roles: [],
      }),
    );

    expect(bloqueRoles(wrapper).text()).toContain('Sin cuenta de acceso');
    expect(bloqueRoles(wrapper).find('.pastilla-rol').exists()).toBe(false);
  });

  it('CA-16: en la ficha de un estudiante no hay botón y se explica por qué', async () => {
    const wrapper = await abrirFicha(
      'estudiante',
      estudiante,
      vistaDePrueba({ roles: ['Estudiante'], correoAcceso: 'camila@colegio.edu.pe' }),
    );

    expect(botonGestionar(wrapper)).toBeUndefined();
    expect(bloqueRoles(wrapper).text()).toContain(NOTA_ESTUDIANTE);
    expect(
      bloqueRoles(wrapper)
        .findAll('.pastilla-rol')
        .map((p) => p.text()),
    ).toEqual(['Estudiante']);
  });

  it('CA-16: las fichas de docente y apoderado no muestran la nota de Estudiante', async () => {
    const wrapper = await abrirFicha(
      'apoderado',
      apoderado,
      vistaDePrueba({ roles: ['Apoderado'] }),
    );

    expect(bloqueRoles(wrapper).text()).not.toContain(NOTA_ESTUDIANTE);
  });

  it('CA-16: no muestra los roles de una vista que pertenece a otra persona', async () => {
    const wrapper = await abrirFicha(
      'docente',
      docente,
      vistaDePrueba({ personaId: 'otra-persona', correoAcceso: 'otra@colegio.edu.pe' }),
    );

    expect(bloqueRoles(wrapper).text()).not.toContain('otra@colegio.edu.pe');
    expect(bloqueRoles(wrapper).find('.pastilla-rol').exists()).toBe(false);
  });

  it('CA-16: al abrir la ficha de otra persona vuelve a cargar los roles', async () => {
    const wrapper = await abrirFicha('docente', docente);

    vi.mocked(usuariosService.obtenerRolesPersona).mockResolvedValue(
      vistaDePrueba({ personaId: 'per-2', roles: ['Apoderado'], correoAcceso: 'luis@correo.com' }),
    );
    await wrapper.setProps({
      persona: { ...apoderado, persona: { ...datosPersona, id: 'per-2' } },
      tipo: 'apoderado',
    });
    await flushPromises();

    expect(usuariosService.obtenerRolesPersona).toHaveBeenLastCalledWith('per-2');
    expect(bloqueRoles(wrapper).text()).toContain('luis@correo.com');
  });
});
