import { AxiosError, type AxiosResponse, type InternalAxiosRequestConfig } from 'axios';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { usuariosService } from '../../services/usuariosService';
import type {
  FichaPersona,
  ListaAdministrativos,
  MotivoRol,
  PayloadRegistrarPersona,
  PersonaRegistrada,
  ResultadoFijarRoles,
  VistaRolesPersona,
} from '../../types/usuarios';
import { useRolesStore } from '../rolesStore';

vi.mock('../../services/usuariosService', () => ({
  usuariosService: {
    obtenerRolesPersona: vi.fn<(personaId: string) => Promise<unknown>>(),
    fijarRolesPersona:
      vi.fn<(personaId: string, roles: string[], cursosIds?: string[]) => Promise<unknown>>(),
    listarAdministrativos: vi.fn<(filtro?: unknown) => Promise<unknown>>(),
    registrarPersona: vi.fn<(payload: unknown) => Promise<unknown>>(),
    actualizarPersona: vi.fn<(personaId: string, payload: unknown) => Promise<unknown>>(),
    listarCursos: vi.fn<() => Promise<unknown>>(),
  },
}));

const PERSONA = 'p1';

function vistaDePrueba(sobrescribir: Partial<VistaRolesPersona> = {}): VistaRolesPersona {
  return {
    personaId: PERSONA,
    nombre: 'Ana Quispe Rojas',
    tieneCuenta: true,
    correoAcceso: 'ana@colegio.edu.pe',
    estadoCuenta: 'ACTIVA',
    roles: ['Docente'],
    opciones: [
      {
        rol: 'Docente',
        marcado: true,
        tienePerfil: true,
        editable: true,
        motivo: null,
        cantidad: null,
      },
    ],
    directoresActivosOtros: 1,
    cursosAnteriores: [],
    ...sobrescribir,
  };
}

/** Resultado de un cambio de roles sin perfiles activados ni dados de baja. */
function resultadoDeCambio(sobrescribir: Partial<ResultadoFijarRoles> = {}): ResultadoFijarRoles {
  return {
    roles: ['Docente'],
    advertencias: [],
    perfilesActivados: [],
    perfilesDadosDeBaja: [],
    ...sobrescribir,
  };
}

/** Error de axios con el estado y el cuerpo indicados, como lo deja la instancia `http`. */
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

describe('useRolesStore', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.mocked(usuariosService.obtenerRolesPersona).mockReset();
    vi.mocked(usuariosService.fijarRolesPersona).mockReset();
    vi.mocked(usuariosService.listarAdministrativos).mockReset();
    vi.mocked(usuariosService.registrarPersona).mockReset();
    vi.mocked(usuariosService.actualizarPersona).mockReset();
    vi.mocked(usuariosService.listarCursos).mockReset();
  });

  it('empieza sin datos, sin cargar y sin error', () => {
    const store = useRolesStore();

    expect(store.vista).toBeNull();
    expect(store.administrativos).toEqual([]);
    expect(store.resumen).toBeNull();
    expect(store.cursos).toEqual([]);
    expect(store.cargando).toBe(false);
    expect(store.guardando).toBe(false);
    expect(store.error).toBeNull();
    expect(store.motivosRechazo).toEqual([]);
  });

  it('CA-15: cargarRoles guarda la vista y marca cargando mientras espera', async () => {
    const vista = vistaDePrueba();
    let terminar: (valor: VistaRolesPersona) => void = () => undefined;
    vi.mocked(usuariosService.obtenerRolesPersona).mockReturnValue(
      new Promise<VistaRolesPersona>((resolver) => (terminar = resolver)),
    );
    const store = useRolesStore();

    const promesa = store.cargarRoles(PERSONA);
    expect(store.cargando).toBe(true);
    terminar(vista);
    await promesa;

    expect(store.cargando).toBe(false);
    expect(store.vista).toEqual(vista);
    expect(usuariosService.obtenerRolesPersona).toHaveBeenCalledWith(PERSONA);
  });

  it('CA-15: si cargarRoles falla, guarda el mensaje del servidor y deja de cargar', async () => {
    vi.mocked(usuariosService.obtenerRolesPersona).mockRejectedValue(
      errorHttp(404, { message: 'La persona no existe.' }),
    );
    const store = useRolesStore();

    await store.cargarRoles(PERSONA);

    expect(store.cargando).toBe(false);
    expect(store.error).toBe('La persona no existe.');
    expect(store.vista).toBeNull();
  });

  it('CA-02: guardarRoles marca guardando, devuelve las advertencias y recarga la vista', async () => {
    const recargada = vistaDePrueba({ roles: ['Docente', 'Director'] });
    let terminar: (valor: ResultadoFijarRoles) => void = () => undefined;
    vi.mocked(usuariosService.fijarRolesPersona).mockReturnValue(
      new Promise<ResultadoFijarRoles>((resolver) => (terminar = resolver)),
    );
    vi.mocked(usuariosService.obtenerRolesPersona).mockResolvedValue(recargada);
    const store = useRolesStore();

    const promesa = store.guardarRoles(PERSONA, ['Docente', 'Director']);
    expect(store.guardando).toBe(true);
    terminar(
      resultadoDeCambio({
        roles: ['Docente', 'Director'],
        advertencias: ['VARIOS_DIRECTORES'],
      }),
    );
    const advertencias = await promesa;

    expect(store.guardando).toBe(false);
    expect(advertencias).toEqual(['VARIOS_DIRECTORES']);
    expect(usuariosService.obtenerRolesPersona).toHaveBeenCalledWith(PERSONA);
    expect(store.vista).toEqual(recargada);
    expect(store.error).toBeNull();
  });

  it('CA-06: guardarRoles envía solo los roles gestionables y nunca Tutor ni Estudiante', async () => {
    vi.mocked(usuariosService.fijarRolesPersona).mockResolvedValue(
      resultadoDeCambio({ roles: [] }),
    );
    vi.mocked(usuariosService.obtenerRolesPersona).mockResolvedValue(vistaDePrueba());

    await useRolesStore().guardarRoles(PERSONA, [
      'Director',
      'Tutor',
      'Docente',
      'Estudiante',
      'Apoderado',
      'Administrador',
    ]);

    expect(usuariosService.fijarRolesPersona).toHaveBeenCalledWith(
      PERSONA,
      ['Director', 'Docente', 'Apoderado', 'Administrador'],
      undefined,
    );
  });

  it('CA-17: guardarRoles pasa al servicio los cursos elegidos para el perfil de docente', async () => {
    vi.mocked(usuariosService.fijarRolesPersona).mockResolvedValue(
      resultadoDeCambio({ perfilesActivados: ['Docente'] }),
    );
    vi.mocked(usuariosService.obtenerRolesPersona).mockResolvedValue(vistaDePrueba());

    await useRolesStore().guardarRoles(PERSONA, ['Docente'], ['c1', 'c2']);

    expect(usuariosService.fijarRolesPersona).toHaveBeenCalledWith(
      PERSONA,
      ['Docente'],
      ['c1', 'c2'],
    );
  });

  it('CA-15: ante un 422 guarda el mensaje y los motivos del detalle, devuelve null y no recarga', async () => {
    const motivos = [
      { rol: 'Docente', motivo: 'DOCENTE_ES_TUTOR' },
      { rol: null, motivo: 'SIN_ROLES' },
    ];
    vi.mocked(usuariosService.fijarRolesPersona).mockRejectedValue(
      errorHttp(422, cuerpoRechazo(motivos)),
    );
    const store = useRolesStore();

    const advertencias = await store.guardarRoles(PERSONA, []);

    expect(advertencias).toBeNull();
    expect(store.guardando).toBe(false);
    expect(store.error).toBe('No se puede guardar el cambio de roles');
    expect(store.motivosRechazo).toEqual(motivos);
    expect(usuariosService.obtenerRolesPersona).not.toHaveBeenCalled();
  });

  it('CA-20: el 422 del filtro global trae la cantidad en el detalle y el store la conserva', async () => {
    const motivos = [
      { rol: 'Apoderado', motivo: 'APODERADO_UNICO_DE_ESTUDIANTES', cantidad: 2 },
      { rol: 'Docente', motivo: 'DOCENTE_CON_CLASES_ASIGNADAS', cantidad: 4 },
      { rol: 'Docente', motivo: 'DOCENTE_ES_TUTOR' },
    ];
    vi.mocked(usuariosService.fijarRolesPersona).mockRejectedValue(
      errorHttp(422, cuerpoRechazo(motivos)),
    );
    const store = useRolesStore();

    await store.guardarRoles(PERSONA, []);

    expect(store.motivosRechazo).toEqual(motivos);
  });

  it('CA-20: descarta del detalle un rechazo cuya cantidad no es un número', async () => {
    vi.mocked(usuariosService.fijarRolesPersona).mockRejectedValue(
      errorHttp(
        422,
        cuerpoRechazo([
          { rol: 'Apoderado', motivo: 'APODERADO_UNICO_DE_ESTUDIANTES', cantidad: '2' },
          { rol: 'Docente', motivo: 'DOCENTE_CON_CLASES_ASIGNADAS', cantidad: 3 },
        ]),
      ),
    );
    const store = useRolesStore();

    await store.guardarRoles(PERSONA, []);

    expect(store.motivosRechazo).toEqual([
      { rol: 'Docente', motivo: 'DOCENTE_CON_CLASES_ASIGNADAS', cantidad: 3 },
    ]);
  });

  it('CA-15: descarta del detalle los elementos que no tienen la forma de un rechazo', async () => {
    vi.mocked(usuariosService.fijarRolesPersona).mockRejectedValue(
      errorHttp(
        422,
        cuerpoRechazo([
          { rol: 'Administrador', motivo: 'ULTIMO_ADMINISTRADOR' },
          { rol: 'Docente', motivo: 'MOTIVO_DESCONOCIDO' },
          { rol: 'Docente', motivo: 'SIN_PERFIL_DOCENTE' },
          { rol: 'Docente', motivo: 'toString' },
          { rol: 7, motivo: 'SIN_ROLES' },
          { motivo: 'SIN_ROLES' },
          'SIN_ROLES',
          null,
        ]),
      ),
    );
    const store = useRolesStore();

    await store.guardarRoles(PERSONA, ['Docente']);

    expect(store.motivosRechazo).toEqual([
      { rol: 'Administrador', motivo: 'ULTIMO_ADMINISTRADOR' },
    ]);
  });

  it('CA-15: un detalle que no es una lista no deja motivos', async () => {
    vi.mocked(usuariosService.fijarRolesPersona).mockRejectedValue(
      errorHttp(422, cuerpoRechazo({ rol: null, motivo: 'SIN_ROLES' })),
    );
    const store = useRolesStore();

    await store.guardarRoles(PERSONA, ['Docente']);

    expect(store.motivosRechazo).toEqual([]);
  });

  it('CA-09: ante un 409 guarda el mensaje sin motivos', async () => {
    vi.mocked(usuariosService.fijarRolesPersona).mockRejectedValue(
      errorHttp(409, { message: 'La persona no tiene cuenta de acceso.' }),
    );
    const store = useRolesStore();

    await store.guardarRoles(PERSONA, ['Docente']);

    expect(store.error).toBe('La persona no tiene cuenta de acceso.');
    expect(store.motivosRechazo).toEqual([]);
  });

  it('CA-04: un guardado posterior correcto limpia el error y los motivos', async () => {
    vi.mocked(usuariosService.fijarRolesPersona)
      .mockRejectedValueOnce(errorHttp(422, cuerpoRechazo([{ rol: null, motivo: 'SIN_ROLES' }])))
      .mockResolvedValueOnce(resultadoDeCambio());
    vi.mocked(usuariosService.obtenerRolesPersona).mockResolvedValue(vistaDePrueba());
    const store = useRolesStore();

    await store.guardarRoles(PERSONA, []);
    await store.guardarRoles(PERSONA, ['Docente']);

    expect(store.error).toBeNull();
    expect(store.motivosRechazo).toEqual([]);
  });

  it('CA-12: cargarAdministrativos guarda la lista y el resumen y pasa el filtro', async () => {
    const lista: ListaAdministrativos = {
      items: [
        {
          personaId: PERSONA,
          cuentaId: 'c1',
          nombres: 'Ana',
          apellidoPaterno: 'Quispe',
          apellidoMaterno: null,
          dni: '12345678',
          correoAcceso: 'ana@colegio.edu.pe',
          estadoCuenta: 'ACTIVA',
          estado: 'ACTIVO' as const,
          roles: ['Administrador'],
          fechaNacimiento: '1985-05-12',
          genero: 'Femenino',
          telefono: null,
          direccion: null,
        },
      ],
      resumen: { directores: 1, administradores: 2 },
    };
    vi.mocked(usuariosService.listarAdministrativos).mockResolvedValue(lista);
    const store = useRolesStore();

    await store.cargarAdministrativos({ rol: 'Administrador' });

    expect(usuariosService.listarAdministrativos).toHaveBeenCalledWith({ rol: 'Administrador' });
    expect(store.administrativos).toEqual(lista.items);
    expect(store.resumen).toEqual(lista.resumen);
    expect(store.cargando).toBe(false);
  });

  it('CA-12: si cargarAdministrativos falla, guarda el mensaje y deja de cargar', async () => {
    vi.mocked(usuariosService.listarAdministrativos).mockRejectedValue(new Error('sin conexión'));
    const store = useRolesStore();

    await store.cargarAdministrativos();

    expect(store.cargando).toBe(false);
    expect(store.error).toBeTruthy();
  });

  it('CA-12: el error de la lista es solo el de cargarla: el de otra acción de roles no lo pisa ni lo crea', async () => {
    vi.mocked(usuariosService.obtenerRolesPersona).mockRejectedValue(new Error('Cannot GET'));
    const store = useRolesStore();

    await store.cargarRoles(PERSONA);
    expect(store.error).toBeTruthy();
    expect(store.errorLista).toBeNull();

    vi.mocked(usuariosService.listarAdministrativos).mockRejectedValue(new Error('sin conexión'));
    await store.cargarAdministrativos();
    expect(store.errorLista).toBeTruthy();

    vi.mocked(usuariosService.listarAdministrativos).mockResolvedValue({
      items: [],
      resumen: { directores: 1, administradores: 0 },
    });
    await store.cargarAdministrativos();
    expect(store.errorLista).toBeNull();
  });

  it('CA-12: cargarAdministrativos usa su propio indicador y no toca `cargando` de la ventana de roles', async () => {
    let terminar: (lista: ListaAdministrativos) => void = () => undefined;
    vi.mocked(usuariosService.listarAdministrativos).mockReturnValue(
      new Promise<ListaAdministrativos>((resolver) => {
        terminar = resolver;
      }),
    );
    const store = useRolesStore();

    const carga = store.cargarAdministrativos();

    expect(store.cargandoAdministrativos).toBe(true);
    expect(store.cargando).toBe(false);
    terminar({ items: [], resumen: { directores: 0, administradores: 0 } });
    await carga;
    expect(store.cargandoAdministrativos).toBe(false);
  });

  it('CA-12: si cargarAdministrativos falla, el indicador propio también se apaga', async () => {
    vi.mocked(usuariosService.listarAdministrativos).mockRejectedValue(new Error('sin conexión'));
    const store = useRolesStore();

    await store.cargarAdministrativos();

    expect(store.cargandoAdministrativos).toBe(false);
  });

  it('CA-72: cargarAdministrativos en segundo plano actualiza la lista sin encender el indicador de carga', async () => {
    let terminar: (lista: ListaAdministrativos) => void = () => undefined;
    vi.mocked(usuariosService.listarAdministrativos).mockReturnValue(
      new Promise<ListaAdministrativos>((resolver) => {
        terminar = resolver;
      }),
    );
    const store = useRolesStore();

    const carga = store.cargarAdministrativos(undefined, { silencioso: true });

    expect(store.cargandoAdministrativos).toBe(false);
    terminar({ items: [], resumen: { directores: 1, administradores: 2 } });
    await carga;
    expect(store.resumen).toEqual({ directores: 1, administradores: 2 });
    expect(store.cargandoAdministrativos).toBe(false);
  });

  it('CA-72: si la carga en segundo plano falla no deja error y conserva la lista anterior', async () => {
    const anterior: ListaAdministrativos = {
      items: [],
      resumen: { directores: 1, administradores: 1 },
    };
    vi.mocked(usuariosService.listarAdministrativos).mockResolvedValueOnce(anterior);
    const store = useRolesStore();
    await store.cargarAdministrativos();
    vi.mocked(usuariosService.listarAdministrativos).mockRejectedValue(new Error('sin conexión'));

    await store.cargarAdministrativos(undefined, { silencioso: true });

    expect(store.error).toBeNull();
    expect(store.resumen).toEqual(anterior.resumen);
  });

  it('CA-23: limpiarError borra el error y los motivos de rechazo que dejó una operación anterior', async () => {
    vi.mocked(usuariosService.actualizarPersona).mockRejectedValue(
      errorHttp(409, { message: 'La persona tiene un perfil vigente.' }),
    );
    const store = useRolesStore();
    await store.actualizarPersona(PERSONA, { nombres: 'Ana' });
    expect(store.error).toBe('La persona tiene un perfil vigente.');

    store.limpiarError();

    expect(store.error).toBeNull();
    expect(store.motivosRechazo).toEqual([]);
  });

  it('CA-21: registrarPersona devuelve el resultado y marca guardando', async () => {
    const payload: PayloadRegistrarPersona = {
      nombres: 'Ana',
      apellidoPaterno: 'Quispe',
      dni: '12345678',
      fechaNacimiento: '1985-05-12',
      genero: 'Femenino',
      correoAcceso: 'ana@colegio.edu.pe',
      roles: ['Docente', 'Director'],
      cursosIds: ['c1'],
    };
    const resultado: PersonaRegistrada = {
      personaId: PERSONA,
      cuentaId: 'c1',
      correoAcceso: 'ana@colegio.edu.pe',
      advertencias: ['SIN_DIRECTOR'],
      perfilesActivados: ['Docente'],
    };
    let terminar: (valor: PersonaRegistrada) => void = () => undefined;
    vi.mocked(usuariosService.registrarPersona).mockReturnValue(
      new Promise<PersonaRegistrada>((resolver) => (terminar = resolver)),
    );
    const store = useRolesStore();

    const promesa = store.registrarPersona(payload);
    expect(store.guardando).toBe(true);
    terminar(resultado);
    const devuelto = await promesa;

    expect(usuariosService.registrarPersona).toHaveBeenCalledWith(payload);
    expect(devuelto).toEqual(resultado);
    expect(store.guardando).toBe(false);
  });

  it('CA-21: si registrarPersona falla, guarda el mensaje del servidor y devuelve null', async () => {
    vi.mocked(usuariosService.registrarPersona).mockRejectedValue(
      errorHttp(409, { message: 'Ya existe una persona con ese DNI.' }),
    );
    const store = useRolesStore();

    const devuelto = await store.registrarPersona({} as PayloadRegistrarPersona);

    expect(devuelto).toBeNull();
    expect(store.error).toBe('Ya existe una persona con ese DNI.');
    expect(store.guardando).toBe(false);
  });

  it('CA-23: actualizarPersona devuelve la ficha actualizada y marca guardando', async () => {
    const ficha: FichaPersona = {
      personaId: PERSONA,
      nombres: 'Ana',
      apellidoPaterno: 'Quispe',
      apellidoMaterno: null,
      dni: '12345678',
      fechaNacimiento: '1985-05-12',
      genero: 'Femenino',
      telefono: null,
      direccion: null,
    };
    vi.mocked(usuariosService.actualizarPersona).mockResolvedValue(ficha);
    const store = useRolesStore();

    const promesa = store.actualizarPersona(PERSONA, { nombres: 'Ana' });
    expect(store.guardando).toBe(true);
    const devuelta = await promesa;

    expect(usuariosService.actualizarPersona).toHaveBeenCalledWith(PERSONA, { nombres: 'Ana' });
    expect(devuelta).toEqual(ficha);
    expect(store.guardando).toBe(false);
  });

  it('CA-23: al actualizar una persona de la lista de administrativos, su fila toma los datos nuevos sin otra petición', async () => {
    const fila = {
      personaId: PERSONA,
      cuentaId: 'c1',
      nombres: 'Ana',
      apellidoPaterno: 'Quispe',
      apellidoMaterno: null,
      dni: '12345678',
      correoAcceso: 'ana@colegio.edu.pe',
      estadoCuenta: 'ACTIVA',
      estado: 'ACTIVO' as const,
      roles: ['Administrador' as const],
      fechaNacimiento: '1985-05-12',
      genero: 'Femenino',
      telefono: null,
      direccion: null,
    };
    vi.mocked(usuariosService.listarAdministrativos).mockResolvedValue({
      items: [fila, { ...fila, personaId: 'p2', cuentaId: 'c2' }],
      resumen: { directores: 1, administradores: 2 },
    });
    vi.mocked(usuariosService.actualizarPersona).mockResolvedValue({
      personaId: PERSONA,
      nombres: 'Ana María',
      apellidoPaterno: 'Quispe',
      apellidoMaterno: null,
      dni: '12345678',
      fechaNacimiento: '1985-05-12',
      genero: 'Femenino',
      telefono: '987654321',
      direccion: null,
    });
    const store = useRolesStore();
    await store.cargarAdministrativos();

    await store.actualizarPersona(PERSONA, { nombres: 'Ana María', telefono: '987654321' });

    expect(store.administrativos[0]).toMatchObject({
      nombres: 'Ana María',
      telefono: '987654321',
      correoAcceso: 'ana@colegio.edu.pe',
      roles: ['Administrador'],
    });
    expect(store.administrativos[1]!.nombres).toBe('Ana');
    expect(usuariosService.listarAdministrativos).toHaveBeenCalledTimes(1);
  });

  it('CA-23: si actualizarPersona falla (409), guarda el mensaje y devuelve null', async () => {
    vi.mocked(usuariosService.actualizarPersona).mockRejectedValue(
      errorHttp(409, { message: 'La persona tiene un perfil vigente.' }),
    );
    const store = useRolesStore();

    const devuelta = await store.actualizarPersona(PERSONA, { nombres: 'Ana' });

    expect(devuelta).toBeNull();
    expect(store.error).toBe('La persona tiene un perfil vigente.');
    expect(store.guardando).toBe(false);
  });

  it('CA-17: cargarCursos guarda el catálogo de cursos', async () => {
    const cursos = [{ id: 'c1', nombre: 'Matemática', codigo: 'MAT' }];
    vi.mocked(usuariosService.listarCursos).mockResolvedValue(cursos);
    const store = useRolesStore();

    await store.cargarCursos();

    expect(store.cursos).toEqual(cursos);
    expect(store.error).toBeNull();
  });

  it('CA-17: si cargarCursos falla, guarda el mensaje y deja los cursos como estaban', async () => {
    vi.mocked(usuariosService.listarCursos).mockRejectedValue(new Error('sin conexión'));
    const store = useRolesStore();

    await store.cargarCursos();

    expect(store.cursos).toEqual([]);
    expect(store.error).toBeTruthy();
  });

  it('CA-20: textoDeMotivo da una frase distinta, en «usted», por cada uno de los ocho motivos', () => {
    const motivos: MotivoRol[] = [
      'ESTUDIANTE_EXCLUSIVO',
      'TUTOR_GESTIONADO_POR_TUTORIA',
      'DOCENTE_ES_TUTOR',
      'APODERADO_UNICO_DE_ESTUDIANTES',
      'DOCENTE_CON_CLASES_ASIGNADAS',
      'AUTOQUITAR_ADMINISTRADOR',
      'ULTIMO_ADMINISTRADOR',
      'SIN_ROLES',
    ];
    const store = useRolesStore();

    const textos = motivos.map((motivo) => store.textoDeMotivo(motivo, 2));

    expect(new Set(textos).size).toBe(8);
    expect(textos.every((texto) => texto.length > 0)).toBe(true);
    expect(store.textoDeMotivo('AUTOQUITAR_ADMINISTRADOR')).toBe(
      'No puede quitarse su propio rol de Administrador.',
    );
  });

  it('CA-20: textoDeMotivo de la tutoría pide liberarla antes de quitar el rol', () => {
    expect(useRolesStore().textoDeMotivo('DOCENTE_ES_TUTOR')).toBe(
      'Es tutor de una sección. Libere la tutoría antes de quitarle el rol.',
    );
  });

  it('CA-20: textoDeMotivo del apoderado único usa la cantidad en singular y en plural', () => {
    const store = useRolesStore();

    expect(store.textoDeMotivo('APODERADO_UNICO_DE_ESTUDIANTES', 1)).toBe(
      'Es el único apoderado de 1 estudiante. Vincule otro apoderado desde Matrícula antes de quitarle el rol.',
    );
    expect(store.textoDeMotivo('APODERADO_UNICO_DE_ESTUDIANTES', 3)).toBe(
      'Es el único apoderado de 3 estudiantes. Vincule otro apoderado desde Matrícula antes de quitarle el rol.',
    );
  });

  it('CA-20: textoDeMotivo de las clases asignadas usa la cantidad en singular y en plural', () => {
    const store = useRolesStore();

    expect(store.textoDeMotivo('DOCENTE_CON_CLASES_ASIGNADAS', 1)).toBe(
      'Tiene 1 clase asignada en horarios vigentes. Libérela antes de quitarle el rol.',
    );
    expect(store.textoDeMotivo('DOCENTE_CON_CLASES_ASIGNADAS', 4)).toBe(
      'Tiene 4 clases asignadas en horarios vigentes. Libérelas antes de quitarle el rol.',
    );
  });

  it('CA-20: sin cantidad, textoDeMotivo da una frase sin número en lugar de «undefined»', () => {
    const store = useRolesStore();

    for (const motivo of [
      'APODERADO_UNICO_DE_ESTUDIANTES',
      'DOCENTE_CON_CLASES_ASIGNADAS',
    ] as const) {
      expect(store.textoDeMotivo(motivo)).not.toMatch(/undefined|null|NaN/);
      expect(store.textoDeMotivo(motivo, null)).toBe(store.textoDeMotivo(motivo));
    }
  });
});
