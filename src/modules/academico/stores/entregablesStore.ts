import { defineStore } from 'pinia';
import { ref } from 'vue';

import { entregablesService } from '../services/entregablesService';
import type {
  CrearEntregablePayload,
  Entregable,
  ReponderarEntregablesPayload,
} from '../types/Entregable';
import { obtenerEstadoPeriodoSimulado } from '../utils/periodosAcademicosDemo';
import { validarReponderacion } from '../utils/ponderacionesEntregables';

export const useEntregablesStore = defineStore('entregables', () => {
  const entregables = ref<Entregable[]>([]);
  const cargando = ref(false);
  const mensajeError = ref<string | null>(null);
  let versionCarga = 0;
  let contextoActual: { asignacionCursoId: string; periodoAcademicoId: string } | null = null;

  function esContextoActual(payload: {
    asignacionCursoId: string;
    periodoAcademicoId: string;
  }): boolean {
    return (
      contextoActual?.asignacionCursoId === payload.asignacionCursoId &&
      contextoActual?.periodoAcademicoId === payload.periodoAcademicoId
    );
  }

  async function cargar(asignacionCursoId: string, periodoAcademicoId: string): Promise<void> {
    const version = ++versionCarga;
    contextoActual = { asignacionCursoId, periodoAcademicoId };
    entregables.value = [];
    cargando.value = true;
    mensajeError.value = null;

    try {
      const resultado = await entregablesService.listar(asignacionCursoId, periodoAcademicoId);
      if (version === versionCarga) entregables.value = resultado;
    } catch {
      if (version === versionCarga) mensajeError.value = 'No se pudieron cargar los entregables.';
    } finally {
      if (version === versionCarga) cargando.value = false;
    }
  }

  async function registrar(payload: CrearEntregablePayload): Promise<boolean> {
    if (cargando.value || !esContextoActual(payload)) return false;
    const version = versionCarga;
    cargando.value = true;
    mensajeError.value = null;

    try {
      const creado = await entregablesService.registrar(payload);
      if (version === versionCarga && esContextoActual(payload)) entregables.value.push(creado);
      return true;
    } catch {
      if (version === versionCarga) mensajeError.value = 'No se pudo registrar el entregable.';
      return false;
    } finally {
      if (version === versionCarga) cargando.value = false;
    }
  }

  async function reponderar(payload: ReponderarEntregablesPayload): Promise<boolean> {
    if (cargando.value || !esContextoActual(payload)) return false;
    const version = versionCarga;
    mensajeError.value = null;
    try {
      validarReponderacion(
        entregables.value,
        payload,
        obtenerEstadoPeriodoSimulado(payload.periodoAcademicoId),
      );
      cargando.value = true;
      const actualizados = await entregablesService.reponderar(payload);
      if (version === versionCarga && esContextoActual(payload)) entregables.value = actualizados;
      return true;
    } catch (error) {
      if (version === versionCarga) {
        mensajeError.value =
          error instanceof Error ? error.message : 'No se pudieron guardar las ponderaciones.';
      }
      return false;
    } finally {
      if (version === versionCarga) cargando.value = false;
    }
  }

  return {
    entregables,
    cargando,
    mensajeError,
    cargar,
    registrar,
    reponderar,
  };
});
