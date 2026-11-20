/** Datos de una persona que alcanzan para armar su nombre. */
export interface NombrePersona {
  nombres: string;
  apellidoPaterno: string;
  apellidoMaterno?: string | null;
}

/**
 * Nombre como se muestra en las listas y tablas: `Nombres Apellido Paterno Apellido Materno`. El apellido
 * materno puede faltar y no deja espacios de más.
 */
export function nombreCompleto(persona: NombrePersona): string {
  return [persona.nombres, persona.apellidoPaterno, persona.apellidoMaterno]
    .filter(Boolean)
    .join(' ');
}

/** Iniciales para el avatar: primera letra del nombre y del apellido paterno. */
export function iniciales(persona: Pick<NombrePersona, 'nombres' | 'apellidoPaterno'>): string {
  return `${persona.nombres.charAt(0)}${persona.apellidoPaterno.charAt(0)}`.toUpperCase();
}
