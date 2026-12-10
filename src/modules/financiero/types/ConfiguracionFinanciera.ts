import type { EstadoAnioEscolar } from '@/modules/estructura-escolar/types/EstructuraEscolar';

/**
 * Año escolar disponible para configurar.
 */
export interface AnioEscolarFinanciero {
  id: string;
  anio: number;
  /** Estado del año; el selector lo muestra como pastilla. */
  activo: EstadoAnioEscolar;
}

/**
 * Cuota del cronograma de pensiones.
 */
export interface CuotaFinanciera {
  numeroCuota: number;
  concepto: string;
  fechaVencimiento: string;
}

/**
 * Configuración financiera de un año escolar.
 */
export interface ConfiguracionFinanciera {
  anioEscolarId: string;
  anio: number;
  configurado: boolean;
  puedeEditar: boolean;
  motivoBloqueo: string | null;

  montoMatricula: number | null;
  montoPension: number | null;
  numeroPensiones: number | null;

  aplicaMora: boolean | null;
  porcentajeMora: number | null;
  diasGracia: number | null;

  cronograma: CuotaFinanciera[];
}

/**
 * Datos enviados al backend para guardar la
 * configuración financiera de un año escolar.
 */
export interface GuardarConfiguracionFinanciera {
  montoMatricula: number;
  montoPension: number;
  numeroPensiones: number;

  aplicaMora: boolean;
  porcentajeMora: number;
  diasGracia: number;

  cronograma: CuotaFinanciera[];
}

/**
 * Estados posibles de un año escolar según el contrato de la API.
 */
export type EstadoAnioEscolarApi = 'POR_ABRIR' | 'ACTIVO' | 'CERRADO';

/**
 * Modalidades de periodos académicos.
 */
export type ModalidadPeriodoApi = 'BIMESTRE' | 'TRIMESTRE' | 'SEMESTRE';

/**
 * Cuota del cronograma según contrato API de pensiones.
 */
export interface CuotaCronogramaApi {
  numero_cuota: number;
  concepto: string;
  fecha_vencimiento: string;
}

/**
 * Configuración de pensiones devuelta por GET /anios-escolares.
 */
export interface ConfiguracionPensionesApi {
  id?: string;
  monto_matricula: number;
  monto_pension: number;
  porcentaje_mora: number;
  numero_pensiones: number;
  aplica_mora: boolean;
  dias_gracia: number;
  cronograma_pension: CuotaCronogramaApi[];
}

/**
 * Elemento de la lista devuelta por GET /anios-escolares.
 */
export interface AnioEscolarDetallado {
  id: string;
  anio: number;
  fecha_inicio: string;
  fecha_fin: string;
  /** Periodo en que las familias pueden matricular (AAAA-MM-DD); null en años antiguos. */
  fecha_inicio_matricula: string | null;
  fecha_fin_matricula: string | null;
  activo: EstadoAnioEscolarApi;
  num_periodos: ModalidadPeriodoApi;
  tieneObligacionesGeneradas?: boolean;
  tieneMatriculas?: boolean;
  configuracion_pensiones?: ConfiguracionPensionesApi | null;
}

/**
 * Payload para POST /anios-escolares.
 */
export interface CrearAnioEscolarPayload {
  anio: number;
  fecha_inicio: string;
  fecha_fin: string;
  fecha_inicio_matricula: string;
  fecha_fin_matricula: string;
  num_periodos: ModalidadPeriodoApi;
  monto_matricula: number;
  monto_pension: number;
  porcentaje_mora: number;
  numero_pensiones: number;
  aplica_mora: boolean;
  dias_gracia: number;
  cronograma: CuotaCronogramaApi[];
}

/**
 * Payload para PATCH /anios-escolares/:id.
 */
export interface ActualizarAnioEscolarPayload {
  fecha_inicio?: string;
  fecha_fin?: string;
  fecha_inicio_matricula?: string;
  fecha_fin_matricula?: string;
  num_periodos?: ModalidadPeriodoApi;
  monto_matricula?: number;
  monto_pension?: number;
  porcentaje_mora?: number;
  numero_pensiones?: number;
  aplica_mora?: boolean;
  dias_gracia?: number;
  cronograma?: CuotaCronogramaApi[];
}

/**
 * Payload para PATCH /anios-escolares/:id/estado.
 */
export interface CambiarEstadoAnioPayload {
  estado: 'ACTIVO' | 'CERRADO';
}
