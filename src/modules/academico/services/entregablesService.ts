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
      estadoAnioEscolar: asignacion.anioEscolar.estado,
    }));
  },
  listarPeriodos: entregablesApiService.listarPeriodos,
  listar: entregablesApiService.listar,
  listarPeriodosConEntregables: entregablesApiService.listarPeriodosConEntregables,
  obtener: entregablesApiService.obtener,
  obtenerResumen: entregablesApiService.obtenerResumen,
  listarCompetencias: entregablesApiService.listarCompetenciasPorAsignacion,
  obtenerAdvertenciasCoberturaMinima: entregablesApiService.obtenerAdvertenciasCoberturaMinima,
  registrar(payload: CrearEntregablePayload) {
    return entregablesApiService.registrar(payload, 'BORRADOR');
  },
  reponderar: entregablesApiService.reponderar,
  editar: entregablesApiService.editar,
  publicar: entregablesApiService.publicar,
  eliminar: entregablesApiService.eliminar,
};
