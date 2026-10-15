export type TipoRegistro = 'CUANTITATIVO' | 'CUALITATIVO';

export type CondicionNivelLogro = 'APROBADO' | 'APROBADO_REGULAR' | 'DESAPROBADO';

/** Nivel de logro oficial del MINEDU (AD, A, B, C) de `GET /nivel-logro`. */
export interface NivelLogro {
  id: string;
  nombre: string;
  valorOrdinal: number;
  orden: number;
  desde: number;
  hasta: number;
  descripcion?: string | null;
  condicion: CondicionNivelLogro;
}

/** Rango de notas que la institución asignó a un nivel de logro. */
export interface EquivalenciaNivelLogro {
  nivelLogroId: string;
  nivel: string;
  valorMinimo: number;
  valorMaximo: number;
  condicion: CondicionNivelLogro;
}

/** Régimen de calificación de un año escolar, de `GET /configuracion-evaluacion/anio-escolar/:id`. */
export interface ConfiguracionEvaluacion {
  id: string | null;
  anioEscolarId: string;
  anio: number;
  configurada: boolean;
  tipoRegistro: TipoRegistro | null;
  idStep: number | null;
  valorMinimo: number | null;
  valorMaximo: number | null;
  notaMinimaAprobatoria: number | null;
  equivalencias: EquivalenciaNivelLogro[];
  bloqueado: boolean;
  motivosBloqueo: string[];
}

export interface RangoEquivalenciaDto {
  nivelLogroId: string;
  valorMinimo: number;
  valorMaximo: number;
}

/** Cuerpo de `PUT /configuracion-evaluacion/anio-escolar/:id`. */
export interface GuardarConfiguracionEvaluacionDto {
  tipoRegistro: TipoRegistro;
  equivalencias?: RangoEquivalenciaDto[];
  idStep?: number;
}
