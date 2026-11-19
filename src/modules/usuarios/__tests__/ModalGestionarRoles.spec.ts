import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { AxiosError, type AxiosResponse, type InternalAxiosRequestConfig } from 'axios';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import BaseLoader from '@/shared/components/feedback/BaseLoader.vue';
import BaseModal from '@/shared/components/overlays/BaseModal.vue';
import { useNotificacionesStore } from '@/shared/stores/useNotificacionesStore';

import ModalGestionarRoles from '../components/ModalGestionarRoles.vue';
import { usuariosService } from '../services/usuariosService';
import { useRolesStore } from '../stores/rolesStore';
import type {
  ComponenteCurricularItem,
  MotivoRol,
  OpcionRol,
  RolNombre,
  VistaRolesPersona,
} from '../types/usuarios';

vi.mock('../services/usuariosService', () => ({
  usuariosService: {
    obtenerRolesPersona: vi.fn<(personaId: string) => Promise<unknown>>(),
    fijarRolesPersona:
      vi.fn<(personaId: string, roles: string[], cursosIds?: string[]) => Promise<unknown>>(),
    listarCursos: vi.fn<() => Promise<unknown>>(),
  },
}));

const PERSONA = 'p1';
const ORDEN: RolNombre[] = ['Director', 'Administrador', 'Docente', 'Apoderado'];
const CURSOS: ComponenteCurricularItem[] = [
  { id: 'c1', nombre: 'Matemática', codigo: 'MAT' },
  { id: 'c2', nombre: 'Física', codigo: 'FIS' },
];
const TEXTO_BAJA_DOCENTE =
  'Se dará de baja su perfil de Docente: dejará de figurar entre los docentes y de poder dictar clases. Su historial se conserva y, si más adelante vuelve a darle el rol, se reactivará.';
const TEXTO_BAJA_APODERADO =
  'Se dará de baja su perfil de Apoderado. Sus datos se conservan y, si más adelante vuelve a darle el rol, se reactivará.';

/**
 * Los cuatro roles gestionables; `marcados` fija los que la persona tiene (Docente y Apoderado
 * marcados traen su perfil vigente), `bloqueados` los que no se pueden editar y `cantidades` lo que
 * bloquea cuando el motivo es un conteo.
 */
function opcionesDePrueba(
  marcados: RolNombre[],
  bloqueados: Partial<Record<RolNombre, MotivoRol>> = {},
  cantidades: Partial<Record<RolNombre, number>> = {},
): OpcionRol[] {
  return ORDEN.map((rol) => ({
    rol,
    marcado: marcados.includes(rol),
    tienePerfil: marcados.includes(rol) && (rol === 'Docente' || rol === 'Apoderado'),
    editable: bloqueados[rol] === undefined,
    motivo: bloqueados[rol] ?? null,
    cantidad: cantidades[rol] ?? null,
  }));
}

function vistaDePrueba(sobrescribir: Partial<VistaRolesPersona> = {}): VistaRolesPersona {
  return {
    personaId: PERSONA,
    nombre: 'Marta Quispe Salas',
    tieneCuenta: true,
    correoAcceso: 'mquispe@colegio.edu.pe',
    estadoCuenta: 'ACTIVA',
    roles: ['Director', 'Docente'],
    opciones: opcionesDePrueba(['Director', 'Docente']),
    directoresActivosOtros: 0,
    cursosAnteriores: [],
    ...sobrescribir,
  };
}

function errorHttp(status: number, data: unknown): AxiosError {
  const config = { headers: {} } as InternalAxiosRequestConfig;
  const respuesta = { status, data, statusText: '', headers: {}, config } as AxiosResponse;
  return new AxiosError('fallo', AxiosError.ERR_BAD_REQUEST, config, null, respuesta);
}

/** Cuerpo del 422 de roles tal como lo entrega el filtro global del servidor. */
function cuerpoRechazo(detalle: unknown): object {
  return {
    statusCode: 422,
    message: 'No se puede guardar el cambio de roles',
    codigo: 'CAMBIO_ROLES_RECHAZADO',
    detalle,
    timestamp: '2026-11-15T12:00:00.000Z',
    path: '/api/personas/p1/roles',
  };
}

async function abrir(vista: VistaRolesPersona = vistaDePrueba()): Promise<VueWrapper> {
  vi.mocked(usuariosService.obtenerRolesPersona).mockResolvedValue(vista);
  const wrapper = mount(ModalGestionarRoles, {
    props: { abierto: true, personaId: PERSONA },
    global: { stubs: { teleport: true } },
  });
  await flushPromises();
  return wrapper;
}

function fila(wrapper: VueWrapper, rol: RolNombre): ReturnType<VueWrapper['find']> {
  return wrapper.find(`[data-rol="${rol}"]`);
}

function casilla(wrapper: VueWrapper, rol: RolNombre): ReturnType<VueWrapper['find']> {
  return fila(wrapper, rol).find('input[type="checkbox"]');
}

function botonGuardar(wrapper: VueWrapper): ReturnType<VueWrapper['find']> {
  return wrapper.findAll('button').filter((b) => b.text().includes('Guardar cambios'))[0]!;
}

describe('ModalGestionarRoles', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.mocked(usuariosService.obtenerRolesPersona).mockReset();
    vi.mocked(usuariosService.fijarRolesPersona).mockReset();
    vi.mocked(usuariosService.listarCursos).mockReset();
    vi.mocked(usuariosService.listarCursos).mockResolvedValue(CURSOS);
  });

  it('al abrir carga los roles de la persona y muestra el cargador mientras espera', async () => {
    let terminar: (valor: VistaRolesPersona) => void = () => undefined;
    vi.mocked(usuariosService.obtenerRolesPersona).mockReturnValue(
      new Promise<VistaRolesPersona>((resolver) => {
        terminar = resolver;
      }),
    );

    const wrapper = mount(ModalGestionarRoles, {
      props: { abierto: true, personaId: PERSONA },
      global: { stubs: { teleport: true } },
    });
    await flushPromises();

    expect(usuariosService.obtenerRolesPersona).toHaveBeenCalledWith(PERSONA);
    expect(wrapper.findComponent(BaseLoader).exists()).toBe(true);
    expect(wrapper.find('[data-rol]').exists()).toBe(false);

    terminar(vistaDePrueba());
    await flushPromises();

    expect(wrapper.findComponent(BaseLoader).exists()).toBe(false);
    expect(wrapper.findAll('[data-rol]')).toHaveLength(4);
  });

  it('no carga nada mientras está cerrada y carga cuando se abre', async () => {
    vi.mocked(usuariosService.obtenerRolesPersona).mockResolvedValue(vistaDePrueba());
    const wrapper = mount(ModalGestionarRoles, {
      props: { abierto: false, personaId: PERSONA },
      global: { stubs: { teleport: true } },
    });
    await flushPromises();
    expect(usuariosService.obtenerRolesPersona).not.toHaveBeenCalled();

    await wrapper.setProps({ abierto: true });
    await flushPromises();

    expect(usuariosService.obtenerRolesPersona).toHaveBeenCalledTimes(1);
  });

  it('CA-15: muestra los cuatro roles en orden, con la persona y su correo de acceso', async () => {
    const wrapper = await abrir();

    const roles = wrapper.findAll('[data-rol]').map((f) => f.attributes('data-rol'));
    expect(roles).toEqual(ORDEN);
    expect(wrapper.text()).toContain('Editar roles');
    expect(wrapper.text()).toContain('Marta Quispe Salas');
    expect(wrapper.text()).toContain('mquispe@colegio.edu.pe');
    expect((casilla(wrapper, 'Director').element as HTMLInputElement).checked).toBe(true);
    expect((casilla(wrapper, 'Administrador').element as HTMLInputElement).checked).toBe(false);
  });

  it('CA-22: aunque la vista traiga Tutor y Estudiante, la ventana no los muestra', async () => {
    const seis: OpcionRol[] = [
      ...opcionesDePrueba(['Director', 'Docente']),
      ...(['Tutor', 'Estudiante'] as const).map((rol) => ({
        rol,
        marcado: false,
        tienePerfil: false,
        editable: false,
        motivo: null,
        cantidad: null,
      })),
    ];

    const wrapper = await abrir(vistaDePrueba({ opciones: seis }));

    expect(wrapper.findAll('[data-rol]').map((f) => f.attributes('data-rol'))).toEqual(ORDEN);
    expect(wrapper.text()).not.toContain('Tutor');
    expect(wrapper.text()).not.toContain('Estudiante');
  });

  it('CA-15: los roles no editables salen deshabilitados con la frase de su motivo', async () => {
    const wrapper = await abrir(
      vistaDePrueba({ opciones: opcionesDePrueba(['Docente'], { Docente: 'DOCENTE_ES_TUTOR' }) }),
    );

    expect(casilla(wrapper, 'Docente').attributes('disabled')).toBeDefined();
    expect(fila(wrapper, 'Docente').text()).toContain(
      'Es tutor de una sección. Libere la tutoría antes de quitarle el rol.',
    );
    expect(casilla(wrapper, 'Administrador').attributes('disabled')).toBeUndefined();
  });

  it('CA-20: los bloqueos por conteo dicen la cantidad de estudiantes o de clases', async () => {
    const wrapper = await abrir(
      vistaDePrueba({
        opciones: opcionesDePrueba(
          ['Docente', 'Apoderado'],
          { Docente: 'DOCENTE_CON_CLASES_ASIGNADAS', Apoderado: 'APODERADO_UNICO_DE_ESTUDIANTES' },
          { Docente: 4, Apoderado: 2 },
        ),
      }),
    );

    expect(fila(wrapper, 'Apoderado').text()).toContain(
      'Es el único apoderado de 2 estudiantes. Vincule otro apoderado desde Matrícula antes de quitarle el rol.',
    );
    expect(fila(wrapper, 'Docente').text()).toContain(
      'Tiene 4 clases asignadas en horarios vigentes. Libérelas antes de quitarle el rol.',
    );
    expect(casilla(wrapper, 'Apoderado').attributes('disabled')).toBeDefined();
  });

  it('CA-15: un rol marcado y no editable no se puede desmarcar', async () => {
    const wrapper = await abrir(
      vistaDePrueba({
        opciones: opcionesDePrueba(['Director', 'Docente'], { Docente: 'DOCENTE_ES_TUTOR' }),
      }),
    );

    await casilla(wrapper, 'Docente').trigger('change');

    expect(fila(wrapper, 'Docente').text()).toContain('Es tutor de una sección');
    expect(botonGuardar(wrapper).attributes('disabled')).toBeDefined();
  });

  it('al marcar o desmarcar un rol cambia solo ese rol y habilita «Guardar cambios»', async () => {
    const wrapper = await abrir();
    expect(botonGuardar(wrapper).attributes('disabled')).toBeDefined();

    await casilla(wrapper, 'Administrador').setValue(true);

    expect((casilla(wrapper, 'Administrador').element as HTMLInputElement).checked).toBe(true);
    expect((casilla(wrapper, 'Director').element as HTMLInputElement).checked).toBe(true);
    expect((casilla(wrapper, 'Docente').element as HTMLInputElement).checked).toBe(true);
    expect((casilla(wrapper, 'Apoderado').element as HTMLInputElement).checked).toBe(false);
    expect(botonGuardar(wrapper).attributes('disabled')).toBeUndefined();

    await casilla(wrapper, 'Administrador').setValue(false);

    expect(botonGuardar(wrapper).attributes('disabled')).toBeDefined();
  });

  it('CA-03: al quitar el Director único avisa que el colegio quedaría sin Director y deja guardar', async () => {
    const wrapper = await abrir(vistaDePrueba({ directoresActivosOtros: 0 }));
    expect(wrapper.text()).not.toContain('El colegio quedaría sin Director activo');

    await casilla(wrapper, 'Director').setValue(false);

    expect(wrapper.text()).toContain('El colegio quedaría sin Director activo');
    expect(wrapper.text()).toContain(
      'Puede guardar el cambio, pero asigne el rol de Director a otra persona cuanto antes.',
    );
    expect(wrapper.find('.base-alerta--advertencia').exists()).toBe(true);
    expect(botonGuardar(wrapper).attributes('disabled')).toBeUndefined();

    await casilla(wrapper, 'Director').setValue(true);

    expect(wrapper.find('.base-alerta--advertencia').exists()).toBe(false);
  });

  it('CA-02: al dar Director habiendo otro avisa que habrá más de un Director y deja guardar', async () => {
    const wrapper = await abrir(
      vistaDePrueba({
        roles: ['Docente'],
        opciones: opcionesDePrueba(['Docente']),
        directoresActivosOtros: 1,
      }),
    );
    expect(wrapper.find('.base-alerta--advertencia').exists()).toBe(false);

    await casilla(wrapper, 'Director').setValue(true);

    expect(wrapper.text()).toContain('Habrá más de un Director activo');
    expect(wrapper.text()).toContain('Puede guardar el cambio, pero debe quedar uno solo.');
    expect(botonGuardar(wrapper).attributes('disabled')).toBeUndefined();
  });

  it('CA-03: quitar Director habiendo otro Director no muestra aviso', async () => {
    const wrapper = await abrir(vistaDePrueba({ directoresActivosOtros: 1 }));

    await casilla(wrapper, 'Director').setValue(false);

    expect(wrapper.find('.base-alerta--advertencia').exists()).toBe(false);
  });

  it('guardar envía solo los roles gestionables marcados, emite «guardado» y cierra', async () => {
    vi.mocked(usuariosService.fijarRolesPersona).mockResolvedValue({
      roles: ['Docente', 'Administrador'],
      advertencias: ['SIN_DIRECTOR'],
      perfilesActivados: [],
      perfilesDadosDeBaja: [],
    });
    const wrapper = await abrir();
    await casilla(wrapper, 'Director').setValue(false);
    await casilla(wrapper, 'Administrador').setValue(true);

    await botonGuardar(wrapper).trigger('click');
    await flushPromises();

    expect(usuariosService.fijarRolesPersona).toHaveBeenCalledWith(
      PERSONA,
      ['Administrador', 'Docente'],
      undefined,
    );
    expect(wrapper.emitted('guardado')).toEqual([[['SIN_DIRECTOR']]]);
    expect(wrapper.emitted('update:abierto')).toEqual([[false]]);
  });

  it('guardar avisa con un aviso de éxito que los roles de la persona se actualizaron', async () => {
    vi.mocked(usuariosService.fijarRolesPersona).mockResolvedValue({
      roles: ['Docente', 'Administrador'],
      advertencias: [],
      perfilesActivados: [],
      perfilesDadosDeBaja: [],
    });
    const wrapper = await abrir();
    await casilla(wrapper, 'Administrador').setValue(true);

    await botonGuardar(wrapper).trigger('click');
    await flushPromises();

    expect(useNotificacionesStore().cola.map((a) => [a.tipo, a.mensaje])).toEqual([
      ['exito', 'Roles de Marta Quispe Salas actualizados.'],
    ]);
  });

  it('si el servidor rechaza el cambio no hay aviso de éxito: el motivo queda en la ventana', async () => {
    vi.mocked(usuariosService.fijarRolesPersona).mockRejectedValue(
      errorHttp(422, cuerpoRechazo([{ rol: 'Administrador', motivo: 'ULTIMO_ADMINISTRADOR' }])),
    );
    const wrapper = await abrir();
    await casilla(wrapper, 'Apoderado').setValue(true);

    await botonGuardar(wrapper).trigger('click');
    await flushPromises();

    expect(useNotificacionesStore().cola).toEqual([]);
  });

  it('CA-15: un 422 muestra la frase del motivo y la ventana queda abierta', async () => {
    vi.mocked(usuariosService.fijarRolesPersona).mockRejectedValue(
      errorHttp(422, cuerpoRechazo([{ rol: 'Administrador', motivo: 'ULTIMO_ADMINISTRADOR' }])),
    );
    const wrapper = await abrir();
    await casilla(wrapper, 'Apoderado').setValue(true);

    await botonGuardar(wrapper).trigger('click');
    await flushPromises();

    expect(wrapper.text()).toContain('No puede quitar el rol al último Administrador activo');
    expect(wrapper.find('.base-alerta--error').exists()).toBe(true);
    expect(wrapper.emitted('guardado')).toBeUndefined();
    expect(wrapper.emitted('update:abierto')).toBeUndefined();
    expect((casilla(wrapper, 'Apoderado').element as HTMLInputElement).checked).toBe(true);
  });

  it('CA-15: mientras guarda no se puede cerrar con la X, Esc o el fondo y las casillas quedan deshabilitadas', async () => {
    vi.mocked(usuariosService.fijarRolesPersona).mockReturnValue(new Promise(() => {}));
    const wrapper = await abrir();
    await casilla(wrapper, 'Apoderado').setValue(true);

    await botonGuardar(wrapper).trigger('click');
    await flushPromises();

    expect(wrapper.getComponent(BaseModal).props('persistente')).toBe(true);
    const casillas = wrapper.findAll('input[type="checkbox"]');
    expect(casillas.length).toBeGreaterThan(0);
    expect(casillas.every((c) => (c.element as HTMLInputElement).disabled)).toBe(true);
  });

  it('Cancelar cierra sin guardar', async () => {
    const wrapper = await abrir();

    const cancelar = wrapper.findAll('button').find((b) => b.text() === 'Cancelar')!;
    await cancelar.trigger('click');

    expect(wrapper.emitted('update:abierto')).toEqual([[false]]);
    expect(usuariosService.fijarRolesPersona).not.toHaveBeenCalled();
  });

  it('persona sin cuenta: muestra el mensaje, sin casillas y con «Guardar cambios» deshabilitado', async () => {
    const wrapper = await abrir(
      vistaDePrueba({
        tieneCuenta: false,
        correoAcceso: null,
        estadoCuenta: null,
        roles: [],
        opciones: opcionesDePrueba([]).map((o) => ({ ...o, editable: false })),
      }),
    );

    expect(wrapper.text()).toContain(
      'Esta persona todavía no tiene cuenta de acceso. Genere sus credenciales primero.',
    );
    expect(wrapper.find('input[type="checkbox"]').exists()).toBe(false);
    expect(botonGuardar(wrapper).attributes('disabled')).toBeDefined();
  });

  it('no muestra las opciones de una vista que no es de la persona pedida', async () => {
    vi.mocked(usuariosService.obtenerRolesPersona).mockResolvedValue(
      vistaDePrueba({ personaId: 'otra-persona' }),
    );
    const wrapper = mount(ModalGestionarRoles, {
      props: { abierto: true, personaId: PERSONA },
      global: { stubs: { teleport: true } },
    });
    await flushPromises();

    expect(wrapper.find('[data-rol]').exists()).toBe(false);
  });

  describe('perfiles de docente y apoderado', () => {
    const RESULTADO = {
      roles: [],
      advertencias: [],
      perfilesActivados: [],
      perfilesDadosDeBaja: [],
    };

    function vistaSoloAdministrador(
      sobrescribir: Partial<VistaRolesPersona> = {},
    ): VistaRolesPersona {
      return vistaDePrueba({
        roles: ['Administrador'],
        opciones: opcionesDePrueba(['Administrador']),
        ...sobrescribir,
      });
    }

    function chipsMarcados(wrapper: VueWrapper): string[] {
      return wrapper
        .findAll('.ficha-curso')
        .filter((c) => c.attributes('aria-pressed') === 'true')
        .map((c) => c.text());
    }

    function boton(wrapper: VueWrapper, texto: string): ReturnType<VueWrapper['find']> {
      return wrapper.findAll('button').find((b) => b.text() === texto)!;
    }

    it('CA-17: al marcar Docente sin perfil dice que se creará, muestra los cursos y los envía', async () => {
      vi.mocked(usuariosService.fijarRolesPersona).mockResolvedValue(RESULTADO);
      const wrapper = await abrir(vistaSoloAdministrador());
      expect(wrapper.find('.seleccion-cursos').exists()).toBe(false);

      await casilla(wrapper, 'Docente').setValue(true);

      expect(fila(wrapper, 'Docente').text()).toContain('Se creará su perfil');
      expect(wrapper.find('.seleccion-cursos').exists()).toBe(true);
      expect(wrapper.findAll('.ficha-curso').map((c) => c.text())).toEqual([
        'Matemática (MAT)',
        'Física (FIS)',
      ]);

      await wrapper.findAll('.ficha-curso')[1]!.trigger('click');
      await botonGuardar(wrapper).trigger('click');
      await flushPromises();

      expect(usuariosService.fijarRolesPersona).toHaveBeenCalledWith(
        PERSONA,
        ['Administrador', 'Docente'],
        ['c2'],
      );
    });

    it('CA-19b: si el docente tuvo perfil, dice que se reactivará y premarca sus cursos anteriores', async () => {
      vi.mocked(usuariosService.fijarRolesPersona).mockResolvedValue(RESULTADO);
      const wrapper = await abrir(vistaSoloAdministrador({ cursosAnteriores: ['c1'] }));

      await casilla(wrapper, 'Docente').setValue(true);

      expect(fila(wrapper, 'Docente').text()).toContain('Se reactivará su perfil');
      expect(fila(wrapper, 'Docente').text()).not.toContain('Se creará su perfil');
      expect(chipsMarcados(wrapper)).toEqual(['Matemática (MAT)']);

      await botonGuardar(wrapper).trigger('click');
      await flushPromises();

      expect(usuariosService.fijarRolesPersona).toHaveBeenCalledWith(
        PERSONA,
        ['Administrador', 'Docente'],
        ['c1'],
      );
    });

    it('CA-19b: un curso anterior que ya no está en el catálogo no se envía al reactivar', async () => {
      vi.mocked(usuariosService.fijarRolesPersona).mockResolvedValue(RESULTADO);
      const wrapper = await abrir(
        vistaSoloAdministrador({ cursosAnteriores: ['c1', 'eliminado'] }),
      );

      await casilla(wrapper, 'Docente').setValue(true);
      await botonGuardar(wrapper).trigger('click');
      await flushPromises();

      expect(usuariosService.fijarRolesPersona).toHaveBeenCalledWith(
        PERSONA,
        ['Administrador', 'Docente'],
        ['c1'],
      );
    });

    it('CA-19: un rol marcado sin perfil que se desmarca no avisa baja ni pide confirmación', async () => {
      vi.mocked(usuariosService.fijarRolesPersona).mockResolvedValue(RESULTADO);
      const opciones = opcionesDePrueba(['Director', 'Apoderado']).map((o) =>
        o.rol === 'Apoderado' ? { ...o, tienePerfil: false } : o,
      );
      const wrapper = await abrir(vistaDePrueba({ roles: ['Director', 'Apoderado'], opciones }));

      await casilla(wrapper, 'Apoderado').setValue(false);

      expect(fila(wrapper, 'Apoderado').text()).not.toContain('Se dará de baja su perfil');
      await botonGuardar(wrapper).trigger('click');
      await flushPromises();

      expect(wrapper.text()).not.toContain('Confirmar cambios de roles');
      expect(usuariosService.fijarRolesPersona).toHaveBeenCalledTimes(1);
    });

    it('CA-19: la confirmación conserva sus líneas aunque la vista se recargue mientras guarda', async () => {
      vi.mocked(usuariosService.fijarRolesPersona).mockReturnValue(new Promise(() => {}));
      const wrapper = await abrir();
      await casilla(wrapper, 'Docente').setValue(false);
      await botonGuardar(wrapper).trigger('click');
      await boton(wrapper, 'Confirmar y guardar').trigger('click');

      useRolesStore().vista = vistaDePrueba({
        roles: ['Director'],
        opciones: opcionesDePrueba(['Director']),
      });
      await flushPromises();

      expect(wrapper.text()).toContain('Se quitará el rol Docente');
      expect(wrapper.text()).toContain(TEXTO_BAJA_DOCENTE);
    });

    it('CA-18: al marcar Apoderado sin perfil se crea sin cursos', async () => {
      vi.mocked(usuariosService.fijarRolesPersona).mockResolvedValue(RESULTADO);
      const wrapper = await abrir(vistaSoloAdministrador());

      await casilla(wrapper, 'Apoderado').setValue(true);

      expect(fila(wrapper, 'Apoderado').text()).toContain('Se creará su perfil');
      expect(wrapper.find('.seleccion-cursos').exists()).toBe(false);

      await botonGuardar(wrapper).trigger('click');
      await flushPromises();

      expect(usuariosService.fijarRolesPersona).toHaveBeenCalledWith(
        PERSONA,
        ['Administrador', 'Apoderado'],
        undefined,
      );
    });

    it('CA-19: al desmarcar un rol con perfil lo avisa en la fila y quitar Director no pide confirmación', async () => {
      vi.mocked(usuariosService.fijarRolesPersona).mockResolvedValue(RESULTADO);
      const wrapper = await abrir();

      await casilla(wrapper, 'Docente').setValue(false);
      expect(fila(wrapper, 'Docente').text()).toContain('Se dará de baja su perfil');
      await casilla(wrapper, 'Docente').setValue(true);
      expect(fila(wrapper, 'Docente').text()).not.toContain('Se dará de baja su perfil');

      await casilla(wrapper, 'Director').setValue(false);
      await botonGuardar(wrapper).trigger('click');
      await flushPromises();

      expect(wrapper.text()).not.toContain('Confirmar cambios de roles');
      expect(usuariosService.fijarRolesPersona).toHaveBeenCalledTimes(1);
    });

    it('CA-19: dar de baja el perfil de Docente pide confirmación con su texto y solo guarda al confirmar', async () => {
      vi.mocked(usuariosService.fijarRolesPersona).mockResolvedValue(RESULTADO);
      const wrapper = await abrir();
      await casilla(wrapper, 'Docente').setValue(false);
      await casilla(wrapper, 'Administrador').setValue(true);

      await botonGuardar(wrapper).trigger('click');
      await flushPromises();

      expect(wrapper.text()).toContain('Confirmar cambios de roles');
      expect(wrapper.text()).toContain('Se agregará el rol Administrador');
      expect(wrapper.text()).toContain('Se quitará el rol Docente');
      expect(wrapper.text()).toContain(TEXTO_BAJA_DOCENTE);
      expect(usuariosService.fijarRolesPersona).not.toHaveBeenCalled();

      await boton(wrapper, 'Confirmar y guardar').trigger('click');
      await flushPromises();

      expect(usuariosService.fijarRolesPersona).toHaveBeenCalledWith(
        PERSONA,
        ['Director', 'Administrador'],
        undefined,
      );
      expect(wrapper.emitted('guardado')).toBeDefined();
      expect(wrapper.emitted('update:abierto')).toEqual([[false]]);
    });

    it('CA-19: la confirmación de baja de Apoderado dice su texto y «Volver» no guarda', async () => {
      const wrapper = await abrir(
        vistaDePrueba({
          roles: ['Apoderado'],
          opciones: opcionesDePrueba(['Apoderado']),
        }),
      );
      await casilla(wrapper, 'Apoderado').setValue(false);
      await casilla(wrapper, 'Administrador').setValue(true);

      await botonGuardar(wrapper).trigger('click');
      await flushPromises();
      expect(wrapper.text()).toContain(TEXTO_BAJA_APODERADO);

      await boton(wrapper, 'Volver').trigger('click');
      await flushPromises();

      expect(wrapper.text()).not.toContain('Confirmar cambios de roles');
      expect(usuariosService.fijarRolesPersona).not.toHaveBeenCalled();
      expect(wrapper.emitted('update:abierto')).toBeUndefined();
      expect((casilla(wrapper, 'Apoderado').element as HTMLInputElement).checked).toBe(false);
    });

    it('CA-20: un 422 tras confirmar muestra la frase con su cantidad y los cursos no se vuelven a pedir', async () => {
      vi.mocked(usuariosService.fijarRolesPersona).mockRejectedValue(
        errorHttp(
          422,
          cuerpoRechazo([
            { rol: 'Apoderado', motivo: 'APODERADO_UNICO_DE_ESTUDIANTES', cantidad: 3 },
          ]),
        ),
      );
      const wrapper = await abrir(
        vistaDePrueba({ roles: ['Apoderado'], opciones: opcionesDePrueba(['Apoderado']) }),
      );
      expect(usuariosService.listarCursos).toHaveBeenCalledTimes(1);
      await casilla(wrapper, 'Apoderado').setValue(false);

      await botonGuardar(wrapper).trigger('click');
      await boton(wrapper, 'Confirmar y guardar').trigger('click');
      await flushPromises();

      expect(wrapper.text()).not.toContain('Confirmar cambios de roles');
      expect(wrapper.find('.base-alerta--error').text()).toContain(
        'Es el único apoderado de 3 estudiantes.',
      );
      expect(wrapper.emitted('update:abierto')).toBeUndefined();
      expect(usuariosService.listarCursos).toHaveBeenCalledTimes(1);
    });

    it('mientras guarda, la confirmación tampoco se puede descartar', async () => {
      vi.mocked(usuariosService.fijarRolesPersona).mockReturnValue(new Promise(() => {}));
      const wrapper = await abrir();
      await casilla(wrapper, 'Docente').setValue(false);
      await botonGuardar(wrapper).trigger('click');

      await boton(wrapper, 'Confirmar y guardar').trigger('click');
      await flushPromises();

      expect(wrapper.findAllComponents(BaseModal).map((m) => m.props('persistente'))).toEqual([
        true,
        true,
      ]);
    });

    it('CA-17: no se puede guardar un Docente nuevo mientras los cursos siguen cargando', async () => {
      vi.mocked(usuariosService.listarCursos).mockReturnValue(new Promise(() => {}));
      const wrapper = await abrir(vistaSoloAdministrador());

      await casilla(wrapper, 'Docente').setValue(true);

      expect(wrapper.findComponent(BaseLoader).exists()).toBe(true);
      expect(botonGuardar(wrapper).attributes('disabled')).toBeDefined();
    });
  });
});
