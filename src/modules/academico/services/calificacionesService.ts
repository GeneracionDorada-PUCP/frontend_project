import { http } from '@/shared/api/http';
import type {
  AsignacionDocente,
  DetalleCalificaciones,
  EntregableAsignacion,
  PerfilDocente,
  ProgresoEntregable,
} from '@/modules/academico/types/Calificaciones';

export interface ResultadoCalificacionDto {
  matriculaId: string;
  nota?: number;
  nivel?: string;
}

async function listarDocentes(): Promise<PerfilDocente[]> {
  const respuesta = await http.get<PerfilDocente[]>('/docentes?activo=true');
  return respuesta.data;
}

async function listarAsignaciones(docenteId: string): Promise<AsignacionDocente[]> {
  const respuesta = await http.get<AsignacionDocente[]>(`/docentes/${docenteId}/asignaciones`);
  return respuesta.data;
}

async function listarEntregables(
  asignacionId: string,
  periodoAcademicoId?: string,
): Promise<EntregableAsignacion[]> {
  if (periodoAcademicoId) {
    const respuesta = await http.get<EntregableAsignacion[]>('/entregable', {
      params: { asignacionCursoId: asignacionId, periodoAcademicoId },
    });
    return respuesta.data.filter(
      (item) =>
        item.asignacionCursoId === asignacionId &&
        item.periodoAcademicoId === periodoAcademicoId &&
        (item.fechaEliminacion === null || item.fechaEliminacion === undefined),
    );
  }
  const respuesta = await http.get<EntregableAsignacion[]>(
    `/entregable/asignacion/${asignacionId}`,
  );
  return respuesta.data;
}

async function listarProgresoEntregables(): Promise<ProgresoEntregable[]> {
  const respuesta = await http.get<ProgresoEntregable[]>('/calificaciones/docente/entregables');
  return respuesta.data;
}

async function obtener(entregableId: string): Promise<DetalleCalificaciones> {
  const respuesta = await http.get<DetalleCalificaciones>(
    `/calificaciones/entregable/${entregableId}`,
  );
  return respuesta.data;
}

async function guardar(
  entregableId: string,
  resultados: ResultadoCalificacionDto[],
  eliminar: string[] = [],
) {
  const respuesta = await http.put<{ mensaje: string; guardados: number }>(
    `/calificaciones/entregable/${entregableId}`,
    { resultados, eliminar },
  );
  return respuesta.data;
}

export const calificacionesService = {
  listarDocentes,
  listarAsignaciones,
  listarEntregables,
  listarProgresoEntregables,
  obtener,
  guardar,
};
