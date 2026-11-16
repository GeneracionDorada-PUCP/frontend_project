/** Etiqueta legible de cada estado de cuenta que envía el servidor. */
const ETIQUETA_CUENTA: Record<string, string> = {
  ACTIVA: 'Activa',
  PENDIENTE: 'Pendiente',
  BLOQUEADA: 'Bloqueada',
  INACTIVA: 'Inactiva',
};

/** Texto del estado de una cuenta; un estado desconocido se muestra tal cual y `null` como «Sin estado». */
export function etiquetaEstadoCuenta(estado: string | null): string {
  return ETIQUETA_CUENTA[estado ?? ''] ?? estado ?? 'Sin estado';
}
