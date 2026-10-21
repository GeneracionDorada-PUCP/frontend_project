import { http } from '@/shared/api/http';
import type {
  ConfiguracionHorario,
  GuardarConfiguracionHorario,
} from '@/modules/horarios/types/ConfiguracionHorario';

/**
 * Consulta la jornada de un año. Si el año aún no tiene una, el servidor responde 404 con el
 * código `JORNADA_NO_CONFIGURADA`.
 */
async function consultar(anioEscolarId: string): Promise<ConfiguracionHorario> {
  const respuesta = await http.get<ConfiguracionHorario>(
    `/horarios/configuracion/${anioEscolarId}`,
  );
  return respuesta.data;
}

/** Crea o actualiza la jornada de un año y devuelve la que quedó guardada. */
async function guardar(
  anioEscolarId: string,
  datos: GuardarConfiguracionHorario,
): Promise<ConfiguracionHorario> {
  const respuesta = await http.put<ConfiguracionHorario>(
    `/horarios/configuracion/${anioEscolarId}`,
    datos,
  );
  return respuesta.data;
}

/** Acceso a la API de configuración de la jornada escolar. */
export const configuracionHorarioService = { consultar, guardar };
