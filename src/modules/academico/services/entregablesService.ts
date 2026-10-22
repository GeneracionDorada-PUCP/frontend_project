import { entregablesApiService } from './entregablesApiService';
import type { CrearEntregablePayload } from '../types/Entregable';
import type { CursoAsignado } from '../types/EntregablesApi';

export const entregablesService = {
  async listarCursos(): Promise<CursoAsignado[]> {
    const asignaciones = await entregablesApiService.listarAsignaciones();
    return asignaciones.map((asignacion) => ({
      id: asignacion.asignacionId,
      nombre: asignacion.componenteCurricular.nombre,
      areaCurricular: asignacion.areaCurricular,
      grado: asignacion.grado.nombre,
      seccion: asignacion.seccion.nombre,
      estudiantesMatriculados: asignacion.estudiantesMatriculados,
      anioEscolarId: asignacion.anioEscolar.id,
      anioEscolar: asignacion.anioEscolar.anio,
    }));
  },
  listarPeriodos: entregablesApiService.listarPeriodos,
  listar: entregablesApiService.listar,
  obtenerResumen: entregablesApiService.obtenerResumen,
  registrar(payload: CrearEntregablePayload) {
    // La confirmación existente dice «publicar»: corresponde a HABILITADO en la API.
    return entregablesApiService.registrar(payload, 'HABILITADO');
  },
  reponderar: entregablesApiService.reponderar,
};
