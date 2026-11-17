import type { EstadoBadge } from '@/shared/components/data/estados';

/**
 * Estado con el que se muestra a un docente en su tabla. Reúne el del perfil (activo o inactivo) y el de su
 * cuenta de acceso (pendiente o bloqueada): solo los docentes tienen estado propio, por eso se ve ahí.
 */
export type EstadoDocente = 'activo' | 'inactivo' | 'pendiente' | 'bloqueado';

/** Opciones del filtro «Estado» de la tabla de docentes. */
export type FiltroEstadoDocente = 'todos' | 'activos' | 'inactivos' | 'pendientes' | 'bloqueados';

export const ETIQUETA_ESTADO_DOCENTE: Record<EstadoDocente, string> = {
  activo: 'Activo',
  inactivo: 'Inactivo',
  pendiente: 'Pendiente',
  bloqueado: 'Bloqueado',
};

export const BADGE_ESTADO_DOCENTE: Record<EstadoDocente, EstadoBadge> = {
  activo: 'activo',
  inactivo: 'inactivo',
  pendiente: 'pendiente',
  bloqueado: 'moroso',
};

const ESTADO_DE_FILTRO: Record<Exclude<FiltroEstadoDocente, 'todos'>, EstadoDocente> = {
  activos: 'activo',
  inactivos: 'inactivo',
  pendientes: 'pendiente',
  bloqueados: 'bloqueado',
};

/**
 * Estado que se muestra. Una cuenta bloqueada manda sobre todo lo demás; después, un docente inactivo; después,
 * una cuenta pendiente de su primer acceso. Sin dato de la cuenta (sin cuenta, o quien consulta no la ve),
 * vale el estado del perfil.
 */
export function estadoDeDocente(docente: {
  activo: boolean;
  estadoCuenta?: string | null;
}): EstadoDocente {
  if (docente.estadoCuenta === 'BLOQUEADA') {
    return 'bloqueado';
  }
  if (!docente.activo) {
    return 'inactivo';
  }
  return docente.estadoCuenta === 'PENDIENTE' ? 'pendiente' : 'activo';
}

/** Valor del parámetro `activo` de la consulta: solo «activos» e «inactivos» lo usan; el resto se filtra aquí. */
export function activoParaServidor(filtro: FiltroEstadoDocente): boolean | undefined {
  if (filtro === 'activos') {
    return true;
  }
  return filtro === 'inactivos' ? false : undefined;
}

/** Deja los docentes cuyo estado mostrado coincide con el filtro; «todos» no filtra. */
export function filtrarPorEstado<T extends { activo: boolean; estadoCuenta?: string | null }>(
  docentes: T[],
  filtro: FiltroEstadoDocente,
): T[] {
  return filtro === 'todos'
    ? docentes
    : docentes.filter((docente) => estadoDeDocente(docente) === ESTADO_DE_FILTRO[filtro]);
}
