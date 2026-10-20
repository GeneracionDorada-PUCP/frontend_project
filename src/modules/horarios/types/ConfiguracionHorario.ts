export interface RecesoHorario {
  despuesDeHora: number;
  duracionMin: number;
}

export interface FranjaHorario {
  id: string;
  orden: number;
  horaInicio: string;
  horaFin: string;
}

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
  motivoBloqueo: 'ANIO_CERRADO' | 'CLASES_INICIADAS' | null;
  fechaInicioClases: string;
  horariosArmados: number;
}

export interface GuardarConfiguracionHorario {
  horaInicio: string;
  duracionHoraMin: number;
  cantidadHoras: number;
  recesos: RecesoHorario[];
}

export interface FilaVistaPrevia {
  orden: number | null;
  horaInicio: string;
  horaFin: string;
  tipo: string;
  receso: boolean;
  duracionMin?: number;
}
