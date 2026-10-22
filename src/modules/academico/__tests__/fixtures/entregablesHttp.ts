import { vi } from 'vitest';
import { http } from '@/shared/api/http';
import type {
  AsignacionDocenteApiDto,
  CrearEntregableApiDto,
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
      orden: 4,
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
  function resumen(
    asignacionCursoId: string,
    periodoAcademicoId: string,
  ): ResumenPonderacionesApiDto {
    const raices = registros.filter(
      (e) =>
        e.asignacionCursoId === asignacionCursoId &&
        e.periodoAcademicoId === periodoAcademicoId &&
        e.entregablePadreId == null,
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
    if (url === '/docentes/me/asignaciones') return { data: structuredClone(asignaciones) };
    if (url === '/periodo-academico') return { data: structuredClone(periodos) };
    if (url === '/entregable')
      return {
        data: structuredClone(
          registros.filter(
            (e) =>
              e.asignacionCursoId === params?.asignacionCursoId &&
              e.periodoAcademicoId === params?.periodoAcademicoId,
          ),
        ),
      };
    const ruta = url.match(/^\/entregable\/asignacion\/([^/]+)\/periodo\/([^/]+)\/resumen$/);
    if (ruta) return { data: resumen(ruta[1]!, ruta[2]!) };
    throw new Error(`GET inesperado en prueba: ${url}`);
  });
  const post = vi.spyOn(http, 'post').mockImplementation(async (url, payload) => {
    const data = payload as CrearEntregableApiDto;
    if (url !== '/entregable') throw new Error(`POST inesperado: ${url}`);
    const creado = { ...structuredClone(data), id: crypto.randomUUID() };
    registros.push(creado);
    return { data: structuredClone(creado) };
  });
  const patch = vi.spyOn(http, 'patch').mockImplementation(async (url, payload) => {
    const data = payload as ReponderarEntregablesApiDto;
    if (url !== '/entregable/reponderar') throw new Error(`PATCH inesperado: ${url}`);
    data.items.forEach((item) => {
      registros.find((e) => e.id === item.id)!.pesoComponente = item.pesoComponente;
    });
    return { data: resumen(data.asignacionCursoId, data.periodoAcademicoId) };
  });
  return { registros, periodos, asignaciones, get, post, patch, resumen };
}
