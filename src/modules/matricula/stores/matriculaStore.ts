import { defineStore } from 'pinia';
import { computed, ref } from 'vue';

import { matriculaService } from '@/modules/matricula/services/matriculaService';
import { portalApoderadoService } from '@/modules/matricula/services/portalApoderadoService';
import type {
  MatriculaIniciada,
  ResumenApoderado,
  SeccionVacantes,
  SituacionMatriculaEstudiante,
  TarifasAnioEscolar,
} from '@/modules/matricula/types/Matricula';

/**
 * Estado compartido por las pantallas de matrícula: los años escolares que admiten matrícula y
 * el año con el que se está trabajando, para no volver a elegirlo en cada pantalla.
 */
export const useMatriculaStore = defineStore('matricula', () => {
  const anios = ref<TarifasAnioEscolar[]>([]);
  const anioSeleccionadoId = ref<string | null>(null);
  const cargado = ref(false);

  const anioSeleccionado = computed<TarifasAnioEscolar | null>(
    () => anios.value.find((a) => a.anioEscolarId === anioSeleccionadoId.value) ?? null,
  );

  /** Año en curso: origen de la matrícula por continuidad. */
  const anioActivo = computed<TarifasAnioEscolar | null>(
    () => anios.value.find((a) => a.estado === 'ACTIVO') ?? null,
  );

  /** Año siguiente al activo: destino natural de la matrícula del nuevo periodo. */
  const anioPorAbrir = computed<TarifasAnioEscolar | null>(
    () =>
      [...anios.value].filter((a) => a.estado === 'POR_ABRIR').sort((a, b) => a.anio - b.anio)[0] ??
      null,
  );

  /**
   * Carga los años una sola vez; por defecto selecciona el año activo o, si no hay, el año por
   * abrir. Es el mismo criterio del backend (`obtenerAnioProceso`), así el encargado ve las fichas
   * que envían las familias en el portal.
   */
  async function cargarAnios(forzar = false): Promise<void> {
    if (cargado.value && !forzar) {
      return;
    }
    anios.value = await matriculaService.listarAniosMatriculables();
    cargado.value = true;
    const existe = anios.value.some((a) => a.anioEscolarId === anioSeleccionadoId.value);
    if (!existe) {
      anioSeleccionadoId.value =
        anioActivo.value?.anioEscolarId ?? anioPorAbrir.value?.anioEscolarId ?? null;
    }
  }

  function seleccionarAnio(id: string): void {
    anioSeleccionadoId.value = id;
  }

  /** AD-H07: resumen de los hijos del apoderado para su panel principal. */
  function obtenerResumenApoderado(): Promise<ResumenApoderado> {
    return portalApoderadoService.obtenerResumen();
  }

  /** Situación de matrícula de los estudiantes listados en Personal Administrativo. */
  function consultarSituacionEstudiantes(
    estudianteIds: string[],
  ): Promise<SituacionMatriculaEstudiante[]> {
    return matriculaService.consultarSituacionEstudiantes(estudianteIds);
  }

  /** Inicia la matrícula de un estudiante registrado (flujo de admisión). */
  function iniciarMatriculaEstudiante(
    estudianteId: string,
    datos: { anioEscolarId: string; gradoId: string },
  ): Promise<MatriculaIniciada> {
    return matriculaService.iniciarMatriculaEstudiante(estudianteId, datos);
  }

  /** Asigna la sección elegida por el encargado antes de emitir la orden de pago. */
  function asignarSeccion(
    matriculaId: string,
    seccionGradoAnioId: string,
  ): Promise<{ matriculaId: string; seccion: { id: string; nombre: string } }> {
    return matriculaService.asignarSeccion(matriculaId, seccionGradoAnioId);
  }

  /** Secciones de un año con sus vacantes; de aquí salen los grados disponibles. */
  function listarSeccionesConVacantes(anioEscolarId: string): Promise<SeccionVacantes[]> {
    return matriculaService.listarSeccionesConVacantes(anioEscolarId);
  }

  return {
    anios,
    anioSeleccionadoId,
    anioSeleccionado,
    anioActivo,
    anioPorAbrir,
    cargarAnios,
    seleccionarAnio,
    obtenerResumenApoderado,
    consultarSituacionEstudiantes,
    iniciarMatriculaEstudiante,
    asignarSeccion,
    listarSeccionesConVacantes,
  };
});
