import type { AsignacionDocente } from '../types/usuarios';

/**
 * Dónde se dicta una asignación, con grado, sección y año para poder distinguirla: «4to de Secundaria -
 * Sección A (2026)». El servidor trae el grado al nivel de la asignación; si no, se toma de la sección o del
 * horario. Lo que falte se omite sin dejar huecos.
 */
export function ubicacionDeAsignacion(asignacion: AsignacionDocente): string {
  const seccionDelHorario = asignacion.horario?.seccion_grado_anio;
  const grado =
    asignacion.grado?.nombre ??
    asignacion.seccion?.grado?.nombre ??
    seccionDelHorario?.grado?.nombre;
  const seccion = asignacion.seccion?.nombre ?? seccionDelHorario?.nombre;
  const anio = asignacion.anioEscolar?.anio ?? seccionDelHorario?.anio_escolar?.anio;
  const partes = [grado, seccion ? `Sección ${seccion}` : undefined].filter(Boolean).join(' - ');
  return anio === undefined ? partes : `${partes} (${anio})`;
}
