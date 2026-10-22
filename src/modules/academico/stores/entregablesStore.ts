import axios from 'axios';
import { defineStore } from 'pinia';
import { ref } from 'vue';

import { interpretarErrorApi } from '@/shared/api/errores';
import { entregablesService } from '../services/entregablesService';
import type {
  CrearEntregablePayload,
  Entregable,
  ReponderarEntregablesPayload,
} from '../types/Entregable';
import type { PeriodoAcademicoApiDto, ResumenPonderacionesApiDto } from '../types/EntregablesApi';
import { validarReponderacion } from '../utils/ponderacionesEntregables';

function mensajeDeError(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const interpretado = interpretarErrorApi(error);
    return interpretado.detalles.length ? interpretado.detalles.join(' ') : interpretado.mensaje;
  }
  return error instanceof Error ? error.message : 'No se pudo completar la operación.';
}

export const useEntregablesStore = defineStore('entregables', () => {
  const entregables = ref<Entregable[]>([]);
  const resumen = ref<ResumenPonderacionesApiDto | null>(null);
  const cargando = ref(false);
  const mensajeError = ref<string | null>(null);
  const errorResumen = ref<string | null>(null);
  let versionCarga = 0;
  let contextoActual: {
    asignacionCursoId: string;
    periodoAcademicoId: string;
    estadoPeriodo: PeriodoAcademicoApiDto['estado'] | null;
  } | null = null;

  function esContextoActual(payload: {
    asignacionCursoId: string;
    periodoAcademicoId: string;
  }): boolean {
    return (
      contextoActual?.asignacionCursoId === payload.asignacionCursoId &&
      contextoActual?.periodoAcademicoId === payload.periodoAcademicoId
    );
  }

  function limpiar(): void {
    versionCarga++;
    contextoActual = null;
    entregables.value = [];
    resumen.value = null;
    mensajeError.value = null;
    errorResumen.value = null;
    cargando.value = false;
  }

  async function actualizarResumen(
    asignacionCursoId: string,
    periodoAcademicoId: string,
    version: number,
  ): Promise<void> {
    try {
      const resultado = await entregablesService.obtenerResumen(
        asignacionCursoId,
        periodoAcademicoId,
      );
      if (version === versionCarga) {
        resumen.value = resultado;
        errorResumen.value = null;
      }
    } catch (error) {
      if (version === versionCarga) {
        resumen.value = null;
        errorResumen.value = mensajeDeError(error);
      }
    }
  }

  async function cargar(
    asignacionCursoId: string,
    periodoAcademicoId: string,
    estadoPeriodo: PeriodoAcademicoApiDto['estado'] | null = null,
  ): Promise<void> {
    limpiar();
    const version = versionCarga;
    contextoActual = { asignacionCursoId, periodoAcademicoId, estadoPeriodo };
    cargando.value = true;
    await Promise.all([
      (async () => {
        try {
          const resultado = await entregablesService.listar(asignacionCursoId, periodoAcademicoId);
          if (version === versionCarga) entregables.value = resultado;
        } catch (error) {
          if (version === versionCarga) mensajeError.value = mensajeDeError(error);
        }
      })(),
      actualizarResumen(asignacionCursoId, periodoAcademicoId, version),
    ]);
    if (version === versionCarga) cargando.value = false;
  }

  async function registrar(payload: CrearEntregablePayload): Promise<boolean> {
    if (cargando.value || !esContextoActual(payload)) return false;
    if (contextoActual?.estadoPeriodo !== 'ABIERTO') {
      mensajeError.value = 'Solo se pueden crear entregables en un periodo activo.';
      return false;
    }
    const version = versionCarga;
    cargando.value = true;
    mensajeError.value = null;
    try {
      const creado = await entregablesService.registrar(payload);
      if (version === versionCarga && esContextoActual(payload)) {
        entregables.value.push(creado);
        // Un fallo del resumen no convierte un POST exitoso en un registro fallido.
        await actualizarResumen(payload.asignacionCursoId, payload.periodoAcademicoId, version);
      }
      return true;
    } catch (error) {
      if (version === versionCarga) mensajeError.value = mensajeDeError(error);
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
      validarReponderacion(entregables.value, payload, contextoActual?.estadoPeriodo ?? null);
      cargando.value = true;
      const resultado = await entregablesService.reponderar(payload);
      if (version === versionCarga && esContextoActual(payload)) {
        const pesos = new Map(resultado.entregables.map((item) => [item.id, item.pesoComponente]));
        entregables.value = entregables.value.map((entregable) => ({
          ...entregable,
          peso: pesos.get(entregable.id) ?? entregable.peso,
        }));
        resumen.value = resultado;
        errorResumen.value = null;
      }
      return true;
    } catch (error) {
      if (version === versionCarga) mensajeError.value = mensajeDeError(error);
      return false;
    } finally {
      if (version === versionCarga) cargando.value = false;
    }
  }

  return {
    entregables,
    resumen,
    cargando,
    mensajeError,
    errorResumen,
    limpiar,
    cargar,
    registrar,
    reponderar,
  };
});
