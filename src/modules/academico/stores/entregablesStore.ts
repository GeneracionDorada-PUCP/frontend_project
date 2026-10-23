import axios from 'axios';
import { defineStore } from 'pinia';
import { ref } from 'vue';

import { interpretarErrorApi } from '@/shared/api/errores';
import { entregablesService } from '../services/entregablesService';
import type {
  CrearEntregablePayload,
  EditarEntregablePayload,
  Entregable,
  ReponderarEntregablesPayload,
} from '../types/Entregable';
import type { PeriodoAcademicoApiDto, ResumenPonderacionesApiDto } from '../types/EntregablesApi';
import { validarReponderacion } from '../utils/ponderacionesEntregables';
import { restriccionCrearSubentregable } from '../utils/creacionSubentregables';
import { construirJerarquiaEntregables } from '../utils/jerarquiaEntregables';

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
  const avisoRegistro = ref<string | null>(null);
  const ultimoCreadoId = ref<string | null>(null);
  let versionCarga = 0;
  let contextoActual: {
    asignacionCursoId: string;
    periodoAcademicoId: string;
    estadoPeriodo: PeriodoAcademicoApiDto['estado'] | null;
    permiteEdicion: boolean;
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
    avisoRegistro.value = null;
    ultimoCreadoId.value = null;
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
    permiteEdicion = estadoPeriodo === 'ABIERTO',
  ): Promise<void> {
    limpiar();
    const version = versionCarga;
    contextoActual = { asignacionCursoId, periodoAcademicoId, estadoPeriodo, permiteEdicion };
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
    if (contextoActual?.estadoPeriodo !== 'ABIERTO' || !contextoActual.permiteEdicion) {
      mensajeError.value = 'Solo se pueden crear entregables en un periodo activo.';
      return false;
    }
    const version = versionCarga;
    cargando.value = true;
    mensajeError.value = null;
    avisoRegistro.value = null;
    ultimoCreadoId.value = null;
    try {
      if (payload.entregablePadreId !== null) {
        const padreId = payload.entregablePadreId;
        const validarPadre = (padre: Entregable | undefined) => {
          const restriccion = restriccionCrearSubentregable(padre, contextoActual!);
          if (restriccion) throw new Error(restriccion);
          if (!construirJerarquiaEntregables(entregables.value).porId.has(padreId)) {
            throw new Error('No se puede agregar un hijo a una rama con referencias inválidas.');
          }
        };
        validarPadre(entregables.value.find((item) => item.id === padreId));
        const padre = await entregablesService.obtener(padreId);
        if (version !== versionCarga || !esContextoActual(payload)) return false;
        entregables.value = entregables.value.map((item) => (item.id === padreId ? padre : item));
        validarPadre(padre);
      }
      const creado = await entregablesService.registrar(payload);
      if (version === versionCarga && esContextoActual(payload)) {
        entregables.value = [...entregables.value.filter((item) => item.id !== creado.id), creado];
        ultimoCreadoId.value = creado.id;
        // Un fallo del resumen no convierte un POST exitoso en un registro fallido.
        await actualizarResumen(payload.asignacionCursoId, payload.periodoAcademicoId, version);
        if (version === versionCarga && payload.entregablePadreId !== null && errorResumen.value) {
          avisoRegistro.value =
            'El subentregable se creó correctamente, pero no se pudo actualizar el resumen. Actualiza el listado; no es necesario volver a guardarlo.';
        }
      }
      return true;
    } catch (error) {
      if (version === versionCarga) mensajeError.value = mensajeDeError(error);
      return false;
    } finally {
      if (version === versionCarga) cargando.value = false;
    }
  }

  /** Reintenta únicamente lecturas y conserva el listado si alguna consulta falla. */
  async function actualizarListado(): Promise<boolean> {
    if (cargando.value || !contextoActual) return false;
    const contexto = contextoActual;
    const version = versionCarga;
    cargando.value = true;
    mensajeError.value = null;
    try {
      const resultado = await entregablesService.listar(
        contexto.asignacionCursoId,
        contexto.periodoAcademicoId,
      );
      if (version !== versionCarga) return false;
      entregables.value = resultado;
      await actualizarResumen(contexto.asignacionCursoId, contexto.periodoAcademicoId, version);
      if (version !== versionCarga) return false;
      if (!errorResumen.value) avisoRegistro.value = null;
      return !errorResumen.value;
    } catch (error) {
      if (version === versionCarga) mensajeError.value = mensajeDeError(error);
      return false;
    } finally {
      if (version === versionCarga) cargando.value = false;
    }
  }

  function obtenerBorrador(id: string): Entregable | null {
    const entregable = entregables.value.find((item) => item.id === id);
    if (!entregable || !esContextoActual(entregable)) {
      mensajeError.value = 'El entregable ya no está disponible en este curso y periodo.';
      return null;
    }
    if (entregable.estado !== 'BORRADOR') {
      mensajeError.value = 'Solo se pueden editar o eliminar entregables en Borrador.';
      return null;
    }
    return entregable;
  }

  async function editar(id: string, datos: EditarEntregablePayload): Promise<boolean> {
    if (cargando.value) return false;
    if (contextoActual?.estadoPeriodo !== 'ABIERTO' || !contextoActual.permiteEdicion) {
      mensajeError.value = 'Solo se pueden editar entregables en un periodo activo.';
      return false;
    }
    const actual = obtenerBorrador(id);
    if (!actual) return false;
    const version = versionCarga;
    cargando.value = true;
    mensajeError.value = null;
    try {
      const actualizado = await entregablesService.editar(id, datos);
      if (version === versionCarga && esContextoActual(actual)) {
        entregables.value = entregables.value.map((item) => (item.id === id ? actualizado : item));
        await actualizarResumen(actual.asignacionCursoId, actual.periodoAcademicoId, version);
      }
      return true;
    } catch (error) {
      if (version === versionCarga) mensajeError.value = mensajeDeError(error);
      return false;
    } finally {
      if (version === versionCarga) cargando.value = false;
    }
  }

  async function eliminar(id: string): Promise<boolean> {
    if (cargando.value) return false;
    if (contextoActual?.estadoPeriodo !== 'ABIERTO' || !contextoActual.permiteEdicion) {
      mensajeError.value = 'Solo se pueden eliminar entregables en un periodo activo.';
      return false;
    }
    const actual = obtenerBorrador(id);
    if (!actual) return false;
    const version = versionCarga;
    cargando.value = true;
    mensajeError.value = null;
    try {
      await entregablesService.eliminar(id);
      if (version === versionCarga && esContextoActual(actual)) {
        entregables.value = entregables.value.filter((item) => item.id !== id);
        // DELETE ya terminó: un fallo posterior del resumen no debe ofrecer repetirlo.
        await actualizarResumen(actual.asignacionCursoId, actual.periodoAcademicoId, version);
      }
      return true;
    } catch (error) {
      if (version === versionCarga) mensajeError.value = mensajeDeError(error);
      return false;
    } finally {
      if (version === versionCarga) cargando.value = false;
    }
  }

  async function publicar(id: string): Promise<boolean> {
    if (cargando.value) return false;
    if (contextoActual?.estadoPeriodo !== 'ABIERTO' || !contextoActual.permiteEdicion) {
      mensajeError.value = 'Solo se pueden publicar entregables en un periodo activo.';
      return false;
    }
    const actual = obtenerBorrador(id);
    if (!actual) return false;
    const tieneHijos = entregables.value.some((item) => item.entregablePadreId === id);
    if (tieneHijos) {
      mensajeError.value = 'Solo se pueden publicar entregables que no tengan subentregables (hojas).';
      return false;
    }
    const version = versionCarga;
    cargando.value = true;
    mensajeError.value = null;
    try {
      const publicado = await entregablesService.publicar(id);
      if (version === versionCarga && esContextoActual(actual)) {
        entregables.value = entregables.value.map((item) => (item.id === id ? publicado : item));
        await actualizarResumen(actual.asignacionCursoId, actual.periodoAcademicoId, version);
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
    if (!contextoActual?.permiteEdicion) {
      mensajeError.value = 'El contexto académico actual solo permite consultar ponderaciones.';
      return false;
    }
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
    avisoRegistro,
    ultimoCreadoId,
    limpiar,
    cargar,
    registrar,
    actualizarListado,
    editar,
    eliminar,
    publicar,
    reponderar,
  };
});
