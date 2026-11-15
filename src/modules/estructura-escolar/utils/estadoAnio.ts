import type { InsigniaOpcion, OpcionSelect } from '@/shared/components/forms/tipos';

import type { AnioEscolar, EstadoAnioEscolar } from '../types/EstructuraEscolar';

/**
 * Cómo se rotula cada estado de un año escolar en pantalla. Los textos siguen los valores del enum
 * `estado_anio_escolar` de la base de datos para no confundirse.
 */
export const ROTULO_ESTADO_ANIO: Record<EstadoAnioEscolar, string> = {
  ACTIVO: 'Activo',
  POR_ABRIR: 'Por abrir',
  CERRADO: 'Cerrado',
};

/** Pastilla de un año: verde si está activo, naranja si está por abrir y gris si está cerrado. */
export function insigniaDeAnio(estado: EstadoAnioEscolar): InsigniaOpcion {
  const tono = { ACTIVO: 'activo', POR_ABRIR: 'pendiente', CERRADO: 'inactivo' } as const;
  return { estado: tono[estado], etiqueta: ROTULO_ESTADO_ANIO[estado] };
}

/** Opciones para un selector de año: el año como texto y su estado como pastilla. */
export function opcionesDeAnios(anios: readonly AnioEscolar[]): OpcionSelect[] {
  return anios.map((anio) => ({
    valor: anio.id,
    etiqueta: String(anio.anio),
    insignia: insigniaDeAnio(anio.activo),
  }));
}
