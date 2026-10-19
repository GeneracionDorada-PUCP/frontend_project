import type { CeldaMatriz, DiaSemana, FilaMatriz, Franja } from '@/modules/horarios/types/Horario';
import { DIAS_SEMANA } from '@/modules/horarios/types/Horario';

/** Franja de la jornada junto con lo que hay en ella un día concreto. */
export interface FranjaDelDia {
  franja: Franja;
  celda: CeldaMatriz;
}

/** Celda que se dibuja en la matriz: una franja libre o el inicio de una clase. */
export interface CeldaGrilla {
  dia: DiaSemana;
  /** Línea de la columna en la grilla CSS (la 1 es la de las horas). */
  columna: number;
  /** Líneas de inicio y fin de fila en la grilla CSS (la 1 es el encabezado de los días). */
  filaInicio: number;
  filaFin: number;
  /** Posición de la franja dentro de la columna del día, ver `franjasDelDia`. */
  indiceFranja: number;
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
 * Ubica cada elemento de la matriz en una grilla CSS. Una clase de varias horas ocupa varias filas
 * (y también las de los recesos que queden en medio, porque el receso no las separa); las celdas de
 * continuación no se dibujan porque la celda de inicio ya las cubre.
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

    DIAS_SEMANA.forEach(({ valor: dia }, indiceDia) => {
      const indiceFranja = indicePorDia.get(dia) ?? 0;
      indicePorDia.set(dia, indiceFranja + 1);

      const celda = fila.celdas[dia];
      if (celda.tipo === 'CONTINUACION') {
        return;
      }

      const alto = celda.tipo === 'INICIO' ? celda.alto : 1;
      celdas.push({
        dia,
        columna: indiceDia + 2,
        filaInicio: filaGrilla,
        filaFin: finDeFilas(filas, indiceFila, alto) + FILA_ENCABEZADO + 1,
        indiceFranja,
        celda,
      });
    });
  });

  return { etiquetas, recesos, celdas };
}

/** Índice (exclusivo) de la fila donde termina una clase que empieza en `inicio` y ocupa `alto` franjas. */
function finDeFilas(filas: readonly FilaMatriz[], inicio: number, alto: number): number {
  let franjasCubiertas = 0;
  let indice = inicio;
  while (indice < filas.length && franjasCubiertas < alto) {
    if (filas[indice]?.tipo === 'FRANJA') {
      franjasCubiertas++;
    }
    indice++;
  }
  return indice;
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
