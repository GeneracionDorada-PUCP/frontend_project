const ROMANOS = ['I', 'II', 'III', 'IV', 'V', 'VI'];
const MODALIDAD_POR_CANTIDAD: Record<number, string> = {
  2: 'Semestre',
  3: 'Trimestre',
  4: 'Bimestre',
};

/** Nombre del periodo según cuántos tiene el año: nunca se asume que siempre son cuatro. */
export function nombreModalidad(totalPeriodos: number): string {
  return MODALIDAD_POR_CANTIDAD[totalPeriodos] ?? 'Periodo';
}

/** Ejemplo: "Bimestre 2". */
export function etiquetaPeriodo(orden: number, totalPeriodos: number): string {
  return `${nombreModalidad(totalPeriodos)} ${orden}`;
}

/** Texto corto y consistente para identificar el estado de un periodo en los selectores. */
export function etiquetaEstadoPeriodo(estado: 'ABIERTO' | 'CERRADO' | 'POR_ABRIR'): string {
  return {
    ABIERTO: 'Abierto',
    CERRADO: 'Cerrado',
    POR_ABRIR: 'Por abrir',
  }[estado];
}

/** Ejemplo: "II Bimestre". */
export function etiquetaPeriodoRomano(orden: number, totalPeriodos: number): string {
  return `${ROMANOS[orden - 1] ?? orden} ${nombreModalidad(totalPeriodos)}`;
}

/** Plural simple para conteos en pantalla: "1 entregable", "3 entregables". */
export function conteo(cantidad: number, singular: string, plural = `${singular}s`): string {
  return `${cantidad} ${cantidad === 1 ? singular : plural}`;
}

/**
 * Los pesos de los entregables son relativos entre hermanos: se muestran como porcentaje de la
 * suma del grupo, sin alterar el valor guardado.
 */
export function porcentajePeso(peso: number, pesosDelGrupo: number[]): number {
  const total = pesosDelGrupo.reduce((suma, valor) => suma + valor, 0);
  return total > 0 ? Math.round((peso * 100) / total) : 0;
}

/** Fecha sin zona horaria: se lee el día del texto para no mostrar un día antes en Lima. */
export function formatearFecha(fechaIso: string | null | undefined): string {
  if (!fechaIso) {
    return 'Sin fecha';
  }
  const [anio, mes, dia] = fechaIso.slice(0, 10).split('-');
  return `${dia}/${mes}/${anio}`;
}
