import type { EstadoBadge } from '@/shared/components/data/estados';

/**
 * Estado con el que se muestra a una persona cuyo único estado que puede cambiar es el de su cuenta de acceso
 * (apoderados y administrativos). Toda persona se registra con un correo de acceso, así que una persona sin
 * cuenta es un caso anormal: no tiene estado y la celda queda vacía, no se le inventa uno.
 */
export type EstadoPorCuenta = 'activo' | 'pendiente' | 'bloqueado' | 'inactivo';

/** Opciones del filtro «Estado» de las tablas que muestran el estado de la cuenta. */
export type FiltroEstadoPorCuenta = 'todos' | 'activos' | 'pendientes' | 'bloqueados' | 'inactivos';

export const ETIQUETA_ESTADO_POR_CUENTA: Record<EstadoPorCuenta, string> = {
  activo: 'Activo',
  pendiente: 'Pendiente',
  bloqueado: 'Bloqueado',
  inactivo: 'Inactivo',
};

export const BADGE_ESTADO_POR_CUENTA: Record<EstadoPorCuenta, EstadoBadge> = {
  activo: 'activo',
  pendiente: 'pendiente',
  bloqueado: 'moroso',
  inactivo: 'inactivo',
};

const ESTADO_POR_CUENTA: Record<string, EstadoPorCuenta> = {
  ACTIVA: 'activo',
  PENDIENTE: 'pendiente',
  BLOQUEADA: 'bloqueado',
  INACTIVA: 'inactivo',
};

const ESTADO_DE_FILTRO: Record<Exclude<FiltroEstadoPorCuenta, 'todos'>, EstadoPorCuenta> = {
  activos: 'activo',
  pendientes: 'pendiente',
  bloqueados: 'bloqueado',
  inactivos: 'inactivo',
};

/** Estado que se muestra según el de la cuenta; sin cuenta, o sin el dato (quien consulta no lo ve), no hay estado. */
export function estadoPorCuenta(estadoCuenta: string | null | undefined): EstadoPorCuenta | null {
  return ESTADO_POR_CUENTA[estadoCuenta ?? ''] ?? null;
}

/** Pastilla del estado de la cuenta, o `null` si no hay estado que mostrar. */
export function pastillaPorCuenta(
  estadoCuenta: string | null | undefined,
): { estado: EstadoBadge; etiqueta: string } | null {
  const estado = estadoPorCuenta(estadoCuenta);
  return estado === null
    ? null
    : { estado: BADGE_ESTADO_POR_CUENTA[estado], etiqueta: ETIQUETA_ESTADO_POR_CUENTA[estado] };
}

/** Deja las personas cuyo estado mostrado coincide con el filtro; «todos» no filtra. */
export function filtrarPorEstadoDeCuenta<T extends { estadoCuenta?: string | null }>(
  personas: T[],
  filtro: FiltroEstadoPorCuenta,
): T[] {
  return filtro === 'todos'
    ? personas
    : personas.filter(
        (persona) => estadoPorCuenta(persona.estadoCuenta) === ESTADO_DE_FILTRO[filtro],
      );
}
