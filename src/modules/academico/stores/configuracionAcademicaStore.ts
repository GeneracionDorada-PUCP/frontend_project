import { defineStore } from 'pinia';
import { computed, ref } from 'vue';

import { configuracionEvaluacionService } from '@/modules/academico/services/configuracionEvaluacionService';
import { periodosConfiguracionService } from '@/modules/academico/services/periodosConfiguracionService';
import type {
  PeriodoAcademico,
  PeriodoAcademicoConfiguracion,
} from '@/modules/academico/types/PeriodosAcademicos';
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
  const borradoresRegimenPorAnio = ref<Record<string, GuardarConfiguracionEvaluacionDto>>({});
  const periodosPorAnio = ref<Record<string, PeriodoAcademico[]>>({});
  const borradoresPeriodosPorAnio = ref<Record<string, PeriodoAcademicoConfiguracion[]>>({});
  const cargando = ref(false);
  const guardando = ref(false);

  const anioSeleccionado = computed(
    () => anios.value.find((anio) => anio.id === anioSeleccionadoId.value) ?? null,
  );

  async function cargarPeriodos(anioId: string): Promise<void> {
    if (Object.prototype.hasOwnProperty.call(periodosPorAnio.value, anioId)) {
      return;
    }
    periodosPorAnio.value[anioId] = await periodosConfiguracionService.listar(anioId);
  }

  function guardarBorradorPeriodos(
    anioId: string,
    periodos: PeriodoAcademicoConfiguracion[],
  ): void {
    borradoresPeriodosPorAnio.value[anioId] = periodos.map((periodo) => ({ ...periodo }));
  }

  function guardarBorradorRegimen(anioId: string, datos: GuardarConfiguracionEvaluacionDto): void {
    borradoresRegimenPorAnio.value[anioId] = {
      ...datos,
      equivalencias: datos.equivalencias?.map((rango) => ({ ...rango })),
      idStep: undefined,
    };
  }

  async function guardarPeriodos(
    anioId: string,
    periodos: PeriodoAcademicoConfiguracion[],
  ): Promise<PeriodoAcademico[]> {
    const guardados = await periodosConfiguracionService.guardar(anioId, periodos);
    periodosPorAnio.value[anioId] = guardados;
    borradoresPeriodosPorAnio.value[anioId] = guardados.map(
      ({ orden, fechaInicio, fechaFin, estado }) => ({
        orden,
        fechaInicio: fechaInicio.slice(0, 10),
        fechaFin: fechaFin.slice(0, 10),
        estado,
      }),
    );
    return guardados;
  }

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

      if (anioSeleccionadoId.value !== null) {
        const seleccionado = anioSeleccionadoId.value;
        const [configuracionCargada] = await Promise.all([
          configuracionEvaluacionService.obtener(seleccionado),
          cargarPeriodos(seleccionado),
        ]);
        configuracion.value = configuracionCargada;
      } else {
        configuracion.value = null;
      }
    } finally {
      cargando.value = false;
    }
  }

  /** Cambia el año que se configura y carga su régimen de calificación. */
  async function seleccionarAnio(anioId: string): Promise<void> {
    cargando.value = true;
    try {
      const [configuracionCargada] = await Promise.all([
        configuracionEvaluacionService.obtener(anioId),
        cargarPeriodos(anioId),
      ]);
      configuracion.value = configuracionCargada;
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
      delete borradoresRegimenPorAnio.value[anioSeleccionadoId.value];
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
    borradoresRegimenPorAnio,
    periodosPorAnio,
    borradoresPeriodosPorAnio,
    cargando,
    guardando,
    inicializar,
    seleccionarAnio,
    guardarRegimen,
    cargarPeriodos,
    guardarBorradorPeriodos,
    guardarBorradorRegimen,
    guardarPeriodos,
  };
});
