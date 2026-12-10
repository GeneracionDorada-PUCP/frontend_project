import type { TipoPago } from '@/modules/matricula/types/Matricula';

// ---------- Años y filtros ----------

/** Año escolar que se puede consultar en las pantallas financieras. */
export interface AnioFinanciero {
  id: string;
  anio: number;
  estado: 'POR_ABRIR' | 'ACTIVO' | 'CERRADO';
}

// ---------- Cobros adicionales (AD-H11) ----------

/** Situación de un alumno frente a un cobro adicional. */
export type EstadoAlumnoCobro = 'PAGADO' | 'PENDIENTE' | 'NO_PARTICIPANTE';

export interface SeccionCobro {
  id: string;
  nombre: string;
  grado: string;
}

/** Cobro adicional (actividad) con sus totales. */
export interface CobroAdicional {
  id: string;
  nombre: string;
  descripcion: string | null;
  monto: number;
  fechaInicioPago: string;
  fechaLimitePago: string;
  fechaCreacion: string;
  estado: 'VIGENTE' | 'CERRADO';
  secciones: SeccionCobro[];
  totalAlumnos: number;
  pagados: number;
  pendientes: number;
  noParticipantes: number;
  montoRecaudado: number;
  montoPorCobrar: number;
}

/** Alumno asignado a un cobro adicional con su situación de pago. */
export interface AlumnoCobro {
  obligacionId: string;
  matriculaId: string;
  estudianteId: string;
  codigoEstudiante: string;
  estudiante: string;
  grado: string;
  seccion: string;
  estado: EstadoAlumnoCobro;
  monto: number;
  fechaPago: string | null;
  comprobanteId: string | null;
}

export interface DetalleCobroAdicional extends CobroAdicional {
  alumnos: AlumnoCobro[];
}

/** Alumno que puede recibir un cobro adicional. */
export interface CandidatoCobro {
  matriculaId: string;
  codigoEstudiante: string;
  estudiante: string;
  seccionId: string;
  seccion: string;
  grado: string;
}

/** Datos para publicar un cobro adicional; coinciden con CreateCobroAdicionalDto. */
export interface CreateCobroAdicionalDto {
  anioEscolarId: string;
  nombre: string;
  descripcion?: string;
  monto: number;
  fechaInicioPago?: string;
  fechaLimitePago: string;
  seccionIds: string[];
  matriculasExcluidas: string[];
}

// ---------- Reporte de pagos (AD-H12) ----------

/** Estado de una obligación en el reporte. */
export type EstadoReporte = 'PAGADO' | 'PENDIENTE' | 'VENCIDO' | 'NO_PARTICIPANTE';

export type SituacionFinanciera = 'AL_DIA' | 'POR_PAGAR' | 'CON_DEUDA_VENCIDA';

export interface TotalesReporte {
  cantidad: number;
  montoEmitido: number;
  montoRecaudado: number;
  montoPendiente: number;
  montoVencido: number;
  moraTotal: number;
  cantidadPagadas: number;
  cantidadPendientes: number;
  cantidadVencidas: number;
  cantidadNoParticipantes: number;
}

export interface TotalesPorTipo extends TotalesReporte {
  tipoPago: TipoPago;
}

export interface FilaReporteEstudiante extends TotalesReporte {
  matriculaId: string;
  estudianteId: string;
  codigoEstudiante: string;
  estudiante: string;
  grado: string;
  seccion: string;
  situacion: SituacionFinanciera;
}

export interface ReportePagos {
  anioEscolarId: string;
  anio: number;
  fechaCorte: string;
  resumen: TotalesReporte;
  porTipo: TotalesPorTipo[];
  estudiantes: FilaReporteEstudiante[];
}

/** Filtros del reporte; coinciden con FilterReportePagosDto. */
export interface FiltroReportePagos {
  anioEscolarId?: string;
  gradoId?: string;
  seccionId?: string;
  tipoPago?: TipoPago | '';
  estado?: EstadoReporte | '';
  buscar?: string;
  fechaDesde?: string;
  fechaHasta?: string;
}

export interface ObligacionReporte {
  id: string;
  concepto: string;
  tipoPago: TipoPago;
  numeroCuota: number | null;
  fechaLimitePago: string;
  montoBase: number;
  descuento: number;
  mora: number;
  montoTotal: number;
  estado: EstadoReporte;
  fechaPago: string | null;
  codigoOperacion: string | null;
  comprobanteId: string | null;
}

export interface DetalleFinancieroEstudiante {
  matriculaId: string;
  anio: number;
  estudianteId: string;
  codigoEstudiante: string;
  estudiante: string;
  dni: string;
  grado: string;
  seccion: string;
  porcentajeDescuento: number;
  apoderado: string | null;
  correoApoderado: string | null;
  telefonoApoderado: string | null;
  totales: TotalesReporte;
  obligaciones: ObligacionReporte[];
}

/** Medio con el que la familia pagó en el colegio (sin pasar por la pasarela). */
export type MedioPagoManual = 'EFECTIVO' | 'TRANSFERENCIA' | 'DEPOSITO';

export interface PagoManual {
  medioPago: MedioPagoManual;
  numeroOperacion?: string;
}
