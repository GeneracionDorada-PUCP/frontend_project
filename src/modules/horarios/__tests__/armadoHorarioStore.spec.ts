import { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { estructuraEscolarService } from '@/modules/estructura-escolar/services/estructuraEscolarService';
import type { AnioEscolar } from '@/modules/estructura-escolar/types/EstructuraEscolar';
import { armadoHorariosService } from '@/modules/horarios/services/armadoHorariosService';
import {
  elegirAnioPorDefecto,
  useArmadoHorarioStore,
} from '@/modules/horarios/stores/armadoHorarioStore';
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
    completo: false,
    ...parcial,
  };
}

describe('elegirAnioPorDefecto', () => {
  it('prefiere el año por abrir, luego el activo y luego el más reciente', () => {
    const lista = [
      anio('a', 2025, 'CERRADO'),
      anio('b', 2026, 'ACTIVO'),
      anio('c', 2027, 'POR_ABRIR'),
    ];

    expect(elegirAnioPorDefecto(lista)?.id).toBe('c');
    expect(elegirAnioPorDefecto(lista.slice(0, 2))?.id).toBe('b');
    expect(elegirAnioPorDefecto(lista.slice(0, 1))?.id).toBe('a');
    expect(elegirAnioPorDefecto([])).toBeNull();
  });
});

describe('useArmadoHorarioStore', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.resetAllMocks();
  });

  describe('selector de secciones', () => {
    it('carga años y grados, elige un año y trae sus secciones', async () => {
      vi.mocked(estructuraEscolarService.listarAniosEscolares).mockResolvedValue([
        anio('a1', 2026, 'POR_ABRIR'),
        anio('a0', 2025, 'CERRADO'),
      ]);
      vi.mocked(estructuraEscolarService.listarGradosVigentes).mockResolvedValue([
        { id: 'g1', nombre: '1.°', vigente: true },
      ]);
      vi.mocked(armadoHorariosService.listarSecciones).mockResolvedValue([]);
      const store = useArmadoHorarioStore();

      await store.inicializar();

      expect(store.anioSeleccionadoId).toBe('a1');
      expect(store.grados).toHaveLength(1);
      expect(armadoHorariosService.listarSecciones).toHaveBeenCalledWith('a1', undefined);
      expect(store.cargando).toBe(false);
    });

    it('respeta el año preferido si existe', async () => {
      vi.mocked(estructuraEscolarService.listarAniosEscolares).mockResolvedValue([
        anio('a1', 2026, 'POR_ABRIR'),
        anio('a0', 2025, 'CERRADO'),
      ]);
      vi.mocked(estructuraEscolarService.listarGradosVigentes).mockResolvedValue([]);
      vi.mocked(armadoHorariosService.listarSecciones).mockResolvedValue([]);
      const store = useArmadoHorarioStore();

      await store.inicializar('a0');

      expect(store.anioSeleccionadoId).toBe('a0');
    });

    it('al filtrar por grado vuelve a pedir las secciones con ese grado', async () => {
      vi.mocked(estructuraEscolarService.listarAniosEscolares).mockResolvedValue([
        anio('a1', 2026, 'POR_ABRIR'),
      ]);
      vi.mocked(estructuraEscolarService.listarGradosVigentes).mockResolvedValue([]);
      vi.mocked(armadoHorariosService.listarSecciones).mockResolvedValue([]);
      const store = useArmadoHorarioStore();
      await store.inicializar();

      await store.seleccionarGrado('g2');

      expect(armadoHorariosService.listarSecciones).toHaveBeenLastCalledWith('a1', 'g2');
    });

    it('sin años no pide secciones', async () => {
      vi.mocked(estructuraEscolarService.listarAniosEscolares).mockResolvedValue([]);
      vi.mocked(estructuraEscolarService.listarGradosVigentes).mockResolvedValue([]);
      const store = useArmadoHorarioStore();

      await store.inicializar();

      expect(armadoHorariosService.listarSecciones).not.toHaveBeenCalled();
      expect(store.secciones).toEqual([]);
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
