import type { ValidacionFinalizacion } from '../types/FinalizacionCurso';
import type { ResumenCursoNotas, SituacionCurso } from '../types/EvaluacionesNotas';

/**
 * Decide cómo se presenta un curso. "Listo para cerrar" solo se muestra si la validación de A4
 * lo confirma: el conteo de notas no reemplaza a esa validación (competencias, exoneraciones).
 */
export function situacionCurso(
  curso: ResumenCursoNotas,
  validacion: ValidacionFinalizacion | undefined,
): SituacionCurso {
  if (curso.periodoEstado === 'CERRADO') {
    return 'CERRADO';
  }
  if (curso.periodoEstado === 'POR_ABRIR') {
    return 'POR_ABRIR';
  }
  if (curso.estadoFinalizacion === 'FINALIZADO') {
    return 'FINALIZADO';
  }
  // Un curso sin hojas evaluables no tiene nada que cerrar. La validación de A4 puede devolver
  // "puedeFinalizar" en periodos intermedios por no aplicar aún la cobertura anual, pero eso no
  // A4 tiene prioridad: un curso sin hojas puede cerrarse cuando confirma que no hay requisitos.
  if (validacion?.puedeFinalizar) {
    return 'LISTO';
  }
  // Sin entregables solo se puede cerrar si A4 confirma que no hay requisitos pendientes.
  // Esto permite que los cursos sin trabajo de competencias pasen directamente a la etapa 2.
  if (!curso.entregablesHoja) {
    return 'SIN_ENTREGABLES';
  }
  return notasCompletas(curso) ? 'REQUISITOS' : 'PENDIENTE';
}

/**
 * Solo un curso con todo registrado (o sin nada exigible) merece consultar la validación. Los
 * borradores no impiden consultarla: es A4 quien indica que deben publicarse antes de cerrar.
 */
export function notasCompletas(curso: ResumenCursoNotas): boolean {
  return curso.registrosCalificados === curso.registrosExigidos;
}
