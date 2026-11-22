import { http } from '@/shared/api/http';
import type {
  CompetenciaCurso,
  CrearEntregablePayload,
  EditarEntregablePayload,
  Entregable,
  ReponderarEntregablesPayload,
} from '../types/Entregable';
import type {
  AsignacionDocenteApiDto,
  AdvertenciasCoberturaMinimaApiDto,
  CompetenciaApiDto,
  EntregableApiDto,
  EstadoEntregableApi,
  FiltrosAsignacionesDocenteApiDto,
  PeriodoAcademicoApiDto,
  ResumenPonderacionesApiDto,
} from '../types/EntregablesApi';
import {
  mapearCreacionEntregableApi,
  mapearEdicionEntregableApi,
  mapearEntregableApi,
  mapearListadoEntregablesApi,
  mapearReponderacionApi,
} from '../utils/entregablesApiMapper';

/**
 * Adaptador del contrato verificado en los controladores y DTO del backend.
 * Las rutas son relativas a la instancia compartida cuya baseURL ya es /api.
 */
export const entregablesApiService = {
  /** PATCH de transición exclusivo: no mezcla datos pedagógicos, pesos ni relaciones. */
  async publicar(id: string): Promise<Entregable> {
    const { data } = await http.patch<EntregableApiDto>(`/entregable/${encodeURIComponent(id)}`, {
      estado: 'HABILITADO',
    });
    if (
      data.id !== id ||
      data.estado !== 'HABILITADO' ||
      (data.fechaEliminacion !== null && data.fechaEliminacion !== undefined)
    ) {
      throw new Error(
        'El servidor no confirmó la publicación. Actualiza el listado antes de continuar.',
      );
    }
    return mapearEntregableApi(data);
  },
  async listarAsignaciones(
    filtros: FiltrosAsignacionesDocenteApiDto = {},
  ): Promise<AsignacionDocenteApiDto[]> {
    const { data } = await http.get<AsignacionDocenteApiDto[]>('/docentes/me/asignaciones', {
      params: filtros,
    });
    return data;
  },

  async listarPeriodos(anioEscolarId: string): Promise<PeriodoAcademicoApiDto[]> {
    const { data } = await http.get<PeriodoAcademicoApiDto[]>('/periodo-academico', {
      params: { anioEscolarId },
    });
    return data;
  },

  async listar(asignacionCursoId: string, periodoAcademicoId: string): Promise<Entregable[]> {
    const { data } = await http.get<EntregableApiDto[]>('/entregable', {
      params: { asignacionCursoId, periodoAcademicoId },
    });
    return mapearListadoEntregablesApi(data, asignacionCursoId, periodoAcademicoId);
  },

  /** Solo orienta la selección inicial; el listado sigue filtrado por el periodo elegido. */
  async listarPeriodosConEntregables(asignacionCursoId: string): Promise<string[]> {
    const { data } = await http.get<EntregableApiDto[]>(
      `/entregable/asignacion/${encodeURIComponent(asignacionCursoId)}`,
    );
    return [
      ...new Set(
        data
          .filter(
            (item) =>
              item.asignacionCursoId === asignacionCursoId &&
              (item.fechaEliminacion === null || item.fechaEliminacion === undefined),
          )
          .map((item) => item.periodoAcademicoId),
      ),
    ];
  },

  async registrar(
    payload: CrearEntregablePayload,
    estado: EstadoEntregableApi,
  ): Promise<Entregable> {
    const dto = mapearCreacionEntregableApi(payload, estado);
    const { data } = await http.post<EntregableApiDto>('/entregable', dto);
    return mapearEntregableApi(data);
  },

  async obtener(id: string): Promise<Entregable> {
    const { data } = await http.get<EntregableApiDto>(`/entregable/${encodeURIComponent(id)}`);
    if (data.id !== id || (data.fechaEliminacion !== null && data.fechaEliminacion !== undefined)) {
      throw new Error('El entregable padre no está disponible.');
    }
    return mapearEntregableApi(data);
  },

  async editar(id: string, payload: EditarEntregablePayload): Promise<Entregable> {
    const { data } = await http.patch<EntregableApiDto>(
      `/entregable/${encodeURIComponent(id)}`,
      mapearEdicionEntregableApi(payload),
    );
    return mapearEntregableApi(data);
  },

  async eliminar(id: string): Promise<void> {
    await http.delete(`/entregable/${encodeURIComponent(id)}`);
  },

  async obtenerResumen(
    asignacionCursoId: string,
    periodoAcademicoId: string,
  ): Promise<ResumenPonderacionesApiDto> {
    const { data } = await http.get<ResumenPonderacionesApiDto>(
      `/entregable/asignacion/${encodeURIComponent(asignacionCursoId)}/periodo/${encodeURIComponent(periodoAcademicoId)}/resumen`,
    );
    return data;
  },

  async reponderar(payload: ReponderarEntregablesPayload): Promise<ResumenPonderacionesApiDto> {
    const { data } = await http.patch<ResumenPonderacionesApiDto>(
      '/entregable/reponderar',
      mapearReponderacionApi(payload),
    );
    return data;
  },

  async listarCompetenciasPorAsignacion(asignacionCursoId: string): Promise<CompetenciaCurso[]> {
    const { data } = await http.get<CompetenciaApiDto[]>(
      `/entregable/asignacion/${encodeURIComponent(asignacionCursoId)}/competencias`,
    );
    return data.map((dto) => ({
      id: dto.id,
      nombre: dto.nombre,
      descripcion: dto.descripcion,
      areaCurricularId: dto.areaCurricularId,
      ciclo: dto.ciclo,
    }));
  },

  async obtenerAdvertenciasCoberturaMinima(
    asignacionCursoId: string,
    periodoAcademicoId: string,
  ): Promise<AdvertenciasCoberturaMinimaApiDto> {
    const { data } = await http.get<AdvertenciasCoberturaMinimaApiDto>(
      '/entregable/advertencias-cobertura-minima',
      { params: { asignacionCursoId, periodoAcademicoId } },
    );
    return data;
  },
};
