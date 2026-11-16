import type { Grado, SeccionGradoAnio } from '../types/EstructuraEscolar';

export interface FormularioSeccion {
  nombre: string;
  aforo: string;
  gradoId: string;
  tutorDocenteId: string;
}

export function validarSeccion(
  datos: FormularioSeccion,
  grados: Grado[],
  secciones: SeccionGradoAnio[],
  seccionId?: string,
): Partial<Record<keyof FormularioSeccion, string>> {
  const errores: Partial<Record<keyof FormularioSeccion, string>> = {};
  const nombre = datos.nombre.trim();
  if (!nombre) {
    errores.nombre = 'Ingrese el nombre de la sección.';
  } else if (nombre.length > 100) {
    errores.nombre = 'El nombre no debe superar los 100 caracteres.';
  } else if (
    secciones.some(
      (s) =>
        s.id !== seccionId &&
        s.gradoId === datos.gradoId &&
        s.nombre.trim().toLocaleLowerCase('es') === nombre.toLocaleLowerCase('es'),
    )
  ) {
    errores.nombre = 'Ya existe una sección con ese nombre en este grado y año escolar.';
  }
  if (!seccionId && !grados.some((g) => g.id === datos.gradoId && g.vigente)) {
    errores.gradoId = 'Seleccione un grado vigente.';
  }
  const aforo = Number(datos.aforo);
  if (!datos.aforo.trim() || !Number.isSafeInteger(aforo) || aforo < 1) {
    errores.aforo = 'El aforo debe ser un número entero mayor a cero.';
  }
  if (
    datos.tutorDocenteId &&
    secciones.some((s) => s.id !== seccionId && s.tutorDocenteId === datos.tutorDocenteId)
  ) {
    errores.tutorDocenteId = 'Este docente ya tiene una tutoría en otra sección de este año.';
  }
  return errores;
}

export function nombreTutor(seccion: SeccionGradoAnio): string {
  const persona = seccion.docente?.persona;
  return persona
    ? `${persona.nombres} ${persona.apellidoPaterno} ${persona.apellidoMaterno ?? ''}`.trim()
    : seccion.tutorDocenteId
      ? 'Tutor asignado'
      : 'Sin tutor asignado';
}
