export interface EstudianteCalificacion {
  matriculaId: string;
  codigo: string;
  nombre: string;
  nota: number | null;
  nivel: string | null;
  estado: string;
  /** Cobertura de PV-05; NO_VERIFICABLE no cuenta como exoneración válida. */
  coberturaExoneracion?: 'APLICA' | 'NO_APLICA' | 'NO_VERIFICABLE';
  motivoExoneracion?: string | null;
}

export interface PerfilDocente {
  id: string;
  activo: boolean;
  persona: {
    nombres: string;
    apellidoPaterno: string;
    apellidoMaterno: string | null;
    correo: string | null;
  };
}

export interface AsignacionDocente {
  asignacionId: string;
  componenteCurricular: {
    id: string;
    nombre: string;
    codigo?: string | null;
    horasSemanas?: number | null;
  };
  horario: { id: string; estado: string; fechaPublicacion?: string | null };
  seccion: { id: string; nombre: string; aforo: number };
  grado: { id: string; nombre: string; nivel: string | null };
  anioEscolar: { id: string; anio: number; estado: string };
}

export interface EntregableAsignacion {
  id: string;
  asignacionCursoId?: string;
  periodoAcademicoId?: string;
  fechaEliminacion?: string | null;
  titulo: string;
  descripcion: string | null;
  estado: string;
  fechaLimite: string;
  pesoComponente: number;
  entregablePadreId: string | null;
  subEntregables?: EntregableAsignacion[];
}

/** Avance de registro que entrega el resumen existente de calificaciones del docente. */
export interface ProgresoEntregable {
  id: string;
  asignacionCursoId: string;
  total: number;
  registrados: number;
}

export interface DetalleCalificaciones {
  entregable: {
    id: string;
    titulo: string;
    fechaLimite: string;
    peso: number;
    competencia: string | null;
  };
  curso: string;
  seccion: string;
  anio: number;
  configuracion: {
    tipoRegistro: 'CUANTITATIVO' | 'CUALITATIVO';
    minimo: number | null;
    maximo: number | null;
    niveles: string[];
  } | null;
  estudiantes: EstudianteCalificacion[];
}
