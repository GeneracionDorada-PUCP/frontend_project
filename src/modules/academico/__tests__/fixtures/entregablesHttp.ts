import { vi } from 'vitest';
import { http } from '@/shared/api/http';
import type {
  AsignacionDocenteApiDto,
  CrearEntregableApiDto,
  EditarEntregableApiDto,
  EntregableApiDto,
  PeriodoAcademicoApiDto,
  ReponderarEntregablesApiDto,
  ResumenPonderacionesApiDto,
} from '../../types/EntregablesApi';

// Servidor en memoria exclusivo de las pruebas. Nunca usa la base de datos compartida.
export function instalarApiEntregablesPrueba() {
  const registros: EntregableApiDto[] = [];
  const periodos: PeriodoAcademicoApiDto[] = [
    {
      id: 'periodo-abierto',
      anioEscolarId: 'anio-prueba',
      orden: 1,
      estado: 'ABIERTO',
      fechaInicio: '2026-10-01',
      fechaFin: '2026-12-20',
    },
  ];
  const asignaciones: AsignacionDocenteApiDto[] = ['a', 'b', 'c'].map((seccion) => ({
    asignacionId: `asignacion-${seccion}`,
    componenteCurricular: { id: 'componente', nombre: 'Biología' },
    horario: { id: 'horario', estado: 'PUBLICADO' },
    seccion: { id: seccion, nombre: seccion.toUpperCase(), aforo: 40 },
    grado: { id: 'grado', nombre: '3.º Secundaria', nivel: 'Secundaria' },
    anioEscolar: { id: 'anio-prueba', anio: 2026, estado: 'ACTIVO' },
    areaCurricular: 'Ciencia y Tecnología',
    estudiantesMatriculados: 28,
  }));
  const estadosAsignacionPeriodo = new Map<string, 'EN_PROCESO' | 'FINALIZADO'>();
  function resumen(
    asignacionCursoId: string,
    periodoAcademicoId: string,
  ): ResumenPonderacionesApiDto {
    const raices = registros.filter(
      (e) =>
        e.asignacionCursoId === asignacionCursoId &&
        e.periodoAcademicoId === periodoAcademicoId &&
        (e.fechaEliminacion === null || e.fechaEliminacion === undefined) &&
        (e.entregablePadreId === null || e.entregablePadreId === undefined),
    );
    const totalPesoPadres = raices.reduce((suma, e) => suma + e.pesoComponente, 0);
    return {
      asignacionCursoId,
      periodoAcademicoId,
      totalPesoPadres,
      cantidadEntregables: raices.length,
      formulaTexto:
        totalPesoPadres > 0
          ? `Nota Final = (${raices.map((e, i) => `${e.pesoComponente}*E${i + 1}`).join(' + ')}) / ${totalPesoPadres}`
          : 'Sin ponderación disponible',
      entregables: raices.map((e) => ({
        id: e.id,
        titulo: e.titulo,
        pesoComponente: e.pesoComponente,
        esPadre: true,
        porcentajeRelativo: totalPesoPadres ? (e.pesoComponente / totalPesoPadres) * 100 : 0,
      })),
    };
  }
  const get = vi.spyOn(http, 'get').mockImplementation(async (url, config) => {
    const params = config?.params as
      { asignacionCursoId?: string; periodoAcademicoId?: string } | undefined;
    if (url === '/docentes/me/asignaciones') {
      return { data: structuredClone(asignaciones) };
    }
    if (url === '/periodo-academico') {
      return { data: structuredClone(periodos) };
    }
    if (url === '/anio-escolar') {
      return {
        data: [
          { id: 'anio-prueba', anio: 2026, activo: 'ACTIVO' },
          { id: 'anio-2025', anio: 2025, activo: 'CERRADO' },
        ],
      };
    }
    if (url === '/entregable') {
      return {
        data: structuredClone(
          registros.filter(
            (e) =>
              e.asignacionCursoId === params?.asignacionCursoId &&
              e.periodoAcademicoId === params?.periodoAcademicoId &&
              (e.fechaEliminacion === null || e.fechaEliminacion === undefined),
          ),
        ),
      };
    }
    const ruta = url.match(/^\/entregable\/asignacion\/([^/]+)\/periodo\/([^/]+)\/resumen$/);
    if (ruta) {
      return { data: resumen(ruta[1]!, ruta[2]!) };
    }
    const porCompetencias = url.match(/^\/entregable\/asignacion\/([^/]+)\/competencias$/);
    if (porCompetencias) {
      return { data: [] };
    }
    if (url === '/entregable/advertencias-cobertura-minima') {
      return {
        data: {
          aplica: true,
          periodoOrden: 1,
          totalPeriodos: 1,
          advertencias: [],
        },
      };
    }
    const porAsignacion = url.match(/^\/entregable\/asignacion\/([^/]+)$/);
    if (porAsignacion) {
      return {
        data: structuredClone(
          registros.filter(
            (item) =>
              item.asignacionCursoId === decodeURIComponent(porAsignacion[1]!) &&
              (item.fechaEliminacion === null || item.fechaEliminacion === undefined),
          ),
        ),
      };
    }
    const detalle = url.match(/^\/entregable\/([^/]+)$/);
    if (detalle) {
      const registro = registros.find(
        (item) =>
          item.id === decodeURIComponent(detalle[1]!) &&
          (item.fechaEliminacion === null || item.fechaEliminacion === undefined),
      );
      if (!registro) {
        throw new Error('Entregable padre no encontrado');
      }
      return { data: structuredClone(registro) };
    }
    const estadoAsignacion = url.match(
      /^\/asignaciones-curso\/([^/]+)\/periodos\/([^/]+)\/estado$/,
    );
    if (estadoAsignacion) {
      const clave = `${estadoAsignacion[1]}:${estadoAsignacion[2]}`;
      const estado = estadosAsignacionPeriodo.get(clave) ?? 'EN_PROCESO';
      return {
        data: {
          asignacionCursoId: estadoAsignacion[1]!,
          periodoAcademicoId: estadoAsignacion[2]!,
          anioEscolarId: 'anio-prueba',
          estado,
          finalizadoPorId: null,
          fechaFinalizacion: null,
          periodoEstado: 'ABIERTO',
        },
      };
    }
    throw new Error(`GET inesperado en prueba: ${url}`);
  });
  const post = vi.spyOn(http, 'post').mockImplementation(async (url, payload) => {
    const data = payload as CrearEntregableApiDto;
    if (url !== '/entregable') {
      throw new Error(`POST inesperado: ${url}`);
    }
    const creado = { ...structuredClone(data), competenciaId: null, id: crypto.randomUUID() };
    registros.push(creado);
    return { data: structuredClone(creado) };
  });
  const patch = vi.spyOn(http, 'patch').mockImplementation(async (url, payload) => {
    const rutaEdicion = url.match(/^\/entregable\/([^/]+)$/);
    if (rutaEdicion && url !== '/entregable/reponderar') {
      const datos = payload as Partial<EditarEntregableApiDto> & {
        estado?: EntregableApiDto['estado'];
      };
      const registro = registros.find((item) => item.id === decodeURIComponent(rutaEdicion[1]!))!;
      if (datos.titulo !== undefined) {
        registro.titulo = datos.titulo;
      }
      if (datos.descripcion !== undefined) {
        registro.descripcion = datos.descripcion;
      }
      // Reproduce el coalescente del backend, incluido el alias necesario para null.
      const fecha = datos.fechaLimite ?? datos.fecha_limite;
      if (fecha !== undefined) {
        registro.fechaLimite = fecha;
      }
      if (datos.estado !== undefined) {
        registro.estado = datos.estado;
      }
      return { data: structuredClone(registro) };
    }
    const data = payload as ReponderarEntregablesApiDto;
    if (url !== '/entregable/reponderar') {
      throw new Error(`PATCH inesperado: ${url}`);
    }
    data.items.forEach((item) => {
      registros.find((e) => e.id === item.id)!.pesoComponente = item.pesoComponente;
    });
    return { data: resumen(data.asignacionCursoId, data.periodoAcademicoId) };
  });
  const eliminar = vi.spyOn(http, 'delete').mockImplementation(async (url) => {
    const ruta = url.match(/^\/entregable\/([^/]+)$/);
    if (!ruta) {
      throw new Error(`DELETE inesperado: ${url}`);
    }
    const registro = registros.find((item) => item.id === decodeURIComponent(ruta[1]!))!;
    registro.fechaEliminacion = new Date().toISOString();
    return { data: structuredClone(registro) };
  });
  return {
    registros,
    periodos,
    asignaciones,
    estadosAsignacionPeriodo,
    get,
    post,
    patch,
    eliminar,
    resumen,
  };
}
