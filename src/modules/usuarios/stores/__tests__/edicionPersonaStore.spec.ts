import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { usuariosService } from '../../services/usuariosService';
import {
  cambiosDePersonaSinPerfil,
  useEdicionPersonaStore,
  type DatosEdicion,
} from '../edicionPersonaStore';
import { vinculosDeApoderados, vinculosDeEstudiantes } from '../../utils/vinculos';
import { useRolesStore } from '../rolesStore';

vi.mock('../../services/usuariosService', () => ({
  usuariosService: {
    obtenerDocente: vi.fn<(id: string) => Promise<unknown>>(),
    obtenerEstudiante: vi.fn<(id: string) => Promise<unknown>>(),
    obtenerApoderado: vi.fn<(id: string) => Promise<unknown>>(),
    actualizarDocente: vi.fn<(id: string, payload: unknown) => Promise<unknown>>(),
    actualizarEstudiante: vi.fn<(id: string, payload: unknown) => Promise<unknown>>(),
    actualizarApoderado: vi.fn<(id: string, payload: unknown) => Promise<unknown>>(),
    actualizarPersona: vi.fn<(personaId: string, payload: unknown) => Promise<unknown>>(),
    listarAdministrativos: vi.fn<(filtro?: unknown) => Promise<unknown>>(),
    generarCredencialesPersona: vi.fn<(payload: unknown) => Promise<unknown>>(),
    obtenerApoderadosDeEstudiante: vi.fn<(id: string) => Promise<unknown>>(),
    obtenerEstudiantesDeApoderado: vi.fn<(id: string) => Promise<unknown>>(),
    reemplazarApoderadosDeEstudiante:
      vi.fn<(id: string, apoderados: unknown) => Promise<unknown>>(),
    reemplazarEstudiantesDeApoderado:
      vi.fn<(id: string, estudiantes: unknown) => Promise<unknown>>(),
  },
}));

const PERSONA = {
  id: 'per-1',
  nombres: 'Ana',
  apellidoPaterno: 'Quispe',
  apellidoMaterno: 'Rojas',
  dni: '12345678',
  fechaNacimiento: '1990-05-12T00:00:00.000Z',
  genero: 'Femenino',
  correo: 'ana@colegio.edu.pe',
  telefono: '987654321',
  direccion: 'Av. Los Pinos 123',
};

const DOCENTE = {
  id: 'doc-1',
  codigoDocente: 'D-001',
  fechaIngreso: '2020-03-01T00:00:00.000Z',
  activo: true,
  persona: PERSONA,
  componentesCurriculares: [{ id: 'cur-1', nombre: 'Matemática', codigo: 'MAT' }],
};

function datosAdministrativo(sobrescribir: Partial<DatosEdicion> = {}): DatosEdicion {
  return {
    tipo: 'administrativo',
    id: 'per-1',
    personaId: 'per-1',
    nombres: 'Ana',
    apellidoPaterno: 'Quispe',
    apellidoMaterno: 'Rojas',
    dni: '12345678',
    fechaNacimiento: '1990-05-12',
    genero: 'Femenino',
    correo: 'ana@colegio.edu.pe',
    telefono: '987654321',
    direccion: 'Av. Los Pinos 123',
    codigoDocente: '',
    fechaIngreso: '',
    activo: true,
    cursosIds: [],
    codigoEstudiante: '',
    ...sobrescribir,
  };
}

describe('cambiosDePersonaSinPerfil', () => {
  it('envía solo lo que cambió', () => {
    const original = datosAdministrativo();

    const cambios = cambiosDePersonaSinPerfil(original, { ...original, nombres: ' Lucía ' });

    expect(cambios).toEqual({ nombres: 'Lucía' });
  });

  it('envía el DNI nuevo cuando cambia', () => {
    const original = datosAdministrativo();

    const cambios = cambiosDePersonaSinPerfil(original, { ...original, dni: '87654321' });

    expect(cambios).toEqual({ dni: '87654321' });
  });

  it('CA-38: envía el correo de acceso nuevo cuando cambia, sin importar mayúsculas del anterior', () => {
    const original = datosAdministrativo();

    expect(
      cambiosDePersonaSinPerfil(original, { ...original, correo: ' nuevo@colegio.edu.pe ' }),
    ).toEqual({ correoAcceso: 'nuevo@colegio.edu.pe' });
    expect(
      cambiosDePersonaSinPerfil(original, { ...original, correo: 'ANA@colegio.edu.pe' }),
    ).toEqual({});
  });

  it('un texto opcional vaciado viaja como null para borrarlo', () => {
    const original = datosAdministrativo();

    const cambios = cambiosDePersonaSinPerfil(original, {
      ...original,
      apellidoMaterno: '',
      telefono: ' ',
      direccion: '',
    });

    expect(cambios).toEqual({ apellidoMaterno: null, telefono: null, direccion: null });
  });
});

describe('useEdicionPersonaStore', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.clearAllMocks();
  });

  it('carga a un docente con su código, fecha de ingreso y cursos', async () => {
    vi.mocked(usuariosService.obtenerDocente).mockResolvedValue(DOCENTE as never);
    const store = useEdicionPersonaStore();

    const cargado = await store.cargar('docente', 'doc-1');

    expect(cargado).toBe(true);
    expect(store.datos).toMatchObject({
      tipo: 'docente',
      id: 'doc-1',
      personaId: 'per-1',
      dni: '12345678',
      fechaNacimiento: '1990-05-12',
      codigoDocente: 'D-001',
      fechaIngreso: '2020-03-01',
      cursosIds: ['cur-1'],
    });
  });

  it('carga a una persona sin perfil desde la lista de administrativos', async () => {
    vi.mocked(usuariosService.listarAdministrativos).mockResolvedValue({
      items: [
        {
          personaId: 'per-9',
          cuentaId: 'c-9',
          nombres: 'Rosa',
          apellidoPaterno: 'Díaz',
          apellidoMaterno: null,
          dni: '40000009',
          correoAcceso: 'rosa@colegio.edu.pe',
          estadoCuenta: 'ACTIVA',
          roles: ['Administrador'],
          fechaNacimiento: '1985-05-12',
          genero: 'Femenino',
          telefono: null,
          direccion: null,
        },
      ],
      resumen: { directores: 1, administradores: 1 },
    } as never);
    const store = useEdicionPersonaStore();

    const cargado = await store.cargar('administrativo', 'per-9');

    expect(cargado).toBe(true);
    expect(store.datos).toMatchObject({
      tipo: 'administrativo',
      personaId: 'per-9',
      correo: 'rosa@colegio.edu.pe',
      apellidoMaterno: '',
    });
  });

  it('si la persona sin perfil ya no está en la lista, falla con mensaje y sin datos', async () => {
    vi.mocked(usuariosService.listarAdministrativos).mockResolvedValue({
      items: [],
      resumen: { directores: 0, administradores: 0 },
    } as never);
    const store = useEdicionPersonaStore();

    const cargado = await store.cargar('administrativo', 'per-9');

    expect(cargado).toBe(false);
    expect(store.datos).toBeNull();
    expect(store.mensaje).toBeTruthy();
  });

  it('guarda a un administrativo con solo los cambios, incluido el DNI', async () => {
    vi.mocked(usuariosService.actualizarPersona).mockResolvedValue({
      personaId: 'per-1',
      nombres: 'Ana',
      apellidoPaterno: 'Quispe',
      apellidoMaterno: 'Rojas',
      dni: '87654321',
      fechaNacimiento: '1990-05-12',
      genero: 'Femenino',
      telefono: '987654321',
      direccion: 'Av. Los Pinos 123',
    } as never);
    const store = useEdicionPersonaStore();
    store.datos = datosAdministrativo();

    const resultado = await store.guardar(datosAdministrativo({ dni: '87654321' }));

    expect(usuariosService.actualizarPersona).toHaveBeenCalledWith('per-1', { dni: '87654321' });
    expect(resultado).toEqual({ cuentaGenerada: false, correoAcceso: null, cuentasPendientes: [] });
  });

  it('un 409 por DNI repetido deja el mensaje del servidor y devuelve null', async () => {
    const store = useEdicionPersonaStore();
    store.datos = datosAdministrativo();
    vi.spyOn(useRolesStore(), 'actualizarPersona').mockResolvedValue(null);
    useRolesStore().error = 'Ya existe otra persona registrada con ese DNI';

    const resultado = await store.guardar(datosAdministrativo({ dni: '87654321' }));

    expect(resultado).toBeNull();
    expect(store.mensaje).toContain('Ya existe otra persona registrada con ese DNI');
  });

  it('guarda a un docente con el DNI y sus cursos', async () => {
    vi.mocked(usuariosService.actualizarDocente).mockResolvedValue(DOCENTE as never);
    const store = useEdicionPersonaStore();
    store.datos = datosAdministrativo({ tipo: 'docente', id: 'doc-1', codigoDocente: 'D-001' });

    await store.guardar(
      datosAdministrativo({
        tipo: 'docente',
        id: 'doc-1',
        dni: '87654321',
        codigoDocente: 'D-001',
        cursosIds: ['cur-1', 'cur-2'],
      }),
    );

    expect(usuariosService.actualizarDocente).toHaveBeenCalledWith(
      'doc-1',
      expect.objectContaining({
        dni: '87654321',
        codigoDocente: 'D-001',
        componentesCurricularesIds: ['cur-1', 'cur-2'],
      }),
    );
  });

  it('CA-38: guardar sin tocar el correo no lo reenvía, para no pisar el usuario de inicio de sesión', async () => {
    vi.mocked(usuariosService.actualizarDocente).mockResolvedValue(DOCENTE as never);
    vi.mocked(usuariosService.actualizarApoderado).mockResolvedValue({} as never);
    const store = useEdicionPersonaStore();
    store.datos = datosAdministrativo({ tipo: 'docente', id: 'doc-1' });

    await store.guardar(datosAdministrativo({ tipo: 'docente', id: 'doc-1', telefono: '999' }));
    store.datos = datosAdministrativo({ tipo: 'apoderado', id: 'apo-1' });
    await store.guardar(datosAdministrativo({ tipo: 'apoderado', id: 'apo-1', telefono: '999' }));

    const docente = vi.mocked(usuariosService.actualizarDocente).mock.calls[0]![1] as {
      correo?: string;
    };
    const apoderado = vi.mocked(usuariosService.actualizarApoderado).mock.calls[0]![1] as {
      correo?: string;
    };
    expect(docente.correo).toBeUndefined();
    expect(apoderado.correo).toBeUndefined();
  });

  it('CA-38: si el correo cambió sí lo envía, sin espacios', async () => {
    vi.mocked(usuariosService.actualizarDocente).mockResolvedValue(DOCENTE as never);
    const store = useEdicionPersonaStore();
    store.datos = datosAdministrativo({ tipo: 'docente', id: 'doc-1' });

    await store.guardar(
      datosAdministrativo({ tipo: 'docente', id: 'doc-1', correo: ' nuevo@colegio.edu.pe ' }),
    );

    expect(usuariosService.actualizarDocente).toHaveBeenCalledWith(
      'doc-1',
      expect.objectContaining({ correo: 'nuevo@colegio.edu.pe' }),
    );
  });

  it('al darle su primer correo a un docente genera la cuenta de acceso', async () => {
    vi.mocked(usuariosService.actualizarDocente).mockResolvedValue(DOCENTE as never);
    vi.mocked(usuariosService.generarCredencialesPersona).mockResolvedValue({
      correoAcceso: 'ana@colegio.edu.pe',
      contrasenaTemporal: 'x',
      cuentaUsuarioId: 'c-1',
    });
    const store = useEdicionPersonaStore();
    store.datos = datosAdministrativo({ tipo: 'docente', id: 'doc-1', correo: '' });

    const resultado = await store.guardar(
      datosAdministrativo({ tipo: 'docente', id: 'doc-1', correo: 'ana@colegio.edu.pe' }),
    );

    expect(usuariosService.generarCredencialesPersona).toHaveBeenCalledWith(
      expect.objectContaining({ personaId: 'per-1', rol: 'Docente' }),
    );
    expect(resultado).toEqual({
      cuentaGenerada: true,
      correoAcceso: 'ana@colegio.edu.pe',
      cuentasPendientes: [],
    });
  });

  it('un estudiante con correo nuevo no genera cuenta', async () => {
    vi.mocked(usuariosService.actualizarEstudiante).mockResolvedValue({} as never);
    const store = useEdicionPersonaStore();
    store.datos = datosAdministrativo({ tipo: 'estudiante', id: 'est-1', correo: '' });

    const resultado = await store.guardar(
      datosAdministrativo({ tipo: 'estudiante', id: 'est-1', correo: 'x@y.pe' }),
    );

    expect(usuariosService.generarCredencialesPersona).not.toHaveBeenCalled();
    expect(resultado?.cuentaGenerada).toBe(false);
  });

  describe('vínculos', () => {
    const apoderadoGuardado = {
      apoderadoId: 'apo-1',
      personaId: 'per-a',
      nombreCompleto: 'Marta Quispe Rojas',
      dni: '40123456',
      parentesco: 'MADRE' as const,
      esPrincipal: true,
      cantidadEstudiantes: 2,
    };
    const estudianteGuardado = {
      estudianteId: 'est-1',
      nombreCompleto: 'Luis Pérez Quispe',
      dni: '71234567',
      gradoActual: null,
      parentesco: 'MADRE' as const,
      esPrincipal: true,
      otrosApoderados: 0,
      apoderadoPrincipal: 'Marta Quispe',
    };

    it('V1: al cargar a un estudiante trae sus apoderados como renglones ya elegidos', async () => {
      vi.mocked(usuariosService.obtenerEstudiante).mockResolvedValue({
        id: 'est-1',
        codigoEstudiante: 'EST-1',
        persona: PERSONA,
      } as never);
      vi.mocked(usuariosService.obtenerApoderadosDeEstudiante).mockResolvedValue([
        apoderadoGuardado,
      ]);
      const store = useEdicionPersonaStore();

      await store.cargar('estudiante', 'est-1');

      expect(usuariosService.obtenerApoderadosDeEstudiante).toHaveBeenCalledWith('est-1');
      expect(store.vinculos).toHaveLength(1);
      expect(store.vinculos[0]).toMatchObject({
        existenteId: 'apo-1',
        parentesco: 'MADRE',
        principal: true,
      });
    });

    it('V2: al cargar a un apoderado trae sus estudiantes', async () => {
      vi.mocked(usuariosService.obtenerApoderado).mockResolvedValue({
        id: 'apo-1',
        persona: PERSONA,
      } as never);
      vi.mocked(usuariosService.obtenerEstudiantesDeApoderado).mockResolvedValue([
        estudianteGuardado,
      ]);
      const store = useEdicionPersonaStore();

      await store.cargar('apoderado', 'apo-1');

      expect(usuariosService.obtenerEstudiantesDeApoderado).toHaveBeenCalledWith('apo-1');
      expect(store.vinculos[0]).toMatchObject({ existenteId: 'est-1' });
    });

    it('V1: docentes y administrativos no cargan vínculos', async () => {
      vi.mocked(usuariosService.obtenerDocente).mockResolvedValue(DOCENTE as never);
      const store = useEdicionPersonaStore();

      await store.cargar('docente', 'doc-1');

      expect(store.vinculos).toEqual([]);
      expect(usuariosService.obtenerApoderadosDeEstudiante).not.toHaveBeenCalled();
    });

    it('V6: si no cambiaron los vínculos solo guarda los datos', async () => {
      vi.mocked(usuariosService.actualizarEstudiante).mockResolvedValue({} as never);
      const store = useEdicionPersonaStore();
      store.datos = datosAdministrativo({ tipo: 'estudiante', id: 'est-1' });
      store.vinculos = vinculosDeApoderados([apoderadoGuardado]);

      await store.guardar(datosAdministrativo({ tipo: 'estudiante', id: 'est-1' }), store.vinculos);

      expect(usuariosService.reemplazarApoderadosDeEstudiante).not.toHaveBeenCalled();
    });

    it('V6: si cambiaron los apoderados de un estudiante guarda los datos y luego reemplaza el conjunto', async () => {
      vi.mocked(usuariosService.actualizarEstudiante).mockResolvedValue({} as never);
      vi.mocked(usuariosService.reemplazarApoderadosDeEstudiante).mockResolvedValue({
        apoderadosNuevos: [],
        cuentasPendientes: ['luis@familia.pe'],
      });
      const store = useEdicionPersonaStore();
      store.datos = datosAdministrativo({ tipo: 'estudiante', id: 'est-1' });
      store.vinculos = vinculosDeApoderados([apoderadoGuardado]);
      const editados = vinculosDeApoderados([{ ...apoderadoGuardado, parentesco: 'TUTOR_LEGAL' }]);

      const resultado = await store.guardar(
        datosAdministrativo({ tipo: 'estudiante', id: 'est-1' }),
        editados,
      );

      expect(usuariosService.reemplazarApoderadosDeEstudiante).toHaveBeenCalledWith('est-1', [
        { apoderadoId: 'apo-1', parentesco: 'TUTOR_LEGAL', esPrincipal: true },
      ]);
      expect(resultado?.cuentasPendientes).toEqual(['luis@familia.pe']);
    });

    it('V6: si cambiaron los estudiantes de un apoderado reemplaza el conjunto', async () => {
      vi.mocked(usuariosService.actualizarApoderado).mockResolvedValue({} as never);
      vi.mocked(usuariosService.reemplazarEstudiantesDeApoderado).mockResolvedValue({
        estudiantesCreados: 0,
        estudiantesVinculados: 0,
        estudiantesQuitados: 1,
      });
      const store = useEdicionPersonaStore();
      store.datos = datosAdministrativo({ tipo: 'apoderado', id: 'apo-1' });
      store.vinculos = vinculosDeEstudiantes([
        estudianteGuardado,
        { ...estudianteGuardado, estudianteId: 'est-2', esPrincipal: false },
      ]);
      const editados = vinculosDeEstudiantes([estudianteGuardado]);

      await store.guardar(datosAdministrativo({ tipo: 'apoderado', id: 'apo-1' }), editados);

      expect(usuariosService.reemplazarEstudiantesDeApoderado).toHaveBeenCalledWith('apo-1', [
        { estudianteId: 'est-1', parentesco: 'MADRE', esPrincipal: true },
      ]);
    });

    it('V3: si el servidor rechaza el cambio de vínculos devuelve null con su mensaje', async () => {
      vi.mocked(usuariosService.actualizarEstudiante).mockResolvedValue({} as never);
      vi.mocked(usuariosService.reemplazarApoderadosDeEstudiante).mockRejectedValue({
        isAxiosError: true,
        response: {
          status: 422,
          data: { message: 'Quitar a Marta lo dejaría sin estudiantes a cargo' },
        },
      });
      const store = useEdicionPersonaStore();
      store.datos = datosAdministrativo({ tipo: 'estudiante', id: 'est-1' });
      store.vinculos = vinculosDeApoderados([apoderadoGuardado]);

      const resultado = await store.guardar(
        datosAdministrativo({ tipo: 'estudiante', id: 'est-1' }),
        [],
      );

      expect(resultado).toBeNull();
      expect(store.mensaje).toContain('Quitar a Marta lo dejaría sin estudiantes a cargo');
    });
  });
});
