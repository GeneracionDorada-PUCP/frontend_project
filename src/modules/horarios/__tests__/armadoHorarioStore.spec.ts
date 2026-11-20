import { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { estructuraEscolarService } from '@/modules/estructura-escolar/services/estructuraEscolarService';
import type { AnioEscolar } from '@/modules/estructura-escolar/types/EstructuraEscolar';
import { armadoHorariosService } from '@/modules/horarios/services/armadoHorariosService';
import { useArmadoHorarioStore } from '@/modules/horarios/stores/armadoHorarioStore';
import type { VistaHorario } from '@/modules/horarios/types/Horario';

vi.mock('@/modules/estructura-escolar/services/estructuraEscolarService');
vi.mock('@/modules/horarios/services/armadoHorariosService');

const configuracion = { headers: {} } as InternalAxiosRequestConfig;

function errorApi(status: number, codigo: string): AxiosError {
  return new AxiosError('fallo', AxiosError.ERR_BAD_REQUEST, configuracion, null, {
    status,
    statusText: '',
    headers: {},
    config: configuracion,
    data: { statusCode: status, message: 'Mensaje del servidor', codigo },
  });
}

function anio(id: string, numero: number, activo: AnioEscolar['activo']): AnioEscolar {
  return { id, anio: numero, activo };
}

function vistaDe(parcial: Partial<VistaHorario> = {}): VistaHorario {
  return {
    seccion: {
      id: 'sec1',
      nombre: 'A',
      gradoId: 'g1',
      gradoNombre: '1.° de Secundaria',
      anioEscolarId: 'a1',
      estadoAnio: 'POR_ABRIR',
      aforo: 30,
    },
    existe: true,
    estado: 'BORRADOR',
    aprobadoPorId: null,
    fechaAprobacion: null,
    matriz: { filas: [] },
    cursos: [
      {
        componenteId: 'mate',
        nombre: 'Matemática',
        horasRequeridas: 4,
        horasAsignadas: 2,
        docenteId: 'd1',
        estado: 'INCOMPLETO',
      },
      {
        componenteId: 'arte',
        nombre: 'Arte',
        horasRequeridas: 2,
        horasAsignadas: 2,
        docenteId: null,
        estado: 'COMPLETO',
      },
    ],
    docentes: [{ id: 'd1', nombre: 'Rosa Quispe' }],
    advertencias: [],
    completo: false,
    ...parcial,
  };
}

describe('useArmadoHorarioStore', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.resetAllMocks();
  });

  describe('secciones en memoria', () => {
    function fila(
      id: string,
      nombre: string,
      estadoHorario: 'BORRADOR' | 'PUBLICADO' | null,
      extra: { anioId?: string; gradoId?: string } = {},
    ) {
      return {
        seccion: {
          id,
          nombre,
          gradoId: extra.gradoId ?? 'g1',
          gradoNombre: '1.° de Secundaria',
          anioEscolarId: extra.anioId ?? 'a1',
          estadoAnio: 'POR_ABRIR' as const,
          aforo: 30,
        },
        estadoHorario,
      };
    }

    const ids = (lista: { seccion: { id: string } }[]) => lista.map((f) => f.seccion.id);

    /** El servidor entrega las secciones por año: este doble responde según el año pedido. */
    function prepararCatalogos() {
      vi.mocked(estructuraEscolarService.listarAniosEscolares).mockResolvedValue([
        anio('a1', 2026, 'ACTIVO'),
        anio('a0', 2025, 'CERRADO'),
      ]);
      vi.mocked(estructuraEscolarService.listarGradosVigentes).mockResolvedValue([
        { id: 'g1', nombre: '1.°', vigente: true },
        { id: 'g2', nombre: '2.°', vigente: true },
      ]);
      vi.mocked(armadoHorariosService.listarSecciones).mockImplementation(async (anioId) =>
        anioId === 'a1'
          ? [
              fila('s1', 'A', null),
              fila('s2', 'B', 'BORRADOR'),
              fila('s3', 'A', 'PUBLICADO', { gradoId: 'g2' }),
            ]
          : [fila('s0', 'A', 'PUBLICADO', { anioId: 'a0' })],
      );
    }

    it('al inicializar pide los años, los grados y solo las secciones del año elegido', async () => {
      prepararCatalogos();
      const store = useArmadoHorarioStore();

      await store.inicializar();

      expect(store.anios.map((a) => a.id)).toEqual(['a1', 'a0']);
      expect(store.grados).toHaveLength(2);
      expect(armadoHorariosService.listarSecciones).toHaveBeenCalledTimes(1);
      expect(armadoHorariosService.listarSecciones).toHaveBeenCalledWith('a1');
      expect(store.cargandoSecciones).toBe(false);
    });

    it('arranca en el año activo y lista sus secciones', async () => {
      prepararCatalogos();
      const store = useArmadoHorarioStore();

      await store.inicializar();

      expect(store.anioSeleccionadoId).toBe('a1');
      expect(ids(store.resultados)).toEqual(['s1', 's2', 's3']);
    });

    it('sin año activo arranca sin nada elegido', async () => {
      prepararCatalogos();
      vi.mocked(estructuraEscolarService.listarAniosEscolares).mockResolvedValue([
        anio('a1', 2026, 'POR_ABRIR'),
      ]);
      const store = useArmadoHorarioStore();

      await store.inicializar();

      expect(store.anioSeleccionadoId).toBeNull();
      expect(store.resultados).toEqual([]);
    });

    it('con un año indicado (al volver desde un horario) lo deja elegido', async () => {
      prepararCatalogos();
      const store = useArmadoHorarioStore();

      await store.inicializar('a0');

      expect(store.anioSeleccionadoId).toBe('a0');
      expect(ids(store.resultados)).toEqual(['s0']);
      expect(armadoHorariosService.listarSecciones).toHaveBeenCalledTimes(1);
      expect(armadoHorariosService.listarSecciones).toHaveBeenCalledWith('a0');
    });

    it('un año indicado que no existe se ignora y no vuelve a elegir si ya había uno', async () => {
      prepararCatalogos();
      const store = useArmadoHorarioStore();
      await store.inicializar('no-existe');
      expect(store.anioSeleccionadoId).toBe('a1');

      await store.inicializar('a0');

      expect(store.anioSeleccionadoId).toBe('a1');
    });

    it('si ya está todo en memoria no vuelve a pedir nada', async () => {
      prepararCatalogos();
      const store = useArmadoHorarioStore();
      await store.inicializar();

      await store.inicializar();

      expect(estructuraEscolarService.listarAniosEscolares).toHaveBeenCalledTimes(1);
      expect(estructuraEscolarService.listarGradosVigentes).toHaveBeenCalledTimes(1);
      expect(armadoHorariosService.listarSecciones).toHaveBeenCalledTimes(1);
    });

    it('elegir un año nuevo pide solo ese año; volver a uno ya visto es instantáneo', async () => {
      prepararCatalogos();
      const store = useArmadoHorarioStore();
      await store.inicializar();
      vi.mocked(armadoHorariosService.listarSecciones).mockClear();

      await store.seleccionarAnio('a0');
      expect(armadoHorariosService.listarSecciones).toHaveBeenCalledTimes(1);
      expect(armadoHorariosService.listarSecciones).toHaveBeenCalledWith('a0');
      expect(ids(store.resultados)).toEqual(['s0']);

      await store.seleccionarAnio('a1');
      expect(armadoHorariosService.listarSecciones).toHaveBeenCalledTimes(1);
      expect(ids(store.resultados)).toEqual(['s1', 's2', 's3']);
    });

    it('los filtros de grado, sección y estado se aplican en memoria, sin pedir nada al servidor', async () => {
      prepararCatalogos();
      const store = useArmadoHorarioStore();
      await store.inicializar();
      vi.mocked(armadoHorariosService.listarSecciones).mockClear();

      store.seleccionarGrado('g2');
      expect(ids(store.resultados)).toEqual(['s3']);
      store.seleccionarGrado(null);
      store.seleccionarEstado('BORRADOR');
      expect(ids(store.resultados)).toEqual(['s2']);
      store.seleccionarEstado('SIN_HORARIO');
      expect(ids(store.resultados)).toEqual(['s1']);

      expect(armadoHorariosService.listarSecciones).not.toHaveBeenCalled();
    });

    it('el selector ofrece cada nombre de sección una sola vez y filtra en todos los grados', async () => {
      prepararCatalogos();
      const store = useArmadoHorarioStore();
      await store.inicializar();

      expect(store.nombresSecciones).toEqual(['A', 'B']);

      store.seleccionarSeccion('A');
      expect(ids(store.resultados)).toEqual(['s1', 's3']);

      store.seleccionarGrado('g2');
      expect(store.nombresSecciones).toEqual(['A']);
    });

    it('cambiar el año o el grado deja sin efecto la sección elegida', async () => {
      prepararCatalogos();
      const store = useArmadoHorarioStore();
      await store.inicializar();
      store.seleccionarSeccion('B');

      store.seleccionarGrado('g1');
      expect(store.seccionFiltroNombre).toBeNull();

      store.seleccionarSeccion('B');
      await store.seleccionarAnio('a0');
      expect(store.seccionFiltroNombre).toBeNull();
    });

    it('marca que está cargando solo la primera vez, mientras espera la respuesta', async () => {
      prepararCatalogos();
      let responder: (filas: ReturnType<typeof fila>[]) => void = () => undefined;
      vi.mocked(armadoHorariosService.listarSecciones).mockReturnValue(
        new Promise((resolver) => {
          responder = resolver;
        }),
      );
      const store = useArmadoHorarioStore();

      const carga = store.inicializar();
      await vi.waitFor(() => expect(store.cargandoSecciones).toBe(true));
      responder([]);
      await carga;
      expect(store.cargandoSecciones).toBe(false);

      const otra = store.actualizar({ silencioso: true });
      expect(store.cargandoSecciones).toBe(false);
      await otra;
    });

    it('una carga atrasada no pisa a la más reciente', async () => {
      prepararCatalogos();
      const store = useArmadoHorarioStore();
      await store.inicializar();
      let terminarLenta: (filas: ReturnType<typeof fila>[]) => void = () => undefined;
      vi.mocked(armadoHorariosService.listarSecciones).mockReturnValueOnce(
        new Promise((resolver) => {
          terminarLenta = resolver;
        }),
      );
      const lenta = store.actualizar({ silencioso: true });
      await vi.waitFor(() => expect(armadoHorariosService.listarSecciones).toHaveBeenCalled());
      vi.mocked(armadoHorariosService.listarSecciones).mockImplementation(async (anioId) =>
        anioId === 'a1' ? [fila('nueva', 'Z', null)] : [],
      );

      await store.actualizar({ silencioso: true });
      terminarLenta([fila('vieja', 'Y', null)]);
      await lenta;

      expect(store.resultados.map((f) => f.seccion.id)).toEqual(['nueva']);
    });

    it('si falla la carga se conservan las secciones que había y se propaga el error', async () => {
      prepararCatalogos();
      const store = useArmadoHorarioStore();
      await store.inicializar();
      vi.mocked(armadoHorariosService.listarSecciones).mockRejectedValue(new Error('sin red'));

      await expect(store.actualizar()).rejects.toThrow('sin red');

      expect(ids(store.resultados)).toEqual(['s1', 's2', 's3']);
    });

    it('abrir un horario marca los estados como desactualizados y cargar las secciones lo desmarca', async () => {
      prepararCatalogos();
      vi.mocked(armadoHorariosService.obtener).mockResolvedValue(vistaDe());
      const store = useArmadoHorarioStore();
      await store.inicializar();
      expect(store.resultadosDesactualizados).toBe(false);

      await store.abrirHorario('s1');
      expect(store.resultadosDesactualizados).toBe(true);

      await store.actualizarResultados();
      expect(store.resultadosDesactualizados).toBe(false);
    });

    it('actualizarResultados no pide nada mientras los estados no puedan haber cambiado', async () => {
      prepararCatalogos();
      const store = useArmadoHorarioStore();
      await store.inicializar();
      vi.mocked(armadoHorariosService.listarSecciones).mockClear();

      await store.actualizarResultados();

      expect(armadoHorariosService.listarSecciones).not.toHaveBeenCalled();
    });

    it('si falla actualizarResultados no lanza error, conserva lo que se ve y reintenta después', async () => {
      prepararCatalogos();
      vi.mocked(armadoHorariosService.obtener).mockResolvedValue(vistaDe());
      const store = useArmadoHorarioStore();
      await store.inicializar();
      await store.abrirHorario('s1');
      vi.mocked(armadoHorariosService.listarSecciones).mockRejectedValue(new Error('sin red'));

      await expect(store.actualizarResultados()).resolves.toBeUndefined();

      expect(ids(store.resultados)).toEqual(['s1', 's2', 's3']);
      expect(store.resultadosDesactualizados).toBe(true);
    });
  });

  describe('horario abierto', () => {
    it('un horario en borrador de un año abierto es editable', async () => {
      vi.mocked(armadoHorariosService.obtener).mockResolvedValue(vistaDe());
      const store = useArmadoHorarioStore();

      await store.abrirHorario('sec1');

      expect(store.editable).toBe(true);
      expect(store.esAprobado).toBe(false);
    });

    it('un horario aprobado no es editable', async () => {
      vi.mocked(armadoHorariosService.obtener).mockResolvedValue(vistaDe({ estado: 'PUBLICADO' }));
      const store = useArmadoHorarioStore();

      await store.abrirHorario('sec1');

      expect(store.editable).toBe(false);
      expect(store.esAprobado).toBe(true);
    });

    it('un año cerrado no permite editar aunque esté en borrador', async () => {
      const base = vistaDe();
      vi.mocked(armadoHorariosService.obtener).mockResolvedValue(
        vistaDe({ seccion: { ...base.seccion, estadoAnio: 'CERRADO' } }),
      );
      const store = useArmadoHorarioStore();

      await store.abrirHorario('sec1');

      expect(store.editable).toBe(false);
      expect(store.anioCerrado).toBe(true);
    });

    it('solo se puede aprobar un horario editable y completo', async () => {
      const store = useArmadoHorarioStore();
      vi.mocked(armadoHorariosService.obtener).mockResolvedValue(vistaDe({ completo: false }));
      await store.abrirHorario('sec1');
      expect(store.puedeAprobar).toBe(false);

      vi.mocked(armadoHorariosService.obtener).mockResolvedValue(vistaDe({ completo: true }));
      await store.abrirHorario('sec1');
      expect(store.puedeAprobar).toBe(true);
    });

    it('un horario que no existe no es editable', async () => {
      vi.mocked(armadoHorariosService.obtener).mockResolvedValue(
        vistaDe({ existe: false, estado: null, matriz: null }),
      );
      const store = useArmadoHorarioStore();

      await store.abrirHorario('sec1');

      expect(store.editable).toBe(false);
      expect(store.filas).toEqual([]);
    });

    it('lista los cursos que aún no cumplen sus horas', async () => {
      vi.mocked(armadoHorariosService.obtener).mockResolvedValue(vistaDe());
      const store = useArmadoHorarioStore();

      await store.abrirHorario('sec1');

      expect(store.cursosPendientes.map((c) => c.nombre)).toEqual(['Matemática']);
    });

    it('traduce identificadores a nombres de curso y docente', async () => {
      vi.mocked(armadoHorariosService.obtener).mockResolvedValue(vistaDe());
      const store = useArmadoHorarioStore();
      await store.abrirHorario('sec1');

      expect(store.nombreCurso('mate')).toBe('Matemática');
      expect(store.nombreDocente('d1')).toBe('Rosa Quispe');
      expect(store.nombreDocente(null)).toBe('Sin docente');
    });
  });

  describe('cambios', () => {
    it('al colocar una clase se queda con el horario que devuelve el servidor', async () => {
      vi.mocked(armadoHorariosService.obtener).mockResolvedValue(vistaDe());
      const actualizado = vistaDe({ completo: true });
      vi.mocked(armadoHorariosService.colocarClase).mockResolvedValue(actualizado);
      const store = useArmadoHorarioStore();
      await store.abrirHorario('sec1');
      const dto = {
        componenteId: 'mate',
        docenteId: 'd1',
        dia: 'LUNES' as const,
        franjaIds: ['f1'],
      };

      await store.colocarClase(dto);

      expect(armadoHorariosService.colocarClase).toHaveBeenCalledWith('sec1', dto);
      expect(store.vista?.completo).toBe(true);
      expect(store.guardando).toBe(false);
    });

    it('envía a cada operación el id de la sección abierta', async () => {
      vi.mocked(armadoHorariosService.obtener).mockResolvedValue(vistaDe());
      vi.mocked(armadoHorariosService.liberarClase).mockResolvedValue(vistaDe());
      vi.mocked(armadoHorariosService.reasignarDocente).mockResolvedValue(vistaDe());
      vi.mocked(armadoHorariosService.aprobar).mockResolvedValue(vistaDe());
      vi.mocked(armadoHorariosService.reabrir).mockResolvedValue(vistaDe());
      const store = useArmadoHorarioStore();
      await store.abrirHorario('sec1');

      await store.liberarClase('MARTES', ['f2']);
      await store.reasignarDocente('mate', 'd2');
      await store.aprobar();
      await store.reabrir();

      expect(armadoHorariosService.liberarClase).toHaveBeenCalledWith('sec1', {
        dia: 'MARTES',
        franjaIds: ['f2'],
      });
      expect(armadoHorariosService.reasignarDocente).toHaveBeenCalledWith('sec1', 'mate', 'd2');
      expect(armadoHorariosService.aprobar).toHaveBeenCalledWith('sec1');
      expect(armadoHorariosService.reabrir).toHaveBeenCalledWith('sec1');
    });

    it('si otra persona modificó el horario, lo recarga y propaga el error', async () => {
      const antes = vistaDe();
      const masReciente = vistaDe({ completo: true });
      vi.mocked(armadoHorariosService.obtener)
        .mockResolvedValueOnce(antes)
        .mockResolvedValueOnce(masReciente);
      const error = errorApi(409, 'HORARIO_MODIFICADO');
      vi.mocked(armadoHorariosService.colocarClase).mockRejectedValue(error);
      const store = useArmadoHorarioStore();
      await store.abrirHorario('sec1');

      await expect(
        store.colocarClase({
          componenteId: 'mate',
          docenteId: 'd1',
          dia: 'LUNES',
          franjaIds: ['f1'],
        }),
      ).rejects.toBe(error);

      expect(store.vista?.completo).toBe(true);
      expect(store.guardando).toBe(false);
    });

    it('un cruce no recarga el horario: solo propaga el error', async () => {
      vi.mocked(armadoHorariosService.obtener).mockResolvedValue(vistaDe());
      vi.mocked(armadoHorariosService.colocarClase).mockRejectedValue(errorApi(409, 'CRUCE'));
      const store = useArmadoHorarioStore();
      await store.abrirHorario('sec1');

      await expect(
        store.colocarClase({
          componenteId: 'mate',
          docenteId: 'd1',
          dia: 'LUNES',
          franjaIds: ['f1'],
        }),
      ).rejects.toBeInstanceOf(AxiosError);

      expect(armadoHorariosService.obtener).toHaveBeenCalledTimes(1);
    });

    it('si la recarga también falla, se propaga el error original', async () => {
      vi.mocked(armadoHorariosService.obtener)
        .mockResolvedValueOnce(vistaDe())
        .mockRejectedValueOnce(new Error('sin red'));
      const error = errorApi(409, 'HORARIO_NO_EDITABLE');
      vi.mocked(armadoHorariosService.aprobar).mockRejectedValue(error);
      const store = useArmadoHorarioStore();
      await store.abrirHorario('sec1');

      await expect(store.aprobar()).rejects.toBe(error);
    });

    it('no se puede cambiar nada sin un horario abierto', async () => {
      const store = useArmadoHorarioStore();

      await expect(store.aprobar()).rejects.toThrow('No hay un horario abierto');
    });
  });

  it('consulta la disponibilidad con la sección abierta', async () => {
    vi.mocked(armadoHorariosService.obtener).mockResolvedValue(vistaDe());
    vi.mocked(armadoHorariosService.consultarDisponibilidad).mockResolvedValue({
      docenteFijoId: null,
      crucesSeccion: [],
      docentes: [],
    });
    const store = useArmadoHorarioStore();
    await store.abrirHorario('sec1');
    const consulta = { componenteId: 'mate', dia: 'LUNES' as const, franjaIds: ['f1'] };

    await store.consultarDisponibilidad(consulta);

    expect(armadoHorariosService.consultarDisponibilidad).toHaveBeenCalledWith('sec1', consulta);
  });

  it('consulta los docentes de un curso con la sección abierta', async () => {
    vi.mocked(armadoHorariosService.obtener).mockResolvedValue(vistaDe());
    vi.mocked(armadoHorariosService.consultarDocentesDeCurso).mockResolvedValue({
      docenteActualId: 'd1',
      docentes: [],
    });
    const store = useArmadoHorarioStore();
    await store.abrirHorario('sec1');

    await store.consultarDocentesDeCurso('mate');

    expect(armadoHorariosService.consultarDocentesDeCurso).toHaveBeenCalledWith('sec1', 'mate');
  });
});
