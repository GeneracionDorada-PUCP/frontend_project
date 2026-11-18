import type { DiaSemana, EspacioDeClase, Franja } from '@/modules/horarios/types/Horario';

/**
 * Celda de la matriz del docente. `INICIO` es la primera franja de una clase y trae su `alto` en
 * franjas; `CONTINUACION` son las siguientes franjas de esa misma clase. Lleva la sección porque el
 * docente puede dictar en varias; el docente de la clase siempre es él.
 */
export type CeldaMiHorario =
  | { tipo: 'VACIA' }
  | {
      tipo: 'INICIO';
      componenteId: string;
      seccionId: string;
      alto: number;
      espacio?: EspacioDeClase;
    }
  | { tipo: 'CONTINUACION'; componenteId: string; seccionId: string; espacio?: EspacioDeClase };

/** Fila de la matriz del docente: una franja con sus cinco celdas, o un receso entre dos horas. */
export type FilaMiHorario =
  | { tipo: 'FRANJA'; franja: Franja; celdas: Record<DiaSemana, CeldaMiHorario> }
  | {
      tipo: 'RECESO';
      despuesDeHora: number;
      horaInicio: string;
      horaFin: string;
      duracionMin: number;
    };

export interface MatrizMiHorario {
  filas: FilaMiHorario[];
}

/** Año escolar en el que el docente tiene clases de horarios aprobados. */
export interface AnioConClases {
  id: string;
  anio: number;
  activo: 'POR_ABRIR' | 'ACTIVO' | 'CERRADO';
}

export interface CursoDelDocente {
  componenteId: string;
  nombre: string;
}

/** Sección donde el docente dicta; el aula es la sección. */
export interface SeccionDelDocente {
  id: string;
  nombre: string;
  gradoNombre: string;
}

/** Semana del docente tal como la devuelve `GET /horarios/mi-horario`, solo con horarios aprobados. */
export interface VistaMiHorario {
  anioEscolarId: string | null;
  anio: number | null;
  /** Años en los que tiene clases aprobadas, para cambiar de año. */
  anios: AnioConClases[];
  /** Es null cuando no hay nada que dibujar; entonces `mensaje` dice por qué. */
  matriz: MatrizMiHorario | null;
  cursos: CursoDelDocente[];
  secciones: SeccionDelDocente[];
  /** Aprobación más reciente entre los horarios que se muestran (ISO 8601). */
  fechaUltimaAprobacion: string | null;
  /** Verdadero si esa aprobación es de hace 7 días o menos. */
  cambioReciente: boolean;
  /** El perfil de docente está activo; si no, ve su horario igual y la pantalla avisa que está inactivo. */
  docenteActivo: boolean;
  mensaje: string | null;
}
