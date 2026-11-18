import type { Espacio } from '../types/Espacio';
import type { Grado, SeccionGradoAnio } from '../types/EstructuraEscolar';

export interface FormularioSeccion {
  nombre: string;
  aforo: string;
  gradoId: string;
  tutorDocenteId: string;
  /** Espacio (aula) base; vacío o ausente si la sección no tiene. */
  espacioId?: string;
}

export function validarSeccion(
  datos: FormularioSeccion,
  grados: Grado[],
  secciones: SeccionGradoAnio[],
  seccionId?: string,
  espacios: Espacio[] = [],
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
  const errorAula = validarAulaBase(datos, aforo, secciones, seccionId, espacios);
  if (errorAula) {
    errores.espacioId = errorAula;
  }
  return errores;
}

/** El aula base debe alcanzar para el aforo y no ser el aula base de otra sección del año. */
function validarAulaBase(
  datos: FormularioSeccion,
  aforo: number,
  secciones: SeccionGradoAnio[],
  seccionId: string | undefined,
  espacios: Espacio[],
): string | undefined {
  if (!datos.espacioId) {
    return undefined;
  }
  if (secciones.some((s) => s.id !== seccionId && s.espacioId === datos.espacioId)) {
    return 'Esta aula ya es el aula base de otra sección de este año.';
  }
  const aula = espacios.find((e) => e.id === datos.espacioId);
  if (aula && Number.isSafeInteger(aforo) && aforo > aula.capacidad) {
    return `La capacidad del aula (${aula.capacidad}) no alcanza para el aforo (${aforo}).`;
  }
  return undefined;
}

/** Las secciones cuyo tutor tiene el perfil de docente inactivo (por ejemplo, de licencia). */
export function seccionesConTutorInactivo(secciones: SeccionGradoAnio[]): SeccionGradoAnio[] {
  return secciones.filter((seccion) => seccion.docente?.activo === false);
}

/**
 * Aviso para quien configura las secciones: un tutor inactivo conserva su tutoría, pero no puede registrar
 * asistencia, así que hay que cambiarlo a mano (no se libera solo).
 */
export function textoAvisoTutorInactivo(secciones: SeccionGradoAnio[]): string {
  const etiqueta = (s: SeccionGradoAnio): string =>
    `${s.grado?.nombre ?? 'Grado'} ${s.nombre} (${nombreTutor(s)})`;
  const accion = 'Cambie el tutor desde «Editar sección».';
  if (secciones.length === 1) {
    return `El tutor de la sección ${etiqueta(secciones[0]!)} está inactivo y no puede registrar su asistencia. ${accion}`;
  }
  return `El tutor de ${secciones.length} secciones está inactivo y no puede registrar su asistencia: ${secciones.map(etiqueta).join(', ')}. ${accion}`;
}

/** Las secciones que todavía no tienen aula base. */
export function seccionesSinAulaBase(secciones: SeccionGradoAnio[]): SeccionGradoAnio[] {
  return secciones.filter((seccion) => !seccion.espacioId);
}

/**
 * Recordatorio para quien configura las secciones: el horario muestra el aula de cada clase (la suya o, si no
 * tiene, el aula base de la sección) y no se puede aprobar si falta.
 */
export function textoAvisoAulaBase(secciones: SeccionGradoAnio[]): string {
  const maximo = 5;
  const etiqueta = (s: SeccionGradoAnio): string => `${s.grado?.nombre ?? 'Grado'} ${s.nombre}`;
  const lista = secciones.slice(0, maximo).map(etiqueta).join(', ');
  const resto = secciones.length > maximo ? ` y ${secciones.length - maximo} más` : '';
  const motivo =
    'Asígnela desde «Editar sección»: el horario necesita el aula de cada sección y no se podrá aprobar sin ella.';
  if (secciones.length === 1) {
    return `Falta el aula base en 1 sección: ${lista}. ${motivo}`;
  }
  return `Faltan aulas base en ${secciones.length} secciones: ${lista}${resto}. ${motivo}`;
}

export function nombreTutor(seccion: SeccionGradoAnio): string {
  const persona = seccion.docente?.persona;
  return persona
    ? `${persona.nombres} ${persona.apellidoPaterno} ${persona.apellidoMaterno ?? ''}`.trim()
    : seccion.tutorDocenteId
      ? 'Tutor asignado'
      : 'Sin tutor asignado';
}
