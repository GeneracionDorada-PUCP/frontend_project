/** Pausa que ocurre después de una hora pedagógica de la jornada. */
export interface RecesoHorario {
  despuesDeHora: number;
  duracionMin: number;
}

/** Hora pedagógica de la jornada, ya calculada por el servidor. */
export interface FranjaHorario {
  id: string;
  orden: number;
  horaInicio: string;
  horaFin: string;
}

/** Por qué la jornada de un año ya no se puede modificar. */
export type MotivoBloqueoJornada = 'ANIO_CERRADO' | 'CLASES_INICIADAS';

/** Códigos con los que el servidor identifica los errores de la jornada. */
export type CodigoErrorJornada =
  | 'ANIO_NO_ENCONTRADO'
  | 'JORNADA_NO_CONFIGURADA'
  | 'JORNADA_INVALIDA'
  | 'ANIO_CERRADO'
  | 'CLASES_INICIADAS'
  | 'FRANJA_EN_USO';

/** Jornada de un año tal como la devuelve `GET /horarios/configuracion/:anioEscolarId`. */
export interface ConfiguracionHorario {
  anioEscolarId: string;
  anio: number;
  horaInicio: string;
  duracionHoraMin: number;
  cantidadHoras: number;
  recesos: RecesoHorario[];
  franjas: FranjaHorario[];
  horaFin: string;
  editable: boolean;
  motivoBloqueo: MotivoBloqueoJornada | null;
  fechaInicioClases: string;
  horariosArmados: number;
}

/** Cuerpo de `PUT /horarios/configuracion/:anioEscolarId`. */
export interface GuardarConfiguracionHorario {
  horaInicio: string;
  duracionHoraMin: number;
  cantidadHoras: number;
  recesos: RecesoHorario[];
}
