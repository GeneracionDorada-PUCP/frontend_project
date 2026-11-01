export interface AnioLibreta { id: string; anio: number; estado: string }
export interface EstudianteLibreta {
  matriculaId: string; estudianteId: string; codigo: string; nombre: string; seccion: string; grado: string;
  anioEscolarId: string; anio: number; correo: string | null; dni: string;
}
export interface CursoOpcionLibreta {
  asignacionCursoId: string; nombre: string; docente: string; seccionId: string; seccion: string;
  grado: string; anioEscolarId: string; anio: number; alumnos: number;
}
export interface EntregableLibreta {
  id: string; titulo: string; descripcion: string | null; periodoOrden: number; grupo: string[]; esGrupo: boolean;
  pesoEfectivo: number; pesoComponente: number; resultado: number | string | null; estadoResultado: 'CALIFICADO' | 'EXONERADO' | 'PENDIENTE' | 'SIN_REGISTRO';
}
export interface PeriodoLibreta { orden: number; resultado: number | string | null; calificacionesRegistradas: number; totalEntregables: number }
export interface CursoLibreta {
  asignacionCursoId: string; nombre: string; docente: string; periodos: PeriodoLibreta[];
  resultadoFinal: number | string | null; entregables: EntregableLibreta[];
}
export interface ConsultaLibreta {
  anioEscolar: { id: string; anio: number };
  matricula: { id: string; estudianteId: string; codigo: string; nombre: string; seccion: string; grado: string; dni?: string; correo?: string | null };
  periodos: Array<{ id: string; orden: number; estado: string }>;
  tipoRegistro: 'CUANTITATIVO' | 'CUALITATIVO' | null;
  equivalencias: Array<{ nivel: string; minimo: number; maximo: number }>;
  cursos: CursoLibreta[];
}
