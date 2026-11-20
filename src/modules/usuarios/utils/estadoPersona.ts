import type { EstadoBadge } from '@/shared/components/data/estados';
import type { OpcionSelect } from '@/shared/components/forms/tipos';

import type { EstadoPersona } from '../types/usuarios';

/** Perfil de la lista donde se pinta el estado; solo cambia el texto de ayuda del estudiante inactivo. */
export type PerfilConEstado = 'docente' | 'estudiante' | 'apoderado' | 'administrativo';

/** Opciones del filtro «Estado» de las tablas de personas. */
export type FiltroEstado = 'todos' | 'activos' | 'pendientes' | 'bloqueados' | 'inactivos';

const ETIQUETA: Record<EstadoPersona, string> = {
  ACTIVO: 'Activo',
  INACTIVO: 'Inactivo',
  PENDIENTE: 'Pendiente',
  BLOQUEADO: 'Bloqueado',
};

const BADGE: Record<EstadoPersona, EstadoBadge> = {
  ACTIVO: 'activo',
  INACTIVO: 'inactivo',
  PENDIENTE: 'pendiente',
  BLOQUEADO: 'moroso',
};

const ESTADO_DE_FILTRO: Record<Exclude<FiltroEstado, 'todos'>, EstadoPersona> = {
  activos: 'ACTIVO',
  inactivos: 'INACTIVO',
  pendientes: 'PENDIENTE',
  bloqueados: 'BLOQUEADO',
};

const AYUDA_ESTUDIANTE_INACTIVO = 'No tiene matrícula vigente en el año escolar activo';

/**
 * Pastilla del estado que el servidor calculó. Sin estado (sin cuenta, sin año escolar activo o porque quien
 * consulta no lo ve) no hay pastilla: no se inventa uno.
 */
export function pastillaDeEstado(
  estado: EstadoPersona | null | undefined,
  perfil: PerfilConEstado,
): { estado: EstadoBadge; etiqueta: string; ayuda?: string } | null {
  if (!estado) {
    return null;
  }
  const pastilla = { estado: BADGE[estado], etiqueta: ETIQUETA[estado] };
  return perfil === 'estudiante' && estado === 'INACTIVO'
    ? { ...pastilla, ayuda: AYUDA_ESTUDIANTE_INACTIVO }
    : pastilla;
}

/** Deja las personas cuyo estado coincide con el filtro; «todos» no filtra. */
export function filtrarPorEstado<T extends { estado?: EstadoPersona | null }>(
  personas: T[],
  filtro: FiltroEstado,
): T[] {
  return filtro === 'todos'
    ? personas
    : personas.filter((persona) => persona.estado === ESTADO_DE_FILTRO[filtro]);
}

/** Opciones que comparten los perfiles con cuenta, en el mismo orden; cada perfil suma solo lo suyo. */
const COMUNES: OpcionSelect[] = [
  { valor: 'todos', etiqueta: 'Todos' },
  { valor: 'activos', etiqueta: 'Activos' },
  { valor: 'pendientes', etiqueta: 'Pendientes' },
  { valor: 'bloqueados', etiqueta: 'Bloqueados' },
];

const INACTIVOS: OpcionSelect = { valor: 'inactivos', etiqueta: 'Inactivos' };

/** El docente puede estar inactivo (por ejemplo, de licencia). */
export const OPCIONES_FILTRO_DOCENTE: OpcionSelect[] = [...COMUNES, INACTIVOS];

/** El apoderado solo tiene los estados de su cuenta. */
export const OPCIONES_FILTRO_APODERADO: OpcionSelect[] = [...COMUNES];

/** El personal administrativo se lista aparte, con los mismos estados que el docente. */
export const OPCIONES_FILTRO_ADMINISTRATIVO: OpcionSelect[] = [...COMUNES, INACTIVOS];

/** El estudiante no tiene cuenta: solo está activo o inactivo según su matrícula. */
export const OPCIONES_FILTRO_ESTUDIANTE: OpcionSelect[] = [
  { valor: 'todos', etiqueta: 'Todos' },
  { valor: 'activos', etiqueta: 'Activos' },
  INACTIVOS,
];
