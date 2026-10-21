import { AxiosError, type InternalAxiosRequestConfig } from 'axios';

import type { ConfiguracionHorario } from '@/modules/horarios/types/ConfiguracionHorario';

const configuracionAxios = { headers: {} } as InternalAxiosRequestConfig;

/** Error de la API tal como lo devuelve el servidor, con su mensaje y, si lo tiene, su código. */
export function errorApi(status: number, codigo?: string, mensaje = 'Mensaje del servidor') {
  return new AxiosError('fallo', AxiosError.ERR_BAD_REQUEST, configuracionAxios, null, {
    status,
    statusText: '',
    headers: {},
    config: configuracionAxios,
    data: { statusCode: status, message: mensaje, codigo },
  });
}

/** Jornada de un año con 8 horas de 45 minutos desde las 08:00, sin recesos y editable. */
export function jornadaDePrueba(parcial: Partial<ConfiguracionHorario> = {}): ConfiguracionHorario {
  return {
    anioEscolarId: 'a27',
    anio: 2027,
    horaInicio: '08:00',
    duracionHoraMin: 45,
    cantidadHoras: 8,
    recesos: [],
    franjas: [],
    horaFin: '14:00',
    editable: true,
    motivoBloqueo: null,
    fechaInicioClases: '2027-03-15',
    horariosArmados: 0,
    ...parcial,
  };
}
