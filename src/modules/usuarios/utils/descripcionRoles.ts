import type { RolNombre } from '../types/usuarios';

/**
 * Frase de una línea de cada rol gestionable, igual en la ventana de roles y en el registro de personas. Debe
 * coincidir con lo que el rol puede hacer en el menú: la asistencia de una sección es del rol Tutor, no del Docente.
 */
export const DESCRIPCION_DE_ROL: Partial<Record<RolNombre, string>> = {
  Director:
    'Dirige la institución: configura la estructura escolar, el año y los pagos, y supervisa lo académico y la asistencia. Solo puede haber uno activo.',
  Administrador: 'Gestiona usuarios, matrículas, pagos y el armado de horarios.',
  Docente: 'Dicta sus cursos, registra entregables y califica. Consulta su horario.',
  Apoderado: 'Ve a sus hijos matriculados y consulta pensiones.',
};
