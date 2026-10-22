import { http } from '@/shared/api/http';
import type {
  CrearEntregablePayload,
  Entregable,
  ReponderarEntregablesPayload,
} from '../types/Entregable';
import type {
  AsignacionDocenteApiDto,
  EntregableApiDto,
  EstadoEntregableApi,
  FiltrosAsignacionesDocenteApiDto,
  PeriodoAcademicoApiDto,
  ResumenPonderacionesApiDto,
} from '../types/EntregablesApi';
import {
  mapearCreacionEntregableApi,
  mapearEntregableApi,
  mapearReponderacionApi,
} from '../utils/entregablesApiMapper';

/**
 * Adaptador del contrato objetivo apis.md. Aún no conectado al store: el backend local
 * carece de /me/asignaciones, resumen y reponderación. No incluye fallback simulado.
 * Las rutas son relativas a la instancia compartida cuya baseURL ya es /api.
 */
export const entregablesApiService = {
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
    // El backend local no soporta soloPadres. También se filtra el contexto devuelto.
    return data
      .filter(
        (dto) =>
          dto.asignacionCursoId === asignacionCursoId &&
          dto.periodoAcademicoId === periodoAcademicoId &&
          dto.entregablePadreId == null &&
          dto.fechaEliminacion == null,
      )
      .map(mapearEntregableApi);
  },

  async registrar(
    payload: CrearEntregablePayload,
    estado: EstadoEntregableApi,
  ): Promise<Entregable> {
    const dto = mapearCreacionEntregableApi(payload, estado);
    const { data } = await http.post<EntregableApiDto>('/entregable', dto);
    return mapearEntregableApi(data);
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
};
