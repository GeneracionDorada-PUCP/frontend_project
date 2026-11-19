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
