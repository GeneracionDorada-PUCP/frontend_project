/** Tonos de color disponibles para una pastilla de estado. */
export type TonoEstado = 'exito' | 'advertencia' | 'error' | 'info' | 'neutro';

export interface DefinicionEstado {
  etiqueta: string;
  tono: TonoEstado;
}

/** Estados y niveles de logro que reconoce el Estándar GUI v4.0 (Secciones 2.2 y 5.2). */
export const ESTADOS = {
  // 2.2.1 Estados administrativos y financieros
  activo: { etiqueta: 'Activo', tono: 'exito' },
  pagado: { etiqueta: 'Pagado', tono: 'exito' },
  pendiente: { etiqueta: 'Pendiente', tono: 'advertencia' },
  moroso: { etiqueta: 'Moroso', tono: 'error' },
  inactivo: { etiqueta: 'Inactivo', tono: 'neutro' },
  retirado: { etiqueta: 'Retirado', tono: 'neutro' },

  // 2.2.2 Estados de asistencia
  presente: { etiqueta: 'Presente', tono: 'exito' },
  tardanza: { etiqueta: 'Tardanza', tono: 'advertencia' },
  falta: { etiqueta: 'Falta', tono: 'error' },
  justificado: { etiqueta: 'Justificado', tono: 'info' },

  // 2.2.3 Niveles de logro CNEB
  ad: { etiqueta: 'AD', tono: 'info' },
  a: { etiqueta: 'A', tono: 'exito' },
  b: { etiqueta: 'B', tono: 'advertencia' },
  c: { etiqueta: 'C', tono: 'error' },
  exonerado: { etiqueta: 'Exonerado', tono: 'neutro' },
} as const satisfies Record<string, DefinicionEstado>;

export type EstadoBadge = keyof typeof ESTADOS;
