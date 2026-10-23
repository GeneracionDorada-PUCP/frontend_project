import { defineStore } from 'pinia';
import { computed, ref } from 'vue';

import { configuracionEvaluacionService } from '@/modules/academico/services/configuracionEvaluacionService';
import type {
  ConfiguracionEvaluacion,
  GuardarConfiguracionEvaluacionDto,
  NivelLogro,
} from '@/modules/academico/types/ConfiguracionEvaluacion';
import { estructuraEscolarService } from '@/modules/estructura-escolar/services/estructuraEscolarService';
import type { AnioEscolar } from '@/modules/estructura-escolar/types/EstructuraEscolar';

/**
 * Elige el año que se configura por defecto: el que está por abrirse (la configuración se
 * prepara antes de que empiece el año), si no el activo y, si no, el más reciente.
 */
export function elegirAnioPorDefecto(anios: AnioEscolar[]): AnioEscolar | null {
  const masReciente = (lista: AnioEscolar[]): AnioEscolar | undefined =>
    [...lista].sort((a, b) => b.anio - a.anio)[0];

  return (
    masReciente(anios.filter((anio) => anio.activo === 'POR_ABRIR')) ??
    masReciente(anios.filter((anio) => anio.activo === 'ACTIVO')) ??
    masReciente(anios) ??
    null
  );
}

/**
 * Estado de la configuración académica (AC-H23): año escolar que se configura, catálogo de
 * niveles de logro y régimen de calificación guardado. Los errores se propagan a la pantalla.
 */
export const useConfiguracionAcademicaStore = defineStore('configuracionAcademica', () => {
  const anios = ref<AnioEscolar[]>([]);
  const anioSeleccionadoId = ref<string | null>(null);
  const niveles = ref<NivelLogro[]>([]);
  const configuracion = ref<ConfiguracionEvaluacion | null>(null);
  const cargando = ref(false);
  const guardando = ref(false);

  const anioSeleccionado = computed(
    () => anios.value.find((anio) => anio.id === anioSeleccionadoId.value) ?? null,
  );

  /** Carga los años escolares y los niveles de logro, y deja seleccionado un año. */
  async function inicializar(anioPreferidoId?: string): Promise<void> {
    cargando.value = true;
    configuracion.value = null;
    try {
      const [listaAnios, listaNiveles] = await Promise.all([
        estructuraEscolarService.listarAniosEscolares(),
        configuracionEvaluacionService.listarNivelesLogro(),
      ]);
      anios.value = [...listaAnios].sort((a, b) => b.anio - a.anio);
      niveles.value = [...listaNiveles].sort((a, b) => a.orden - b.orden);

      const preferido = anios.value.find((anio) => anio.id === anioPreferidoId);
      // Una selección explícita no se reemplaza silenciosamente por el año por abrir.
      anioSeleccionadoId.value =
        (anioPreferidoId !== undefined ? preferido : elegirAnioPorDefecto(anios.value))?.id ?? null;

      configuracion.value =
        anioSeleccionadoId.value !== null
          ? await configuracionEvaluacionService.obtener(anioSeleccionadoId.value)
          : null;
    } finally {
      cargando.value = false;
    }
  }

  /** Cambia el año que se configura y carga su régimen de calificación. */
  async function seleccionarAnio(anioId: string): Promise<void> {
    cargando.value = true;
    try {
      configuracion.value = await configuracionEvaluacionService.obtener(anioId);
      anioSeleccionadoId.value = anioId;
    } finally {
      cargando.value = false;
    }
  }

  /** Guarda el régimen de calificación del año seleccionado. */
  async function guardarRegimen(dto: GuardarConfiguracionEvaluacionDto): Promise<void> {
    if (anioSeleccionadoId.value === null) {
      return;
    }
    guardando.value = true;
    try {
      configuracion.value = await configuracionEvaluacionService.guardar(
        anioSeleccionadoId.value,
        dto,
      );
    } finally {
      guardando.value = false;
    }
  }

  return {
    anios,
    anioSeleccionadoId,
    anioSeleccionado,
    niveles,
    configuracion,
    cargando,
    guardando,
    inicializar,
    seleccionarAnio,
    guardarRegimen,
  };
});
