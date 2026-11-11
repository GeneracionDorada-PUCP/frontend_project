import type {
  CondicionNivelLogro,
  NivelLogro,
  RangoEquivalenciaDto,
} from '@/modules/academico/types/ConfiguracionEvaluacion';

export const NOTA_MINIMA_ESCALA = 0;
export const NOTA_MAXIMA_ESCALA = 20;

/** Descriptores MINEDU estáticos para que la tabla no dependa de datos incompletos del catálogo. */
export const SIGNIFICADO_NIVEL_LOGRO: Record<string, string> = {
  AD: 'Evidencia un nivel superior al esperado respecto a las competencias.',
  A: 'Evidencia el nivel esperado respecto a la competencia demostrando manejo satisfactorio.',
  B: 'Está próximo o cerca al nivel esperado, requiere acompañamiento razonable.',
  C: 'Muestra un progreso mínimo y necesita tiempo y acompañamiento permanente.',
};

const RANGOS_ENTEROS_SUGERIDOS: Record<string, { minimo: number; maximo: number }> = {
  AD: { minimo: 18, maximo: 20 },
  A: { minimo: 14, maximo: 17 },
  B: { minimo: 11, maximo: 13 },
  C: { minimo: 0, maximo: 10 },
};

/** Fila editable de la tabla de equivalencias. Las notas son texto porque vienen de un campo. */
export interface FilaEquivalencia {
  nivelLogroId: string;
  nivel: string;
  valorOrdinal: number;
  descripcion: string;
  condicion: CondicionNivelLogro;
  minimo: string | number;
  maximo: string | number;
}

function formatear(valor: number): string {
  return String(valor);
}

/** Convierte el texto de un campo en número; devuelve `null` si está vacío o no es un número. */
export function leerNota(texto: string | number): number | null {
  if (typeof texto === 'number') {
    return Number.isFinite(texto) ? texto : null;
  }
  const limpio = texto.trim().replace(',', '.');
  if (limpio === '') {
    return null;
  }
  const valor = Number(limpio);
  return Number.isFinite(valor) ? valor : null;
}

/** Arma las filas con los rangos sugeridos por el catálogo del MINEDU. */
export function filasSugeridas(niveles: NivelLogro[]): FilaEquivalencia[] {
  return niveles.map((nivel) => {
    const rango = RANGOS_ENTEROS_SUGERIDOS[nivel.nombre];
    return {
      nivelLogroId: nivel.id,
      nivel: nivel.nombre,
      valorOrdinal: nivel.valorOrdinal,
      descripcion: SIGNIFICADO_NIVEL_LOGRO[nivel.nombre] ?? nivel.descripcion ?? '',
      condicion: nivel.condicion,
      minimo: String(rango?.minimo ?? Math.ceil(nivel.desde)),
      maximo: String(rango?.maximo ?? Math.floor(nivel.hasta)),
    };
  });
}

/**
 * Revisa que la tabla cubra de 0 a 20 sin vacíos ni solapamientos (misma regla que valida el
 * servidor). Sirve para avisar mientras se escribe; el servidor sigue siendo quien decide.
 *
 * @returns los mensajes de error; una lista vacía significa que la tabla es válida.
 */
export function validarFilas(filas: FilaEquivalencia[]): string[] {
  const errores: string[] = [];
  const valores: { fila: FilaEquivalencia; min: number; max: number }[] = [];

  for (const fila of filas) {
    const min = leerNota(fila.minimo);
    const max = leerNota(fila.maximo);

    if (min === null || max === null) {
      errores.push(`El nivel ${fila.nivel} debe tener nota mínima y nota máxima.`);
      continue;
    }
    if (!Number.isInteger(min) || !Number.isInteger(max)) {
      errores.push(`Las notas del nivel ${fila.nivel} deben ser números enteros.`);
      continue;
    }
    if (
      min < NOTA_MINIMA_ESCALA ||
      max > NOTA_MAXIMA_ESCALA ||
      max < NOTA_MINIMA_ESCALA ||
      min > NOTA_MAXIMA_ESCALA
    ) {
      errores.push(
        `Las notas del nivel ${fila.nivel} deben estar entre ${NOTA_MINIMA_ESCALA} y ${NOTA_MAXIMA_ESCALA}.`,
      );
      continue;
    }
    if (min > max) {
      errores.push(`En el nivel ${fila.nivel}, la nota mínima no puede ser mayor que la máxima.`);
      continue;
    }
    valores.push({ fila, min, max });
  }
  if (errores.length > 0) {
    return errores;
  }

  const ordenados = [...valores].sort((a, b) => a.fila.valorOrdinal - b.fila.valorOrdinal);
  const primero = ordenados[0];
  const ultimo = ordenados[ordenados.length - 1];
  if (primero === undefined || ultimo === undefined) {
    return ['Defina la tabla de equivalencias.'];
  }

  if (primero.min !== NOTA_MINIMA_ESCALA) {
    errores.push(
      `El nivel ${primero.fila.nivel} debe empezar en ${formatear(NOTA_MINIMA_ESCALA)}.`,
    );
  }
  ordenados.forEach((actual, indice) => {
    const anterior = ordenados[indice - 1];
    if (anterior === undefined) {
      return;
    }
    const esperado = anterior.max + 1;
    const real = actual.min;
    if (real < esperado) {
      errores.push(
        `Los niveles ${anterior.fila.nivel} y ${actual.fila.nivel} se solapan: ${actual.fila.nivel} debe empezar en ${formatear(esperado)}.`,
      );
    } else if (real > esperado) {
      errores.push(
        `Hay un vacío entre ${anterior.fila.nivel} y ${actual.fila.nivel}: ${actual.fila.nivel} debe empezar en ${formatear(esperado)}.`,
      );
    }
  });
  if (ultimo.max !== NOTA_MAXIMA_ESCALA) {
    errores.push(
      `El nivel ${ultimo.fila.nivel} debe terminar en ${formatear(NOTA_MAXIMA_ESCALA)}.`,
    );
  }

  return errores;
}

/** Nota mínima de los niveles que no desaprueban; `null` si la tabla aún no es legible. */
export function notaMinimaAprobatoria(filas: FilaEquivalencia[]): number | null {
  const minimos = filas
    .filter((fila) => fila.condicion !== 'DESAPROBADO')
    .map((fila) => leerNota(fila.minimo))
    .filter((valor): valor is number => valor !== null);
  return minimos.length > 0 ? Math.min(...minimos) : null;
}

/** Convierte las filas en el cuerpo que espera el servidor. Solo se usa con la tabla ya validada. */
export function filasARangos(filas: FilaEquivalencia[]): RangoEquivalenciaDto[] {
  return filas.map((fila) => ({
    nivelLogroId: fila.nivelLogroId,
    valorMinimo: leerNota(fila.minimo) ?? 0,
    valorMaximo: leerNota(fila.maximo) ?? 0,
  }));
}

/** Etiqueta completa de cada nivel, como en el Currículo Nacional. */
export const ETIQUETA_NIVEL: Record<string, string> = {
  AD: 'AD · Logro destacado',
  A: 'A · Logro esperado',
  B: 'B · En proceso',
  C: 'C · En inicio',
};

export const ETIQUETA_CONDICION: Record<CondicionNivelLogro, string> = {
  APROBADO: 'Aprobado',
  APROBADO_REGULAR: 'Aprobado regular',
  DESAPROBADO: 'Desaprobado',
};
