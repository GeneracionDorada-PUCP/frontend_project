import type { ApoderadoItem, DocenteItem, EstudianteItem } from '../types/usuarios';

/** Nombre completo para mostrar: nombres y apellidos, sin espacios sobrantes si falta el materno. */
export function formatearNombre(persona: {
  nombres: string;
  apellidoPaterno: string;
  apellidoMaterno?: string | null;
}): string {
  return `${persona.nombres} ${persona.apellidoPaterno} ${persona.apellidoMaterno || ''}`.trim();
}

/**
 * Cursos que el docente puede enseñar. Con `vigentes` (el año elegido en el filtro) solo quedan los cursos
 * vigentes en ese año; sin él, todos.
 */
export function cursosDelDocente(
  doc: DocenteItem,
  vigentes: ReadonlySet<string> | null,
): Array<{ id: string; nombre: string; codigo?: string }> {
  if (doc.componentesCurriculares && doc.componentesCurriculares.length > 0) {
    return doc.componentesCurriculares.filter((curso) => !vigentes || vigentes.has(curso.id));
  }
  if (doc.docente_componente && doc.docente_componente.length > 0) {
    return doc.docente_componente
      .filter((dc) => !vigentes || vigentes.has(dc.componente_curricular_id))
      .map((dc) => ({
        id: dc.componente_curricular.id,
        nombre: dc.componente_curricular.nombre,
        codigo: dc.componente_curricular.codigo,
      }));
  }
  return [];
}

/** Apoderados del estudiante, con su parentesco y si es el principal; la API los envía en dos formas. */
export function apoderadosDelEstudiante(
  est: EstudianteItem,
): Array<{ id?: string; nombreCompleto: string; parentesco: string; esPrincipal?: boolean }> {
  if (est.apoderados && est.apoderados.length > 0) {
    return est.apoderados.map((a) => ({
      id: a.id,
      parentesco: a.parentesco,
      esPrincipal: a.esPrincipal ?? a.es_principal,
      nombreCompleto: a.persona
        ? `${a.persona.nombres} ${a.persona.apellidoPaterno} ${a.persona.apellidoMaterno || ''}`.trim()
        : 'Apoderado',
    }));
  }
  if (est.estudiante_apoderado && est.estudiante_apoderado.length > 0) {
    return est.estudiante_apoderado.map((ea) => ({
      id: ea.apoderado?.id,
      parentesco: ea.parentesco,
      esPrincipal: ea.es_principal ?? ea.esPrincipal,
      nombreCompleto: ea.apoderado?.persona
        ? `${ea.apoderado.persona.nombres} ${ea.apoderado.persona.apellidoPaterno}`.trim()
        : 'Apoderado',
    }));
  }
  return [];
}

/** Estudiantes a cargo del apoderado, con su parentesco; la API los envía en dos formas. */
export function estudiantesDelApoderado(
  apod: ApoderadoItem,
): Array<{ id?: string; nombreCompleto: string; parentesco: string; codigoEstudiante?: string }> {
  if (apod.estudiantes && apod.estudiantes.length > 0) {
    return apod.estudiantes.map((e) => ({
      id: e.id,
      codigoEstudiante: e.codigoEstudiante,
      parentesco: e.parentesco,
      nombreCompleto: e.persona
        ? `${e.persona.nombres} ${e.persona.apellidoPaterno} ${e.persona.apellidoMaterno || ''}`.trim()
        : 'Estudiante',
    }));
  }
  if (apod.estudiante_apoderado && apod.estudiante_apoderado.length > 0) {
    return apod.estudiante_apoderado.map((ea) => ({
      id: ea.estudiante?.id,
      codigoEstudiante: ea.estudiante?.codigoEstudiante ?? ea.estudiante?.codigo_estudiante,
      parentesco: ea.parentesco,
      nombreCompleto: ea.estudiante?.persona
        ? `${ea.estudiante.persona.nombres} ${ea.estudiante.persona.apellidoPaterno}`.trim()
        : 'Estudiante',
    }));
  }
  return [];
}
