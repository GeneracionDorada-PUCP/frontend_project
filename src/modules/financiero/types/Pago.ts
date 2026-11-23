import type { EstadoProceso, TipoPago } from '@/modules/matricula/types/Matricula';

/** Estado de un cobro tal como lo ve la familia. */
export type EstadoCobro = 'PENDIENTE' | 'PAGADO' | 'VENCIDO' | 'NO_PARTICIPANTE';

/** Cobro del estado de cuenta (derecho de matrícula, pensión o actividad). */
export interface Cobro {
  id: string;
  concepto: string;
  tipoPago: TipoPago;
  numeroCuota: number | null;
  montoBase: number;
  descuento: number;
  mora: number;
  montoTotal: number;
  fechaLimitePago: string;
  fechaPago: string | null;
  estado: EstadoCobro;
  pagable: boolean;
  motivoNoPagable: string | null;
  comprobanteId: string | null;
}

export interface PeriodoCuenta {
  anioEscolarId: string;
  anio: number;
}

/** Estado de cuenta de un hijo en un periodo ("Pagos y pensiones"). */
export interface EstadoCuenta {
  estudianteId: string;
  codigoEstudiante: string;
  nombres: string;
  apellidoPaterno: string;
  apellidoMaterno: string | null;
  periodos: PeriodoCuenta[];
  anioEscolarId: string | null;
  anio: number | null;
  matriculaId: string | null;
  estadoMatricula: EstadoProceso | null;
  grado: string | null;
  seccion: string | null;
  porcentajeDescuento: number;
  /** Motivo del descuento (AD-H04); visible para el apoderado. */
  motivoDescuento: string | null;
  matricula: Cobro[];
  pensiones: Cobro[];
  actividades: Cobro[];
}

/** Detalle de un cobro antes de pagarlo. */
export interface DetalleCobro extends Cobro {
  matriculaId: string;
  anio: number;
  estudianteId: string;
  estudiante: string;
  grado: string | null;
  seccion: string | null;
  porcentajeDescuento: number;
  /** Motivo del descuento (AD-H04); visible para el apoderado. */
  motivoDescuento: string | null;
  fechaRegistro: string;
  diasRestantes: number;
}

/** Sesión abierta en la pasarela; con 100 % de descuento no hay URL (no se cobra). */
export interface SesionPago {
  sesionId: string | null;
  url: string | null;
  monto: number;
  confirmadaSinPago: boolean;
}

export interface ComprobantePago {
  id: string;
  numeroComprobante: string;
  tipoComprobante: 'BOLETA' | 'BOLETA_ELECTRONICA';
  fechaEmision: string;
  correoNotificado: string | null;
  obligacionId: string;
  tipoPago: TipoPago;
  concepto: string;
  porcentajeDescuento: number;
  montoBase: number;
  descuento: number;
  montoPagado: number;
  codigoOperacion: string;
  fechaPago: string;
  tarjetaUltimosDigitos: string | null;
  titularTarjeta: string | null;
  matriculaId: string;
  estadoMatricula: string;
  anio: number;
  estudiante: string;
  codigoEstudiante: string;
  grado: string | null;
  seccion: string | null;
  institucion: string;
  codigoModular: string;
  direccionInstitucion: string | null;
}

export interface ConfirmacionPago {
  pagado: boolean;
  matriculaId: string;
  obligacionId: string | null;
  comprobante: ComprobantePago | null;
}
