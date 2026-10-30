export interface PeriodoAcademico {
  id: string;
  anioEscolarId: string;
  fechaInicio: string;
  fechaFin: string;
  orden: number;
  estado: 'ABIERTO' | 'CERRADO';
}

export interface PeriodoAcademicoConfiguracion {
  orden: number;
  fechaInicio: string;
  fechaFin: string;
}
