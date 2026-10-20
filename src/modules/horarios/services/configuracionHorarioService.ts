import { http } from '@/shared/api/http';
import type {
  ConfiguracionHorario,
  GuardarConfiguracionHorario,
} from '@/modules/horarios/types/ConfiguracionHorario';

async function consultar(anioEscolarId: string): Promise<ConfiguracionHorario> {
  const respuesta = await http.get<ConfiguracionHorario>(
    `/horarios/configuracion/${anioEscolarId}`,
  );
  return respuesta.data;
}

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

export const configuracionHorarioService = { consultar, guardar };
