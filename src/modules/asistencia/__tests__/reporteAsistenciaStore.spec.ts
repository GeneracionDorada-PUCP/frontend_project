import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { asistenciaService } from '@/modules/asistencia/services/asistenciaService';
import { useReporteAsistenciaStore } from '@/modules/asistencia/stores/reporteAsistenciaStore';
import {
  ID_PERIODO_ANIO,
  type ArchivoReporte,
  type PeriodoDelReporte,
  type ReporteDeAsistencia,
} from '@/modules/asistencia/types/Asistencia';

vi.mock('@/modules/asistencia/services/asistenciaService');

/** Promesa que se resuelve o rechaza cuando el test lo decide, para controlar el orden de llegada. */
function diferida<T>() {
  let resolver!: (valor: T) => void;
  let rechazar!: (error: unknown) => void;
  const promesa = new Promise<T>((res, rej) => {
    resolver = res;
    rechazar = rej;
  });
  return { promesa, resolver, rechazar };
}

function periodo(orden: number): PeriodoDelReporte {
  return { id: `p${orden}`, orden, inicio: '2026-09-01', fin: '2026-12-18', seleccionable: true };
}

function reporte(periodoReportado: PeriodoDelReporte | null): ReporteDeAsistencia {
  return {
    seccion: { id: 's1', nombre: 'A', grado: '3ro' },
    periodos: [periodo(1), periodo(2)],
    periodo: periodoReportado,
    fechaCorte: periodoReportado ? '2026-10-29' : null,
    resumen: {
      totalInasistencias: 0,
      inasistenciasSinJustificar: 0,
      totalTardanzas: 0,
      tardanzasSinJustificar: 0,
      incidencias: 0,
      justificadas: 0,
      porcentajeJustificadas: null,
    },
    alumnos: [],
  };
}

describe('useReporteAsistenciaStore', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.resetAllMocks();
  });

  it('empieza sin reporte, sin periodo elegido y sin datos', () => {
    const store = useReporteAsistenciaStore();

    expect(store.reporte).toBeNull();
    expect(store.periodoElegidoId).toBeNull();
    expect(store.hayDatos).toBe(false);
    expect(store.cargando).toBe(false);
    expect(store.exportando).toBe(false);
  });

  describe('cargar', () => {
    it('pide el reporte, lo guarda y activa y desactiva cargando', async () => {
      const respuesta = diferida<ReporteDeAsistencia>();
      vi.mocked(asistenciaService.obtenerReporte).mockReturnValueOnce(respuesta.promesa);
      const store = useReporteAsistenciaStore();

      const carga = store.cargar('p2');
      expect(store.cargando).toBe(true);
      respuesta.resolver(reporte(periodo(2)));
      await carga;

      expect(asistenciaService.obtenerReporte).toHaveBeenCalledWith('p2');
      expect(store.reporte?.periodo?.id).toBe('p2');
      expect(store.periodoElegidoId).toBe('p2');
      expect(store.hayDatos).toBe(true);
      expect(store.cargando).toBe(false);
    });

    it('sin periodo pide el reporte por defecto', async () => {
      vi.mocked(asistenciaService.obtenerReporte).mockResolvedValueOnce(reporte(periodo(4)));
      const store = useReporteAsistenciaStore();

      await store.cargar();

      expect(asistenciaService.obtenerReporte).toHaveBeenCalledWith(undefined);
    });

    it('un reporte sin periodo no tiene datos', async () => {
      vi.mocked(asistenciaService.obtenerReporte).mockResolvedValueOnce(reporte(null));
      const store = useReporteAsistenciaStore();

      await store.cargar();

      expect(store.hayDatos).toBe(false);
      expect(store.periodoElegidoId).toBeNull();
    });

    it('una respuesta tardía de una consulta anterior no pisa la última', async () => {
      const primera = diferida<ReporteDeAsistencia>();
      const segunda = diferida<ReporteDeAsistencia>();
      vi.mocked(asistenciaService.obtenerReporte)
        .mockReturnValueOnce(primera.promesa)
        .mockReturnValueOnce(segunda.promesa);
      const store = useReporteAsistenciaStore();

      const cargaVieja = store.cargar('p1');
      const cargaNueva = store.cargar('p2');
      segunda.resolver(reporte(periodo(2)));
      await cargaNueva;
      primera.resolver(reporte(periodo(1)));
      await cargaVieja;

      expect(store.periodoElegidoId).toBe('p2');
      expect(store.cargando).toBe(false);
    });

    it('si falla, propaga el error y deja de cargar', async () => {
      const error = new Error('falló');
      vi.mocked(asistenciaService.obtenerReporte).mockRejectedValueOnce(error);
      const store = useReporteAsistenciaStore();

      await expect(store.cargar('p2')).rejects.toBe(error);

      expect(store.cargando).toBe(false);
    });

    it('el error de una consulta ya reemplazada no llega a la pantalla ni apaga la carga vigente', async () => {
      const vieja = diferida<ReporteDeAsistencia>();
      const nueva = diferida<ReporteDeAsistencia>();
      vi.mocked(asistenciaService.obtenerReporte)
        .mockReturnValueOnce(vieja.promesa)
        .mockReturnValueOnce(nueva.promesa);
      const store = useReporteAsistenciaStore();

      const cargaVieja = store.cargar('p1');
      const cargaNueva = store.cargar('p2');
      vieja.rechazar(new Error('tarde'));

      await expect(cargaVieja).resolves.toBeUndefined();
      expect(store.cargando).toBe(true);
      nueva.resolver(reporte(periodo(2)));
      await cargaNueva;
      expect(store.cargando).toBe(false);
    });
  });

  describe('exportar', () => {
    const archivo: ArchivoReporte = {
      blob: new Blob(['x']),
      nombreArchivo: 'reporte-asistencia-3ro-a-bimestre-4.xlsx',
    };

    it('exporta el periodo elegido, activa exportando y devuelve el archivo', async () => {
      vi.mocked(asistenciaService.obtenerReporte).mockResolvedValueOnce(reporte(periodo(4)));
      const salida = diferida<ArchivoReporte>();
      vi.mocked(asistenciaService.exportarReporte).mockReturnValueOnce(salida.promesa);
      const store = useReporteAsistenciaStore();
      await store.cargar();

      const exportacion = store.exportar();
      expect(store.exportando).toBe(true);
      salida.resolver(archivo);

      await expect(exportacion).resolves.toBe(archivo);
      expect(asistenciaService.exportarReporte).toHaveBeenCalledWith('p4');
      expect(store.exportando).toBe(false);
    });

    it('para todo el año exporta con el id anio', async () => {
      vi.mocked(asistenciaService.obtenerReporte).mockResolvedValueOnce(
        reporte({ ...periodo(0), id: ID_PERIODO_ANIO }),
      );
      vi.mocked(asistenciaService.exportarReporte).mockResolvedValueOnce(archivo);
      const store = useReporteAsistenciaStore();
      await store.cargar(ID_PERIODO_ANIO);

      await store.exportar();

      expect(asistenciaService.exportarReporte).toHaveBeenCalledWith('anio');
    });

    it('si falla, propaga el error y deja de exportar', async () => {
      vi.mocked(asistenciaService.obtenerReporte).mockResolvedValueOnce(reporte(periodo(4)));
      const error = new Error('no se pudo');
      vi.mocked(asistenciaService.exportarReporte).mockRejectedValueOnce(error);
      const store = useReporteAsistenciaStore();
      await store.cargar();

      await expect(store.exportar()).rejects.toBe(error);

      expect(store.exportando).toBe(false);
    });

    it('sin periodo elegido no llama al servicio y avisa con un error claro', async () => {
      const store = useReporteAsistenciaStore();

      await expect(store.exportar()).rejects.toThrow('No hay un periodo para exportar.');

      expect(asistenciaService.exportarReporte).not.toHaveBeenCalled();
    });
  });
});
