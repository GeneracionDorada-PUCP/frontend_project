import type {
  CeldaMatriz,
  ClaseSinAula,
  DiaSemana,
  FilaMatriz,
  Franja,
} from '@/modules/horarios/types/Horario';
import { DIAS_SEMANA } from '@/modules/horarios/types/Horario';

/** Franja de la jornada junto con lo que hay en ella un día concreto. */
export interface FranjaDelDia {
  franja: Franja;
  celda: CeldaMatriz;
}

/**
 * Celda que se dibuja en la matriz: una franja libre o una parte de una clase. Una clase que cruza
 * un receso se dibuja en dos partes, una antes y otra después, para no tapar el receso.
 */
export interface CeldaGrilla {
  dia: DiaSemana;
  /** Línea de la columna en la grilla CSS (la 1 es la de las horas). */
  columna: number;
  /** Líneas de inicio y fin de fila en la grilla CSS (la 1 es el encabezado de los días). */
  filaInicio: number;
  filaFin: number;
  /** Posición de la franja donde empieza la clase, ver `franjasDelDia`; es la misma en todas sus partes. */
  indiceFranja: number;
  /** Número de esta parte de la clase (1 si no cruza ningún receso) y cuántas partes tiene. */
  parte: number;
  partes: number;
  celda: Extract<CeldaMatriz, { tipo: 'VACIA' | 'INICIO' }>;
}

export interface EtiquetaHora {
  franja: Franja;
  fila: number;
}

export interface FilaReceso {
  fila: number;
  horaInicio: string;
  horaFin: string;
}

export interface GrillaHorario {
  etiquetas: EtiquetaHora[];
  recesos: FilaReceso[];
  celdas: CeldaGrilla[];
}

/** Líneas de la grilla que ocupan el encabezado de los días y la columna de las horas. */
const FILA_ENCABEZADO = 1;

/**
 * Clases que no tienen aula: las que no traen `espacio` en su celda de inicio (ni espacio propio ni
 * aula base en la sección). Cada una con sus franjas, en el orden de la jornada.
 */
export function clasesSinAula(filas: readonly FilaMatriz[]): ClaseSinAula[] {
  const franjas = filas.flatMap((fila) => (fila.tipo === 'FRANJA' ? [fila] : []));
  return DIAS_SEMANA.flatMap(({ valor: dia }) =>
    franjas.flatMap((fila, indice) => {
      const celda = fila.celdas[dia];
      if (celda.tipo !== 'INICIO' || celda.espacio) {
        return [];
      }
      const franjaIds = franjas.slice(indice, indice + celda.alto).map((f) => f.franja.id);
      return [{ componenteId: celda.componenteId, dia, franjaIds }];
    }),
  );
}

/** Franjas de la jornada en orden, sin los recesos. */
export function listarFranjas(filas: readonly FilaMatriz[]): Franja[] {
  return filas.flatMap((fila) => (fila.tipo === 'FRANJA' ? [fila.franja] : []));
}

/** Lo que hay en cada franja de un día, en el orden de la jornada. */
export function franjasDelDia(filas: readonly FilaMatriz[], dia: DiaSemana): FranjaDelDia[] {
  return filas.flatMap((fila) =>
    fila.tipo === 'FRANJA' ? [{ franja: fila.franja, celda: fila.celdas[dia] }] : [],
  );
}

/**
 * Ubica cada elemento de la matriz en una grilla CSS. Una clase de varias horas ocupa varias filas;
 * si en medio hay un receso, se parte en dos celdas para dejar libre la fila del receso (aunque
 * para el horario siga siendo una sola clase, porque el receso no separa sus horas). Las celdas de
 * continuación de la matriz no se dibujan: la celda de inicio ya las cubre.
 */
export function construirGrilla(filas: readonly FilaMatriz[]): GrillaHorario {
  const etiquetas: EtiquetaHora[] = [];
  const recesos: FilaReceso[] = [];
  const celdas: CeldaGrilla[] = [];
  const indicePorDia = new Map<DiaSemana, number>();

  filas.forEach((fila, indiceFila) => {
    const filaGrilla = indiceFila + FILA_ENCABEZADO + 1;

    if (fila.tipo === 'RECESO') {
      recesos.push({ fila: filaGrilla, horaInicio: fila.horaInicio, horaFin: fila.horaFin });
      return;
    }

    etiquetas.push({ franja: fila.franja, fila: filaGrilla });
    celdas.push(...celdasDeLaFranja(filas, fila, indiceFila, indicePorDia));
  });

  return { etiquetas, recesos, celdas };
}

/** Celdas de la grilla que empiezan en una fila de franja, una por día con clase o con celda vacía. */
function celdasDeLaFranja(
  filas: readonly FilaMatriz[],
  fila: Extract<FilaMatriz, { tipo: 'FRANJA' }>,
  indiceFila: number,
  indicePorDia: Map<DiaSemana, number>,
): CeldaGrilla[] {
  const celdas: CeldaGrilla[] = [];

  DIAS_SEMANA.forEach(({ valor: dia }, indiceDia) => {
    const indiceFranja = indicePorDia.get(dia) ?? 0;
    indicePorDia.set(dia, indiceFranja + 1);

    const celda = fila.celdas[dia];
    if (celda.tipo === 'CONTINUACION') {
      return;
    }

    const alto = celda.tipo === 'INICIO' ? celda.alto : 1;
    const tramos = tramosDeClase(filas, indiceFila, alto);
    celdas.push(...celdasDeLosTramos(dia, indiceDia, indiceFranja, tramos, celda));
  });

  return celdas;
}

/** Una celda de la grilla por cada tramo en que se parte la clase. */
function celdasDeLosTramos(
  dia: DiaSemana,
  indiceDia: number,
  indiceFranja: number,
  tramos: readonly Tramo[],
  celda: CeldaGrilla['celda'],
): CeldaGrilla[] {
  return tramos.map((tramo, indiceTramo) => ({
    dia,
    columna: indiceDia + 2,
    filaInicio: tramo.inicio + FILA_ENCABEZADO + 1,
    filaFin: tramo.fin + FILA_ENCABEZADO + 1,
    indiceFranja,
    parte: indiceTramo + 1,
    partes: tramos.length,
    celda,
  }));
}

/** Tramo de filas seguidas (índices de `filas`, el fin es exclusivo). */
interface Tramo {
  inicio: number;
  fin: number;
}

/**
 * Tramos de filas que ocupa una clase que empieza en la fila `inicio` y dura `alto` franjas. Cada
 * receso que queda en medio la corta en un tramo nuevo, así el receso no queda cubierto.
 */
function tramosDeClase(filas: readonly FilaMatriz[], inicio: number, alto: number): Tramo[] {
  const tramos: Tramo[] = [];
  let franjasCubiertas = 0;

  for (let indice = inicio; indice < filas.length && franjasCubiertas < alto; indice++) {
    if (filas[indice]?.tipo !== 'FRANJA') {
      continue;
    }
    franjasCubiertas++;

    const ultimo = tramos[tramos.length - 1];
    if (ultimo && ultimo.fin === indice) {
      ultimo.fin = indice + 1;
    } else {
      tramos.push({ inicio: indice, fin: indice + 1 });
    }
  }
  return tramos;
}

/**
 * Cuántas franjas libres seguidas hay desde `indiceFranja` en la columna de un día: es el máximo de
 * horas que puede durar una clase nueva que empiece ahí.
 */
export function franjasLibresDesde(columna: readonly FranjaDelDia[], indiceFranja: number): number {
  let libres = 0;
  for (let i = indiceFranja; i < columna.length; i++) {
    if (columna[i]?.celda.tipo !== 'VACIA') {
      break;
    }
    libres++;
  }
  return libres;
}

/** Franjas consecutivas, desde `indiceFranja`, que ocupa una clase de `horas` horas. */
export function franjasDeClase(
  columna: readonly FranjaDelDia[],
  indiceFranja: number,
  horas: number,
): Franja[] {
  return columna.slice(indiceFranja, indiceFranja + horas).map((elemento) => elemento.franja);
}

/** Texto `HH:mm – HH:mm` que cubre un conjunto de franjas; vacío si no hay ninguna. */
export function describirRango(franjas: readonly Franja[]): string {
  const primera = franjas[0];
  const ultima = franjas[franjas.length - 1];
  return primera && ultima ? `${primera.horaInicio} – ${ultima.horaFin}` : '';
}

const MINUTOS_POR_HORA = 60;

/** Minutos transcurridos desde la medianoche hasta una hora `HH:mm`. */
export function aMinutos(hora: string): number {
  const [horas = 0, minutos = 0] = hora.split(':').map(Number);
  return horas * MINUTOS_POR_HORA + minutos;
}

/** Minutos de clase que suman unas franjas; un receso entre ellas no cuenta. */
export function duracionMinutos(franjas: readonly Franja[]): number {
  return franjas.reduce(
    (total, franja) => total + aMinutos(franja.horaFin) - aMinutos(franja.horaInicio),
    0,
  );
}
