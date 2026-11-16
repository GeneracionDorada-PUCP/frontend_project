import type { AnioEscolar } from '@/modules/estructura-escolar/types/EstructuraEscolar';
import type {
  GuardarConfiguracionHorario,
  MotivoBloqueoJornada,
} from '@/modules/horarios/types/ConfiguracionHorario';

/* Límites de la jornada: son los mismos que valida el servidor. */
export const MAX_HORAS_PEDAGOGICAS = 24;
export const MAX_DURACION_HORA_MIN = 180;
export const MAX_DURACION_RECESO_MIN = 180;

const ZONA_HORARIA_COLEGIO = 'America/Lima';
const ULTIMA_HORA_DEL_DIA = '23:59';

/** Fila de la vista previa: una hora pedagógica o un receso entre dos horas. */
export interface FilaVistaPrevia {
  orden: number | null;
  horaInicio: string;
  horaFin: string;
  tipo: string;
  receso: boolean;
  duracionMin?: number;
}

/** Parámetros con los que se define la jornada; es el mismo cuerpo que recibe el servidor. */
export type ParametrosJornada = GuardarConfiguracionHorario;

/** Valores con los que se parte cuando un año aún no tiene jornada. */
export const PARAMETROS_INICIALES: ParametrosJornada = {
  horaInicio: '08:00',
  duracionHoraMin: 45,
  cantidadHoras: 8,
  recesos: [],
};

function formatearHora(minutos: number): string {
  return `${String(Math.floor(minutos / 60)).padStart(2, '0')}:${String(minutos % 60).padStart(2, '0')}`;
}

function convertirAMinutos(hora: string): number {
  const [horas, minutos] = hora.split(':').map(Number);
  return (horas ?? 0) * 60 + (minutos ?? 0);
}

/** Fila de un receso que empieza en `inicio` y termina en `fin` (minutos desde medianoche). */
function filaDeReceso(inicio: number, fin: number, duracionMin: number): FilaVistaPrevia {
  return {
    orden: null,
    horaInicio: formatearHora(inicio),
    horaFin: formatearHora(fin),
    tipo: `Receso (${duracionMin} min)`,
    receso: true,
    duracionMin: Number(duracionMin),
  };
}

/**
 * Calcula las filas de la jornada: cada hora pedagógica empieza cuando termina la anterior y, si
 * hay un receso después de ella, se agrega una fila de receso antes de la siguiente. Muestra como
 * máximo `MAX_HORAS_PEDAGOGICAS` horas, aunque se haya escrito una cantidad mayor.
 */
export function construirVistaPrevia(parametros: ParametrosJornada): FilaVistaPrevia[] {
  const filas: FilaVistaPrevia[] = [];
  let cursor = convertirAMinutos(parametros.horaInicio);
  const recesos = [...parametros.recesos].sort((a, b) => a.despuesDeHora - b.despuesDeHora);
  const cantidad = Math.min(Number(parametros.cantidadHoras) || 0, MAX_HORAS_PEDAGOGICAS);

  for (let orden = 1; orden <= cantidad; orden += 1) {
    const fin = cursor + (Number(parametros.duracionHoraMin) || 0);
    filas.push({
      orden,
      horaInicio: formatearHora(cursor),
      horaFin: formatearHora(fin),
      tipo: 'Hora pedagógica',
      receso: false,
    });
    cursor = fin;

    const receso = recesos.find((item) => Number(item.despuesDeHora) === orden);
    if (receso) {
      const finReceso = cursor + (Number(receso.duracionMin) || 0);
      filas.push(filaDeReceso(cursor, finReceso, receso.duracionMin));
      cursor = finReceso;
    }
  }
  return filas;
}

/**
 * Horas pedagógicas después de las cuales se puede poner un receso: de la primera a la penúltima.
 * Se limita a `MAX_HORAS_PEDAGOGICAS` para no armar listas enormes si se escribe una cantidad
 * desmedida.
 */
export function horasParaReceso(cantidadHoras: number): number[] {
  const cantidad = Math.min(Number(cantidadHoras), MAX_HORAS_PEDAGOGICAS);
  return Array.from({ length: Math.max(0, cantidad - 1) }, (_, indice) => indice + 1);
}

/**
 * Revisa los parámetros con las mismas reglas que el servidor y devuelve el primer problema
 * encontrado, o una cadena vacía si son válidos.
 */
export function validarJornada(parametros: ParametrosJornada): string {
  const duracion = Number(parametros.duracionHoraMin);
  const cantidad = Number(parametros.cantidadHoras);

  if (!parametros.horaInicio) {
    return 'La hora de inicio es obligatoria.';
  }
  if (!Number.isInteger(duracion) || duracion <= 0) {
    return 'La duración de la hora pedagógica debe ser mayor que 0 minutos.';
  }
  if (duracion > MAX_DURACION_HORA_MIN) {
    return `La duración de la hora pedagógica no puede superar los ${MAX_DURACION_HORA_MIN} minutos.`;
  }
  if (!Number.isInteger(cantidad) || cantidad <= 0) {
    return 'La cantidad de horas pedagógicas debe ser mayor que 0.';
  }
  if (cantidad > MAX_HORAS_PEDAGOGICAS) {
    return `La cantidad de horas pedagógicas no puede superar ${MAX_HORAS_PEDAGOGICAS}.`;
  }
  return validarRecesos(parametros, cantidad) || validarFinDeJornada(parametros);
}

function validarRecesos(parametros: ParametrosJornada, cantidad: number): string {
  const posiciones = parametros.recesos.map((receso) => Number(receso.despuesDeHora));

  if (
    posiciones.some(
      (posicion) => !Number.isInteger(posicion) || posicion < 1 || posicion >= cantidad,
    )
  ) {
    return `El receso debe ir después de una hora pedagógica entre 1 y ${cantidad - 1}.`;
  }
  const repetida = posiciones.find((posicion, indice) => posiciones.indexOf(posicion) !== indice);
  if (repetida !== undefined) {
    return `Ya existe un receso después de la hora pedagógica ${repetida}.`;
  }
  const duraciones = parametros.recesos.map((receso) => Number(receso.duracionMin));
  if (duraciones.some((duracion) => !Number.isInteger(duracion) || duracion <= 0)) {
    return 'La duración de cada receso debe ser mayor que 0 minutos.';
  }
  if (duraciones.some((duracion) => duracion > MAX_DURACION_RECESO_MIN)) {
    return `La duración de cada receso no puede superar los ${MAX_DURACION_RECESO_MIN} minutos.`;
  }
  return '';
}

function validarFinDeJornada(parametros: ParametrosJornada): string {
  const terminaTarde = construirVistaPrevia(parametros).some(
    (fila) => fila.horaFin > ULTIMA_HORA_DEL_DIA,
  );
  return terminaTarde ? 'La jornada no puede terminar después de las 23:59.' : '';
}

/** Fecha calendario (`AAAA-MM-DD`) de un instante en la zona horaria del colegio. */
export function fechaEnLima(instante: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: ZONA_HORARIA_COLEGIO,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(instante);
}

/**
 * Motivo por el que la jornada de un año no se puede modificar, según su estado y su fecha de
 * inicio de clases, o `null` si se puede. Sirve mientras el año aún no tiene jornada guardada;
 * cuando ya la tiene, el servidor informa el motivo.
 */
export function motivoBloqueoDeAnio(
  anio: Pick<AnioEscolar, 'activo' | 'fechaInicio'>,
  hoy: string,
): MotivoBloqueoJornada | null {
  if (anio.activo === 'CERRADO') {
    return 'ANIO_CERRADO';
  }
  if (anio.fechaInicio !== undefined && hoy >= anio.fechaInicio.slice(0, 10)) {
    return 'CLASES_INICIADAS';
  }
  return null;
}
