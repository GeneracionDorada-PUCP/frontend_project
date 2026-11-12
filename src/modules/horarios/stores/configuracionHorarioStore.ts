import { defineStore } from 'pinia';
import { ref } from 'vue';

import { estructuraEscolarService } from '@/modules/estructura-escolar/services/estructuraEscolarService';
import type { AnioEscolar } from '@/modules/estructura-escolar/types/EstructuraEscolar';
import { configuracionHorarioService } from '@/modules/horarios/services/configuracionHorarioService';
import type {
  CodigoErrorJornada,
  ConfiguracionHorario,
  GuardarConfiguracionHorario,
} from '@/modules/horarios/types/ConfiguracionHorario';
import { obtenerCodigoError } from '@/shared/api/errores';

const SIN_JORNADA: CodigoErrorJornada = 'JORNADA_NO_CONFIGURADA';

// oxlint-disable-next-line max-lines-per-function -- el setup de Pinia reúne el estado y las acciones del módulo; cada acción interna sí cumple el límite.
export const useConfiguracionHorarioStore = defineStore('configuracionHorario', () => {
  const anios = ref<AnioEscolar[]>([]);
  const configuracion = ref<ConfiguracionHorario | null>(null);
  const cargandoAnios = ref(false);
  const cargando = ref(false);
  const guardando = ref(false);

  // Identifica la consulta más reciente para descartar respuestas tardías al cambiar de año.
  let ultimaConsulta = 0;

  /** Carga los años escolares entre los que se puede elegir. */
  async function cargarAnios(): Promise<void> {
    cargandoAnios.value = true;
    try {
      anios.value = await estructuraEscolarService.listarAniosEscolares();
    } finally {
      cargandoAnios.value = false;
    }
  }

  /**
   * Carga la jornada de un año. Si el año aún no tiene una, `configuracion` queda en `null`, que es
   * un estado normal y no un error. Una respuesta que llega después de pedir otro año se descarta.
   */
  async function consultar(anioEscolarId: string): Promise<void> {
    ultimaConsulta += 1;
    const consulta = ultimaConsulta;
    configuracion.value = null;
    cargando.value = true;
    try {
      const jornada = await configuracionHorarioService.consultar(anioEscolarId);
      if (consulta === ultimaConsulta) {
        configuracion.value = jornada;
      }
    } catch (error) {
      if (obtenerCodigoError(error) !== SIN_JORNADA) {
        throw error;
      }
    } finally {
      if (consulta === ultimaConsulta) {
        cargando.value = false;
      }
    }
  }

  /** Crea o actualiza la jornada de un año y deja en `configuracion` la que devolvió el servidor. */
  async function guardar(anioEscolarId: string, datos: GuardarConfiguracionHorario): Promise<void> {
    guardando.value = true;
    try {
      configuracion.value = await configuracionHorarioService.guardar(anioEscolarId, datos);
    } finally {
      guardando.value = false;
    }
  }

  return {
    anios,
    configuracion,
    cargandoAnios,
    cargando,
    guardando,
    cargarAnios,
    consultar,
    guardar,
  };
});
