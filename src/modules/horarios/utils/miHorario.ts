import type { CeldaMatriz, DiaSemana, FilaMatriz, Franja } from '@/modules/horarios/types/Horario';
import type {
  CeldaMiHorario,
  MatrizMiHorario,
  VistaMiHorario,
} from '@/modules/horarios/types/MiHorario';
import { franjasDeClase, franjasDelDia } from '@/modules/horarios/utils/grilla';

function aCeldaGrilla(celda: CeldaMiHorario): CeldaMatriz {
  if (celda.tipo === 'VACIA') {
    return celda;
  }
  // La grilla muestra bajo el curso el texto que devuelve `nombreDocente`; aquí es la sección.
  const base = {
    componenteId: celda.componenteId,
    docenteId: celda.seccionId,
    ...(celda.espacio ? { espacio: celda.espacio } : {}),
  };
  return celda.tipo === 'INICIO'
    ? { tipo: 'INICIO', ...base, alto: celda.alto }
    : { tipo: 'CONTINUACION', ...base };
}

/**
 * Pasa la matriz del docente al formato que dibuja `GrillaHorario`, poniendo la sección en el lugar
 * del docente (la grilla la muestra debajo del curso).
 */
export function aFilasGrilla(matriz: MatrizMiHorario): FilaMatriz[] {
  return matriz.filas.map((fila): FilaMatriz => {
    if (fila.tipo === 'RECESO') {
      return fila;
    }
    const celdas = {
      LUNES: aCeldaGrilla(fila.celdas.LUNES),
      MARTES: aCeldaGrilla(fila.celdas.MARTES),
      MIERCOLES: aCeldaGrilla(fila.celdas.MIERCOLES),
      JUEVES: aCeldaGrilla(fila.celdas.JUEVES),
      VIERNES: aCeldaGrilla(fila.celdas.VIERNES),
    };
    return { tipo: 'FRANJA', franja: fila.franja, celdas };
  });
}

/** Texto de una sección para mostrar, por ejemplo «3.° de secundaria · A». */
export function nombreDeSeccion(vista: VistaMiHorario, seccionId: string): string {
  const seccion = vista.secciones.find((s) => s.id === seccionId);
  return seccion ? `${seccion.gradoNombre} · ${seccion.nombre}` : 'Sección sin nombre';
}

export function nombreDeCurso(vista: VistaMiHorario, componenteId: string): string {
  return vista.cursos.find((c) => c.componenteId === componenteId)?.nombre ?? 'Curso sin nombre';
}

/** Franja de un día que el docente pulsó en la matriz (la misma forma que emite `GrillaHorario`). */
export interface SeleccionClase {
  dia: DiaSemana;
  indiceFranja: number;
}

/** Lo que el panel de detalle muestra de una clase. */
export interface DetalleClase {
  curso: string;
  seccion: string;
  /** Aula de la clase y de dónde viene; null si no tiene espacio propio ni la sección aula base. */
  aula: { nombre: string; origen: 'PROPIA' | 'AULA_BASE' } | null;
  dia: DiaSemana;
  /** Franjas de la clase completa, en orden; si cruza el receso incluye las de ambos lados. */
  franjas: Franja[];
}

/** Datos de la clase que empieza en la franja elegida, o null si ahí no empieza ninguna. */
export function detalleDeClase(
  vista: VistaMiHorario,
  seleccion: SeleccionClase,
): DetalleClase | null {
  if (!vista.matriz) {
    return null;
  }
  const columna = franjasDelDia(aFilasGrilla(vista.matriz), seleccion.dia);
  const celda = columna[seleccion.indiceFranja]?.celda;
  if (celda?.tipo !== 'INICIO') {
    return null;
  }
  return {
    curso: nombreDeCurso(vista, celda.componenteId),
    // `aFilasGrilla` puso la sección en el lugar del docente.
    seccion: nombreDeSeccion(vista, celda.docenteId),
    aula: celda.espacio ? { nombre: celda.espacio.nombre, origen: celda.espacio.origen } : null,
    dia: seleccion.dia,
    franjas: franjasDeClase(columna, seleccion.indiceFranja, celda.alto),
  };
}

/** Fecha en español con el mes completo y en hora de Lima, por ejemplo «12 de noviembre de 2026». */
export function fechaLarga(iso: string): string {
  return new Date(iso).toLocaleDateString('es-PE', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'America/Lima',
  });
}
