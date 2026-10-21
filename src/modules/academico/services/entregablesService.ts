import type { CrearEntregablePayload, Entregable } from '../types/Entregable';

// Implementación temporal hasta recibir el contrato HTTP.
// No guarda información en el backend ni en PostgreSQL.
const entregablesSimulados: Entregable[] = [];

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
      id: crypto.randomUUID(),
      estado: 'PUBLICADO',
    };

    entregablesSimulados.push(entregable);

    return Promise.resolve({ ...entregable });
  },
};
