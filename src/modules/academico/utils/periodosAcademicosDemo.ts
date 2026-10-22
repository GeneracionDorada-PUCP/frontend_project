export type EstadoPeriodoAcademico = 'ACTIVO' | 'CERRADO';

// Fuente temporal compartida por la vista y el servicio simulado. Sin conexión al backend.
export const PERIODOS_ACADEMICOS_DEMO: Record<string, EstadoPeriodoAcademico> = {
  'demo-bimestre-4': 'ACTIVO',
};

export function obtenerEstadoPeriodoSimulado(id: string): EstadoPeriodoAcademico | null {
  return PERIODOS_ACADEMICOS_DEMO[id] ?? null;
}
