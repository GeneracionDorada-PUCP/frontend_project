/**
 * @author Equipo Administración (apoyo a Académico)
 * @date 2026-11-27
 * @description Redondeo de las notas cuantitativas que se muestran a estudiantes, tutores y
 * docentes: al entero, hacia arriba desde la mitad (10.5 → 11, 10.4 → 10). La nota redondeada es
 * la que se ve y la que se convierte a nivel de logro.
 */

/** Decimales con los que se limpia el ruido de los cálculos en coma flotante (10.4999999 → 10.5). */
const DECIMALES_DE_LIMPIEZA = 6;

/** Nota redondeada al entero, hacia arriba desde la mitad. */
export function redondearNota(valor: number): number {
  return Math.round(Number(valor.toFixed(DECIMALES_DE_LIMPIEZA)));
}

/** Nota redondeada lista para mostrar, sin decimales. */
export function formatearNotaRedondeada(valor: number): string {
  return String(redondearNota(valor));
}
