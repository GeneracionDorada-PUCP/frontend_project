import axios from 'axios';
import { http } from '@/shared/api/http';
import type {
  EstadoFinalizacionCurso,
  ValidacionFinalizacion,
  VerificacionFinalizacionCurso,
} from '@/modules/academico/types/FinalizacionCurso';

/** Código que envía el backend cuando la finalización se rechaza por motivos académicos. */
export const CODIGO_FINALIZACION_BLOQUEADA = 'FINALIZACION_BLOQUEADA';

function ruta(asignacionCursoId: string, periodoAcademicoId: string, accion: string): string {
  return `/asignaciones-curso/${asignacionCursoId}/periodos/${periodoAcademicoId}/${accion}`;
}

async function verificar(
  asignacionCursoId: string,
  periodoAcademicoId: string,
): Promise<VerificacionFinalizacionCurso> {
  const respuesta = await http.get<VerificacionFinalizacionCurso>(
    ruta(asignacionCursoId, periodoAcademicoId, 'validacion-finalizacion'),
  );
  return respuesta.data;
}

async function finalizar(
  asignacionCursoId: string,
  periodoAcademicoId: string,
): Promise<EstadoFinalizacionCurso> {
  const respuesta = await http.post<EstadoFinalizacionCurso>(
    ruta(asignacionCursoId, periodoAcademicoId, 'finalizar'),
  );
  return respuesta.data;
}

async function marcarNoTrabajada(
  asignacionCursoId: string,
  periodoAcademicoId: string,
  competenciaId: string,
): Promise<{
  asignacionCursoId: string;
  periodoAcademicoId: string;
  competenciaId: string;
  matriculas: number;
}> {
  const respuesta = await http.post<{
    asignacionCursoId: string;
    periodoAcademicoId: string;
    competenciaId: string;
    matriculas: number;
  }>(ruta(asignacionCursoId, periodoAcademicoId, `competencias/${competenciaId}/no-trabajada`));
  return respuesta.data;
}

async function consultarEstado(
  asignacionCursoId: string,
  periodoAcademicoId: string,
): Promise<EstadoFinalizacionCurso> {
  const respuesta = await http.get<EstadoFinalizacionCurso>(
    ruta(asignacionCursoId, periodoAcademicoId, 'estado'),
  );
  return respuesta.data;
}

/** Si el error es un bloqueo de finalización, devuelve la validación que lo explica. */
function validacionDeBloqueo(error: unknown): ValidacionFinalizacion | null {
  if (!axios.isAxiosError(error)) {
    return null;
  }
  const datos = error.response?.data as
    { codigo?: string; detalle?: ValidacionFinalizacion } | undefined;
  if (datos?.codigo !== CODIGO_FINALIZACION_BLOQUEADA || !datos.detalle) {
    return null;
  }
  return datos.detalle;
}

export const finalizacionCursoService = {
  verificar,
  finalizar,
  marcarNoTrabajada,
  consultarEstado,
  validacionDeBloqueo,
};
