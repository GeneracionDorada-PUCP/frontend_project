import type {
  CrearEntregablePayload,
  Entregable,
  ReponderarEntregablesPayload,
} from '../types/Entregable';
import { obtenerEstadoPeriodoSimulado } from '../utils/periodosAcademicosDemo';
import { validarReponderacion } from '../utils/ponderacionesEntregables';

// Implementación temporal hasta recibir el contrato HTTP.
// No guarda información en el backend ni en PostgreSQL.
let entregablesSimulados: Entregable[] = [];

export const entregablesService = {
  listar(asignacionCursoId: string, periodoAcademicoId: string): Promise<Entregable[]> {
    const resultado = entregablesSimulados.filter(
      (entregable) =>
        entregable.asignacionCursoId === asignacionCursoId &&
        entregable.periodoAcademicoId === periodoAcademicoId,
    );

    return Promise.resolve(resultado.map((entregable) => ({ ...entregable })));
  },

  registrar(payload: CrearEntregablePayload): Promise<Entregable> {
    const entregable: Entregable = {
      ...payload,
      peso: 1,
      id: crypto.randomUUID(),
      estado: 'PUBLICADO',
    };

    entregablesSimulados.push(entregable);

    return Promise.resolve({ ...entregable });
  },

  // Sustituir únicamente esta implementación por PATCH /entregable/reponderar.
  async reponderar(payload: ReponderarEntregablesPayload): Promise<Entregable[]> {
    validarReponderacion(
      entregablesSimulados,
      payload,
      obtenerEstadoPeriodoSimulado(payload.periodoAcademicoId),
    );
    const pesos = new Map(
      payload.ponderaciones.map(({ entregableId, peso }) => [entregableId, peso]),
    );
    const actualizados = entregablesSimulados.map((entregable) =>
      entregable.asignacionCursoId === payload.asignacionCursoId &&
      entregable.periodoAcademicoId === payload.periodoAcademicoId &&
      entregable.entregablePadreId === null
        ? { ...entregable, peso: pesos.get(entregable.id)! }
        : entregable,
    );
    entregablesSimulados = actualizados;
    return this.listar(payload.asignacionCursoId, payload.periodoAcademicoId);
  },
};
