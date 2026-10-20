/** Estado de un año escolar. */
export type EstadoAnioEscolar = 'POR_ABRIR' | 'ACTIVO' | 'CERRADO';

/** Año escolar tal como lo devuelve `GET /anio-escolar`. */
export interface AnioEscolar {
  id: string;
  anio: number;
  activo: EstadoAnioEscolar;
  fechaInicio?: string;
}

/** Grado tal como lo devuelve `GET /grado`. */
export interface Grado {
  id: string;
  nombre: string;
  vigente: boolean;
}

/** Área curricular del MINEDU (dato maestro, solo lectura) de `GET /area-curricular`. */
export interface AreaCurricular {
  id: string;
  nombre: string;
  descripcion?: string | null;
  vigencia: boolean;
}
