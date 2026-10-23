
export interface CursoAsignadoDemo {
  id: string;
  nombre: string;
  areaCurricular: string;
  grado: string;
  seccion: string;
  estudiantesMatriculados: number;
  periodoAcademicoId: string;
  periodoNombre: string;
  anioEscolar: number;
}

export const CURSOS_ASIGNADOS_DEMO: CursoAsignadoDemo[] = [
  {
    id: 'demo-biologia-3a',
    nombre: 'Biología',
    areaCurricular: 'Ciencia y Tecnología',
    grado: '3.º Secundaria',
    seccion: 'A',
    estudiantesMatriculados: 30,
    periodoAcademicoId: 'demo-bimestre-4',
    periodoNombre: 'IV Bimestre',
    anioEscolar: 2026,
  },
  {
    id: 'demo-biologia-3b',
    nombre: 'Biología',
    areaCurricular: 'Ciencia y Tecnología',
    grado: '3.º Secundaria',
    seccion: 'B',
    estudiantesMatriculados: 32,
    periodoAcademicoId: 'demo-bimestre-4',
    periodoNombre: 'IV Bimestre',
    anioEscolar: 2026,
  },
  {
    id: 'demo-biologia-3c',
    nombre: 'Biología',
    areaCurricular: 'Ciencia y Tecnología',
    grado: '3.º Secundaria',
    seccion: 'C',
    estudiantesMatriculados: 28,
    periodoAcademicoId: 'demo-bimestre-4',
    periodoNombre: 'IV Bimestre',
    anioEscolar: 2026,
  },
];
