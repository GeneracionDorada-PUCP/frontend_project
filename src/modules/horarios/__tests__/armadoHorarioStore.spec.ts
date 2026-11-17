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

  describe('búsqueda de secciones', () => {
    function fila(id: string, nombre: string, estadoHorario: 'BORRADOR' | 'PUBLICADO' | null) {
      return {
        seccion: {
          id,
          nombre,
          gradoId: 'g1',
          gradoNombre: '1.° de Secundaria',
          anioEscolarId: 'a1',
          estadoAnio: 'POR_ABRIR' as const,
          aforo: 30,
        },
        estadoHorario,
      };
    }

    function prepararCatalogos() {
      vi.mocked(estructuraEscolarService.listarAniosEscolares).mockResolvedValue([
        anio('a1', 2026, 'POR_ABRIR'),
        anio('a0', 2025, 'CERRADO'),
      ]);
      vi.mocked(estructuraEscolarService.listarGradosVigentes).mockResolvedValue([
        { id: 'g1', nombre: '1.°', vigente: true },
        { id: 'g2', nombre: '2.°', vigente: true },
      ]);
      vi.mocked(armadoHorariosService.listarSecciones).mockResolvedValue([
        fila('s1', 'A', null),
        fila('s2', 'B', 'BORRADOR'),
      ]);
    }

    it('carga años y grados y arranca sin nada elegido ni buscado', async () => {
      prepararCatalogos();
      const store = useArmadoHorarioStore();

      await store.inicializar();

      expect(store.anios.map((a) => a.id)).toEqual(['a1', 'a0']);
      expect(store.grados).toHaveLength(2);
      expect(store.anioSeleccionadoId).toBeNull();
      expect(store.buscado).toBe(false);
      expect(armadoHorariosService.listarSecciones).not.toHaveBeenCalled();
      expect(store.cargando).toBe(false);
    });

    it('si los años y grados ya están cargados no los vuelve a pedir', async () => {
      prepararCatalogos();
      const store = useArmadoHorarioStore();
      await store.inicializar();

      await store.inicializar();

      expect(estructuraEscolarService.listarAniosEscolares).toHaveBeenCalledTimes(1);
      expect(estructuraEscolarService.listarGradosVigentes).toHaveBeenCalledTimes(1);
    });

    it('con un año indicado (al volver desde un horario) lo deja elegido y busca', async () => {
      prepararCatalogos();
      const store = useArmadoHorarioStore();

      await store.inicializar('a0');

      expect(store.anioSeleccionadoId).toBe('a0');
      expect(store.buscado).toBe(true);
      expect(armadoHorariosService.listarSecciones).toHaveBeenCalledWith('a0', undefined);
    });

    it('un año indicado que no existe se ignora', async () => {
      prepararCatalogos();
      const store = useArmadoHorarioStore();

      await store.inicializar('inexistente');

      expect(store.anioSeleccionadoId).toBeNull();
      expect(store.buscado).toBe(false);
    });

    it('no vuelve a elegir el año indicado si ya había uno elegido', async () => {
      prepararCatalogos();
      const store = useArmadoHorarioStore();
      await store.inicializar();
      await store.seleccionarAnio('a1');

      await store.inicializar('a0');

      expect(store.anioSeleccionadoId).toBe('a1');
    });

    it('al elegir el año trae sus secciones para el selector y lista sus resultados', async () => {
      prepararCatalogos();
      const store = useArmadoHorarioStore();
      await store.inicializar();

      await store.seleccionarAnio('a1');

      expect(armadoHorariosService.listarSecciones).toHaveBeenLastCalledWith('a1', undefined);
      expect(store.secciones).toHaveLength(2);
      expect(store.buscado).toBe(true);
      expect(store.resultados).toHaveLength(2);
    });

    it('al elegir un grado pide las secciones de ese grado', async () => {
      prepararCatalogos();
      const store = useArmadoHorarioStore();
      await store.inicializar();
      await store.seleccionarAnio('a1');

      await store.seleccionarGrado('g2');

      expect(armadoHorariosService.listarSecciones).toHaveBeenLastCalledWith('a1', 'g2');
    });

    it('cambiar el año o el grado limpia la sección elegida y actualiza los resultados', async () => {
      prepararCatalogos();
      const store = useArmadoHorarioStore();
      await store.inicializar();
      await store.seleccionarAnio('a1');
      await store.seleccionarSeccion('s2');
      expect(store.resultados).toHaveLength(1);

      await store.seleccionarGrado('g1');

      expect(store.seccionFiltroId).toBeNull();
      expect(store.buscado).toBe(true);
      expect(store.resultados.map((r) => r.seccion.id)).toEqual(['s1', 's2']);
    });

    it('buscar solo con el año muestra todas las secciones', async () => {
      prepararCatalogos();
      const store = useArmadoHorarioStore();
      await store.inicializar();
      await store.seleccionarAnio('a1');

      const buscado = await store.buscar();

      expect(buscado).toBe(true);
      expect(store.buscado).toBe(true);
      expect(store.resultados.map((r) => r.seccion.id)).toEqual(['s1', 's2']);
    });

    it('buscar con una sección elegida muestra solo esa', async () => {
      prepararCatalogos();
      const store = useArmadoHorarioStore();
      await store.inicializar();
      await store.seleccionarAnio('a1');
      store.seleccionarSeccion('s2');

      await store.buscar();

      expect(store.resultados.map((r) => r.seccion.id)).toEqual(['s2']);
    });

    it('elegir otra sección después de buscar no cambia los resultados hasta buscar de nuevo', async () => {
      prepararCatalogos();
      const store = useArmadoHorarioStore();
      await store.inicializar();
      await store.seleccionarAnio('a1');
      await store.buscar();
      expect(store.resultados).toHaveLength(2);

      store.seleccionarSeccion('s1');

      expect(store.buscado).toBe(true);
      expect(store.resultados).toHaveLength(2);

      await store.buscar();

      expect(store.resultados.map((r) => r.seccion.id)).toEqual(['s1']);
    });

    it('marca que está cargando las secciones del selector mientras espera la respuesta', async () => {
      prepararCatalogos();
      const store = useArmadoHorarioStore();
      await store.inicializar();
      let responder: (filas: ReturnType<typeof fila>[]) => void = () => undefined;
      vi.mocked(armadoHorariosService.listarSecciones).mockReturnValue(
        new Promise((resolver) => {
          responder = resolver;
        }),
      );

      const cambio = store.seleccionarAnio('a1');
      expect(store.cargandoSecciones).toBe(true);
      responder([fila('s1', 'A', null)]);
      await cambio;

      expect(store.cargandoSecciones).toBe(false);
      expect(store.secciones).toHaveLength(1);
    });

    it('si se cambia de filtro antes de que responda el anterior, gana la última consulta', async () => {
      prepararCatalogos();
      const store = useArmadoHorarioStore();
      await store.inicializar();
      const respuestas: Array<(filas: ReturnType<typeof fila>[]) => void> = [];
      vi.mocked(armadoHorariosService.listarSecciones).mockImplementation(
        () => new Promise((resolver) => respuestas.push(resolver)),
      );

      // Cada cambio de filtro pide dos listas: las del selector de sección y las de los resultados
      const primero = store.seleccionarAnio('a1');
      const segundo = store.seleccionarGrado('g2');
      respuestas[2]?.([fila('s9', 'Z', null)]);
      respuestas[3]?.([fila('s9', 'Z', null)]);
      await segundo;
      expect(store.cargandoSecciones).toBe(false);

      respuestas[0]?.([fila('s1', 'A', null)]);
      respuestas[1]?.([fila('s1', 'A', null)]);
      await primero;

      expect(store.secciones.map((f) => f.seccion.id)).toEqual(['s9']);
      expect(store.resultados.map((f) => f.seccion.id)).toEqual(['s9']);
      expect(store.cargandoSecciones).toBe(false);
      expect(store.buscando).toBe(false);
    });

    it('marca que está buscando mientras espera la respuesta', async () => {
      prepararCatalogos();
      const store = useArmadoHorarioStore();
      await store.inicializar();
      await store.seleccionarAnio('a1');
      let responder: (filas: ReturnType<typeof fila>[]) => void = () => undefined;
      vi.mocked(armadoHorariosService.listarSecciones).mockReturnValue(
        new Promise((resolver) => {
          responder = resolver;
        }),
      );

      const busqueda = store.buscar();
      expect(store.buscando).toBe(true);
      responder([fila('s1', 'A', null)]);
      await busqueda;

      expect(store.buscando).toBe(false);
      expect(store.resultados).toHaveLength(1);
    });

    it('actualizar no consulta nada mientras los resultados no puedan haber cambiado', async () => {
      prepararCatalogos();
      const store = useArmadoHorarioStore();
      await store.inicializar();
      await store.seleccionarAnio('a1');
      await store.buscar();
      vi.mocked(armadoHorariosService.listarSecciones).mockClear();

      await store.actualizarResultados();

      expect(store.resultadosDesactualizados).toBe(false);
      expect(armadoHorariosService.listarSecciones).not.toHaveBeenCalled();
    });

    it('abrir un horario marca los resultados como desactualizados y buscar lo desmarca', async () => {
      prepararCatalogos();
      vi.mocked(armadoHorariosService.obtener).mockResolvedValue(vistaDe());
      const store = useArmadoHorarioStore();
      await store.inicializar();
      await store.seleccionarAnio('a1');
      await store.buscar();

      await store.abrirHorario('sec1');
      expect(store.resultadosDesactualizados).toBe(true);

      await store.buscar();
      expect(store.resultadosDesactualizados).toBe(false);
    });

    it('al actualizar usa los filtros de la última búsqueda', async () => {
      prepararCatalogos();
      vi.mocked(armadoHorariosService.obtener).mockResolvedValue(vistaDe());
      const store = useArmadoHorarioStore();
      await store.inicializar();
      await store.seleccionarAnio('a1');
      await store.seleccionarGrado('g1');
      await store.abrirHorario('sec1');
      vi.mocked(armadoHorariosService.listarSecciones).mockClear();

      await store.actualizarResultados();

      expect(armadoHorariosService.listarSecciones).toHaveBeenCalledWith('a1', 'g1');
      expect(store.resultadosDesactualizados).toBe(false);
    });

    it('actualizar en segundo plano no enciende el indicador de búsqueda', async () => {
      prepararCatalogos();
      vi.mocked(armadoHorariosService.obtener).mockResolvedValue(vistaDe());
      const store = useArmadoHorarioStore();
      await store.inicializar();
      await store.seleccionarAnio('a1');
      await store.buscar();
      await store.abrirHorario('sec1');
      let responder: (filas: ReturnType<typeof fila>[]) => void = () => undefined;
      vi.mocked(armadoHorariosService.listarSecciones).mockReturnValue(
        new Promise((resolver) => {
          responder = resolver;
        }),
      );

      const actualizacion = store.actualizarResultados();
      expect(store.buscando).toBe(false);
      responder([fila('s1', 'A', 'PUBLICADO')]);
      await actualizacion;

      expect(store.buscando).toBe(false);
      expect(store.resultados.map((f) => f.estadoHorario)).toEqual(['PUBLICADO']);
    });

    it('actualizar sin una búsqueda previa no consulta nada', async () => {
      prepararCatalogos();
      vi.mocked(armadoHorariosService.obtener).mockResolvedValue(vistaDe());
      const store = useArmadoHorarioStore();
      await store.inicializar();
      await store.abrirHorario('sec1');

      await store.actualizarResultados();

      expect(armadoHorariosService.listarSecciones).not.toHaveBeenCalled();
    });

    it('si la actualización falla conserva los resultados, no lanza error y se reintenta después', async () => {
      prepararCatalogos();
      vi.mocked(armadoHorariosService.obtener).mockResolvedValue(vistaDe());
      const store = useArmadoHorarioStore();
      await store.inicializar();
      await store.seleccionarAnio('a1');
      await store.buscar();
      await store.abrirHorario('sec1');
      vi.mocked(armadoHorariosService.listarSecciones).mockRejectedValue(new Error('sin red'));

      await expect(store.actualizarResultados()).resolves.toBeUndefined();

      expect(store.resultados).toHaveLength(2);
      expect(store.resultadosDesactualizados).toBe(true);
    });

    it('descarta una actualización que termina después de una búsqueda nueva', async () => {
      prepararCatalogos();
      vi.mocked(armadoHorariosService.obtener).mockResolvedValue(vistaDe());
      const store = useArmadoHorarioStore();
      await store.inicializar();
      await store.seleccionarAnio('a1');
      await store.buscar();
      await store.abrirHorario('sec1');
      let responderVieja: (filas: ReturnType<typeof fila>[]) => void = () => undefined;
      vi.mocked(armadoHorariosService.listarSecciones).mockReturnValueOnce(
        new Promise((resolver) => {
          responderVieja = resolver;
        }),
      );
      const actualizacion = store.actualizarResultados();
      vi.mocked(armadoHorariosService.listarSecciones).mockResolvedValueOnce([
        fila('s9', 'Z', 'BORRADOR'),
      ]);

      await store.buscar();
      responderVieja([fila('s1', 'A', 'PUBLICADO')]);
      await actualizacion;

      expect(store.resultados.map((f) => f.seccion.id)).toEqual(['s9']);
    });

    it('si falla una búsqueda posterior se conservan los resultados anteriores', async () => {
      prepararCatalogos();
      const store = useArmadoHorarioStore();
      await store.inicializar();
      await store.seleccionarAnio('a1');
      await store.buscar();
      vi.mocked(armadoHorariosService.listarSecciones).mockRejectedValue(new Error('sin red'));

      await expect(store.buscar()).rejects.toThrow('sin red');

      expect(store.resultados).toHaveLength(2);
      expect(store.buscando).toBe(false);
    });

    it('buscar vuelve a pedir las secciones para mostrar los estados al día', async () => {
      prepararCatalogos();
      const store = useArmadoHorarioStore();
      await store.inicializar();
      await store.seleccionarAnio('a1');
      vi.mocked(armadoHorariosService.listarSecciones).mockClear();

      await store.buscar();

      expect(armadoHorariosService.listarSecciones).toHaveBeenCalledTimes(1);
    });

    it('sin año no se puede buscar', async () => {
      prepararCatalogos();
      const store = useArmadoHorarioStore();
      await store.inicializar();

      const buscado = await store.buscar();

      expect(buscado).toBe(false);
      expect(store.buscado).toBe(false);
      expect(armadoHorariosService.listarSecciones).not.toHaveBeenCalled();
    });

    it('si falla la búsqueda no queda marcada como hecha y se propaga el error', async () => {
      prepararCatalogos();
      const store = useArmadoHorarioStore();
      await store.inicializar();
      store.anioSeleccionadoId = 'a1';
      vi.mocked(armadoHorariosService.listarSecciones).mockRejectedValue(new Error('sin red'));

      await expect(store.buscar()).rejects.toThrow('sin red');

      expect(store.buscado).toBe(false);
      expect(store.cargando).toBe(false);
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
