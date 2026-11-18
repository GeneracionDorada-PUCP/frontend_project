import type { OpcionSelect } from '@/shared/components/forms/tipos';
import type { TipoEspacio } from '../types/Espacio';

/** Nombre con el que se muestra cada tipo de espacio. */
export const ETIQUETAS_TIPO_ESPACIO: Record<TipoEspacio, string> = {
  AULA: 'Aula',
  LABORATORIO: 'Laboratorio',
  SALA_DE_COMPUTO: 'Sala de cómputo',
  SALA_DE_MUSICA: 'Sala de música',
  TALLER: 'Taller',
  AUDITORIO: 'Auditorio',
  CANCHA: 'Cancha',
  OTRO: 'Otro',
};

/** Opciones de un selector con los tipos de espacio, en el orden de arriba. */
export const OPCIONES_TIPO_ESPACIO: OpcionSelect[] = (
  Object.keys(ETIQUETAS_TIPO_ESPACIO) as TipoEspacio[]
).map((tipo) => ({ valor: tipo, etiqueta: ETIQUETAS_TIPO_ESPACIO[tipo] }));
