import type {
  EstadoProceso,
  Parentesco,
  ResultadoPromocion,
  TipoSolicitud,
} from '@/modules/matricula/types/Matricula';
import type { EstadoCobro } from '@/modules/financiero/types/Pago';

const FORMATO_SOLES = new Intl.NumberFormat('es-PE', {
  style: 'currency',
  currency: 'PEN',
  minimumFractionDigits: 2,
});

/** Muestra un monto como "S/ 1,234.50". */
export function formatearSoles(monto: number | null | undefined): string {
  return monto === null || monto === undefined ? '—' : FORMATO_SOLES.format(monto);
}

/**
 * Formatea una fecha sin hora (columnas `date`). El backend la envía a medianoche UTC, por eso se
 * formatea en UTC: en Lima (UTC-5) se mostraría el día anterior.
 */
export function formatearFecha(fecha: string | null | undefined): string {
  if (!fecha) {
    return '—';
  }
  return new Date(fecha).toLocaleDateString('es-PE', {
    timeZone: 'UTC',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

/**
 * Formatea solo el día de un instante (columnas con hora, como la fecha de pago) en la zona
 * horaria del navegador. A diferencia de `formatearFecha`, un pago hecho en Lima a las 19:30 se
 * muestra con su día local y no con el siguiente.
 */
export function formatearFechaDeInstante(fecha: string | null | undefined): string {
  if (!fecha) {
    return '—';
  }
  return new Date(fecha).toLocaleDateString('es-PE', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

/** Formatea fecha y hora en la zona horaria del navegador. */
export function formatearFechaHora(fecha: string | null | undefined): string {
  if (!fecha) {
    return '—';
  }
  return new Date(fecha).toLocaleString('es-PE', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/** "Nombres Apellido Paterno Apellido Materno" */
export function nombreCompleto(persona: {
  nombres: string;
  apellidoPaterno: string;
  apellidoMaterno?: string | null;
}): string {
  return [persona.nombres, persona.apellidoPaterno, persona.apellidoMaterno]
    .filter(Boolean)
    .join(' ');
}

/** Iniciales para el avatar: primera letra del nombre y del apellido paterno. */
export function iniciales(persona: { nombres: string; apellidoPaterno: string }): string {
  return `${persona.nombres.charAt(0)}${persona.apellidoPaterno.charAt(0)}`.toUpperCase();
}

/** Valor de un campo de la ficha listo para mostrar. */
export function formatearValorCampo(
  clave: string,
  valor: string | number | boolean | null | undefined,
): string {
  if (valor === null || valor === undefined || valor === '') {
    return clave.startsWith('alergias') || clave.startsWith('condiciones')
      ? 'Ninguna reportada'
      : '—';
  }
  if (typeof valor === 'boolean') {
    return valor ? 'Solicitada' : 'No solicitada';
  }
  if (clave.endsWith('parentesco')) {
    return ETIQUETA_PARENTESCO[valor as Parentesco] ?? String(valor);
  }
  return String(valor);
}

/** "Apellido Paterno Apellido Materno, Nombres" */
export function nombreFormal(persona: {
  nombres: string;
  apellidoPaterno: string;
  apellidoMaterno?: string | null;
}): string {
  const apellidos = [persona.apellidoPaterno, persona.apellidoMaterno].filter(Boolean).join(' ');
  return `${apellidos}, ${persona.nombres}`;
}

/** Texto de cada etapa del proceso de matrícula (AD-H06: "Matriculado / Pagado"). */
// En src/modules/matricula/utils/formato.ts

export const ETIQUETA_ESTADO_PROCESO: Record<EstadoProceso, string> = {
  SIN_INICIAR: 'Pendiente actualización datos',
  OBSERVADA: 'Pendiente de modificación de datos', // <-- Texto exacto solicitado
  PENDIENTE_VALIDACION: 'Pendiente de validación',
  PENDIENTE_PAGO: 'Pendiente de pago',
  MATRICULADO: 'Matriculado',
  CONFIRMADA: 'Confirmada',
  ANULADA: 'Anulada',
  RETIRADO: 'Retirado',
};

export const ETIQUETA_ETAPA_CONTINUIDAD: Record<string, string> = {
  PENDIENTE_CONFIRMACION_FICHA: 'Pend. Confirmación Ficha',
  PENDIENTE_VALIDACION_FICHA: 'Pend. Validación Ficha',
  PENDIENTE_VALIDACION_DESCUENTO: 'Pend. Validación Descuento',
  PENDIENTE_PAGO: 'Pendiente de pago',
  CONFIRMADA: 'Confirmada',
};

/** Texto del resultado de promoción que registra Académico (AC-H27). */
export const ETIQUETA_RESULTADO_PROMOCION: Record<ResultadoPromocion, string> = {
  PROMOVIDO: 'Promovido',
  REQUIERE_RECUPERACION: 'Requiere recuperación',
  PERMANECE: 'Permanece en el grado',
  PENDIENTE_VALIDACION: 'Resultado por validar',
  NO_PROMOVIDO: 'Permanece en el grado',
};

export const ETIQUETA_ESTADO_COBRO: Record<EstadoCobro, string> = {
  PENDIENTE: 'Pendiente',
  PAGADO: 'Pagado',
  VENCIDO: 'Vencido',
  NO_PARTICIPANTE: 'No cancelado',
};

export const ETIQUETA_TIPO_SOLICITUD: Record<TipoSolicitud, string> = {
  CONTINUIDAD: 'Continuidad',
  ADMISION: 'Estudiante nuevo',
};

export const ETIQUETA_PARENTESCO: Record<Parentesco, string> = {
  MADRE: 'Madre',
  PADRE: 'Padre',
  TUTOR_LEGAL: 'Tutor legal',
  ABUELO_A: 'Abuelo(a)',
  HERMANO_A: 'Hermano(a)',
  TIO_A: 'Tío(a)',
  OTRO: 'Otro',
};

/** Tamaño de archivo legible: "1.2 MB". */
export function formatearTamano(bytes: number): string {
  if (bytes < 1024) {
    return `${bytes} B`;
  }
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(0)} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** "Hoy", "Hace 1 día" o "Hace N días" desde la fecha indicada. */
export function tiempoRelativo(fecha: string | null | undefined, ahora = new Date()): string {
  if (!fecha) {
    return '';
  }
  const inicioDia = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const dias = Math.round((inicioDia(ahora) - inicioDia(new Date(fecha))) / 86_400_000);
  if (dias <= 0) {
    return 'Hoy';
  }
  return dias === 1 ? 'Hace 1 día' : `Hace ${dias} días`;
}

/** Días calendario desde hoy hasta una fecha sin hora (negativo si ya pasó). */
export function diasHasta(fecha: string, ahora = new Date()): number {
  const limite = new Date(fecha);
  const hoy = Date.UTC(ahora.getFullYear(), ahora.getMonth(), ahora.getDate());
  return Math.round((limite.getTime() - hoy) / 86_400_000);
}
