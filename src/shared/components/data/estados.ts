/** Tonos de color disponibles para una pastilla de estado. */
export type TonoEstado = 'exito' | 'advertencia' | 'error' | 'info' | 'neutro';

export interface DefinicionEstado {
  etiqueta: string;
  tono: TonoEstado;
}

/** Estados que reconoce el Estándar GUI v3.0, con el texto y el tono que les corresponden. */
export const ESTADOS = {
  activo: { etiqueta: 'Activo', tono: 'exito' },
  pagado: { etiqueta: 'Pagado', tono: 'exito' },
  presente: { etiqueta: 'Presente', tono: 'exito' },
  pendiente: { etiqueta: 'Pendiente', tono: 'advertencia' },
  tardanza: { etiqueta: 'Tardanza', tono: 'advertencia' },
  moroso: { etiqueta: 'Moroso', tono: 'error' },
  falta: { etiqueta: 'Falta', tono: 'error' },
  justificado: { etiqueta: 'Justificado', tono: 'info' },
  inactivo: { etiqueta: 'Inactivo', tono: 'neutro' },
  retirado: { etiqueta: 'Retirado', tono: 'neutro' },
} as const satisfies Record<string, DefinicionEstado>;

export type EstadoBadge = keyof typeof ESTADOS;
