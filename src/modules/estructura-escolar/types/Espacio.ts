/** Tipos de espacio del colegio (los mismos que define el backend). */
export type TipoEspacio =
  | 'AULA'
  | 'LABORATORIO'
  | 'SALA_DE_COMPUTO'
  | 'SALA_DE_MUSICA'
  | 'TALLER'
  | 'AUDITORIO'
  | 'CANCHA'
  | 'OTRO';

/** Aula o sala física del colegio. */
export interface Espacio {
  id: string;
  nombre: string;
  tipo: TipoEspacio;
  /** Para qué se usa. */
  descripcion: string | null;
  capacidad: number;
  activo: boolean;
}

/** Datos que se escriben al agregar o modificar un espacio. */
export interface DatosEspacio {
  nombre: string;
  tipo: TipoEspacio;
  descripcion: string | null;
  capacidad: number;
}

/** Dónde se usa un espacio: lo devuelve el servidor al rechazar su desactivación (`ESPACIO_EN_USO`). */
export interface UsoEspacio {
  secciones: { id: string; nombre: string; gradoNombre: string; anio: number }[];
  clases: number;
}
