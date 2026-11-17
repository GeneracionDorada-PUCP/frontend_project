import type { OpcionSelect } from '@/shared/components/forms/tipos';

/**
 * Opciones del filtro «Estado» que comparten todos los perfiles con estado, en el mismo orden; cada perfil
 * suma al final solo lo que le corresponde.
 */
const COMUNES: OpcionSelect[] = [
  { valor: 'todos', etiqueta: 'Todos' },
  { valor: 'activos', etiqueta: 'Activos' },
  { valor: 'pendientes', etiqueta: 'Pendientes' },
  { valor: 'bloqueados', etiqueta: 'Bloqueados' },
];

const INACTIVOS: OpcionSelect = { valor: 'inactivos', etiqueta: 'Inactivos' };

/** El docente puede estar dado de baja (inactivo). */
export const OPCIONES_FILTRO_DOCENTE: OpcionSelect[] = [...COMUNES, INACTIVOS];

/** El apoderado no suma nada: solo tiene los estados comunes. */
export const OPCIONES_FILTRO_APODERADO: OpcionSelect[] = [...COMUNES];

/** La cuenta de un administrativo puede estar inactiva; siempre tiene cuenta. */
export const OPCIONES_FILTRO_ADMINISTRATIVO: OpcionSelect[] = [...COMUNES, INACTIVOS];
