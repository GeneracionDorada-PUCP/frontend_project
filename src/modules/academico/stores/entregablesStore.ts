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
import {
  evaluarPublicacion,
  restriccionModificarEstructura,
} from '../utils/publicacionEntregables';
import { contratoPublicacion } from '../services/contratoPublicacion';
import { periodoAcademicoService } from '../services/periodoAcademicoService';
import { finalizacionCursoService } from '../services/finalizacionCursoService';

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
  const listadoCompleto = ref(false);
  const contextoBloqueado = ref(false);
  const estadoPeriodoVigente = ref<PeriodoAcademicoApiDto['estado'] | null>(null);
  const avisoPublicacion = ref<string | null>(null);
  const publicacionesConfirmadas = new Set<string>();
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
    listadoCompleto.value = false;
    contextoBloqueado.value = false;
    estadoPeriodoVigente.value = null;
    avisoPublicacion.value = null;
    publicacionesConfirmadas.clear();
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
    permiteEdicion = estadoPeriodo === 'ABIERTO' || estadoPeriodo === 'POR_ABRIR',
  ): Promise<void> {
    limpiar();
    const version = versionCarga;
    contextoActual = { asignacionCursoId, periodoAcademicoId, estadoPeriodo, permiteEdicion };
    estadoPeriodoVigente.value = estadoPeriodo;
    cargando.value = true;
    await Promise.all([
      (async () => {
        try {
          const resultado = await entregablesService.listar(asignacionCursoId, periodoAcademicoId);
          if (version === versionCarga) {
            entregables.value = resultado;
            listadoCompleto.value = true;
          }
        } catch (error) {
          if (version === versionCarga) {
            mensajeError.value = mensajeDeError(error);
          }
        }
      })(),
      actualizarResumen(asignacionCursoId, periodoAcademicoId, version),
    ]);
    if (version === versionCarga) {
      cargando.value = false;
    }
  }

  async function registrar(payload: CrearEntregablePayload): Promise<boolean> {
    if (cargando.value || !esContextoActual(payload)) {
      return false;
    }
    if (
      (contextoActual?.estadoPeriodo !== 'ABIERTO' &&
        contextoActual?.estadoPeriodo !== 'POR_ABRIR') ||
      !contextoActual.permiteEdicion
    ) {
      mensajeError.value = 'Solo se pueden crear entregables en un periodo activo o por abrir.';
      return false;
    }
    const version = versionCarga;
    cargando.value = true;
    mensajeError.value = null;
    avisoRegistro.value = null;
    ultimoCreadoId.value = null;
    try {
      if (!(await comprobarContextoVigente(version))) {
        return false;
      }
      if (payload.entregablePadreId !== null) {
        const padreId = payload.entregablePadreId;
        const validarPadre = (padre: Entregable | undefined) => {
          const restriccion = restriccionCrearSubentregable(padre, contextoActual!);
          if (restriccion) {
            throw new Error(restriccion);
          }
          if (!construirJerarquiaEntregables(entregables.value).porId.has(padreId)) {
            throw new Error('No se puede agregar un hijo a una rama con referencias inválidas.');
          }
          const bloqueo = restriccionModificarEstructura(entregables.value, padreId);
          if (bloqueo) {
            throw new Error(bloqueo);
          }
        };
        validarPadre(entregables.value.find((item) => item.id === padreId));
        await refrescarRama(padreId, version);
        if (version !== versionCarga || !esContextoActual(payload)) {
          return false;
        }
        validarPadre(entregables.value.find((item) => item.id === padreId));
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
      if (version === versionCarga) {
        mensajeError.value = mensajeDeError(error);
      }
      return false;
    } finally {
      if (version === versionCarga) {
        cargando.value = false;
      }
    }
  }

  /** Reintenta únicamente lecturas y conserva el listado si alguna consulta falla. */
  async function actualizarListado(): Promise<boolean> {
    if (cargando.value || !contextoActual) {
      return false;
    }
    const contexto = contextoActual;
    const version = versionCarga;
    cargando.value = true;
    mensajeError.value = null;
    try {
      const resultado = await entregablesService.listar(
        contexto.asignacionCursoId,
        contexto.periodoAcademicoId,
      );
      if (version !== versionCarga) {
        return false;
      }
      entregables.value = resultado;
      listadoCompleto.value = true;
      await actualizarResumen(contexto.asignacionCursoId, contexto.periodoAcademicoId, version);
      if (version !== versionCarga) {
        return false;
      }
      if (!errorResumen.value) {
        avisoRegistro.value = null;
        avisoPublicacion.value = null;
      }
      return !errorResumen.value;
    } catch (error) {
      if (version === versionCarga) {
        listadoCompleto.value = false;
        mensajeError.value = mensajeDeError(error);
      }
      return false;
    } finally {
      if (version === versionCarga) {
        cargando.value = false;
      }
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
    const bloqueo = restriccionModificarEstructura(entregables.value, id);
    if (bloqueo) {
      mensajeError.value = bloqueo;
      return null;
    }
    return entregable;
  }

  /** Relee el nodo y todos sus ancestros para invalidar formularios abiertos con datos antiguos. */
  async function refrescarRama(id: string, version: number): Promise<void> {
    const vistos = new Set<string>();
    let actual: string | null = id;
    while (actual !== null) {
      if (vistos.has(actual)) {
        throw new Error('La rama contiene referencias circulares.');
      }
      vistos.add(actual);
      const nodo = await entregablesService.obtener(actual);
      if (version !== versionCarga) {
        return;
      }
      if (!esContextoActual(nodo)) {
        throw new Error('La rama cambió de curso o periodo. Actualiza el listado.');
      }
      const existe = entregables.value.some((e) => e.id === nodo.id);
      entregables.value = existe
        ? entregables.value.map((e) => (e.id === nodo.id ? nodo : e))
        : [...entregables.value, nodo];
      actual = nodo.entregablePadreId;
    }
  }

  async function comprobarContextoVigente(version: number): Promise<boolean> {
    const contexto = contextoActual;
    if (!contexto) {
      return false;
    }
    const [cursos, estadoAsignacion] = await Promise.all([
      entregablesService.listarCursos(),
      finalizacionCursoService
        .consultarEstado(contexto.asignacionCursoId, contexto.periodoAcademicoId)
        .catch(() => ({ estado: 'ABIERTO' })),
    ]);
    if (version !== versionCarga) {
      return false;
    }
    if (estadoAsignacion.estado === 'FINALIZADO') {
      contextoBloqueado.value = true;
      contexto.permiteEdicion = false;
      throw new Error(
        'El curso ha sido finalizado para este periodo académico y no admite modificaciones.',
      );
    }
    const curso = cursos.find((e) => e.id === contexto.asignacionCursoId);
    if (!curso) {
      throw new Error('Ya no tienes autorización sobre este curso.');
    }
    const vigente = await periodoAcademicoService.obtenerContexto(
      curso.anioEscolarId,
      curso.estadoAnioEscolar ?? '',
      contexto.periodoAcademicoId,
    );
    if (version !== versionCarga) {
      return false;
    }
    estadoPeriodoVigente.value = vigente.periodo.estado;
    if (vigente.periodo.id !== contexto.periodoAcademicoId || !vigente.puedeEditar) {
      contextoBloqueado.value = true;
      contexto.estadoPeriodo = vigente.periodo.estado;
      contexto.permiteEdicion = false;
      throw new Error(vigente.aviso ?? 'El periodo académico ya no permite modificaciones.');
    }
    return true;
  }

  async function publicar(id: string): Promise<boolean> {
    if (cargando.value || !contextoActual || publicacionesConfirmadas.has(id)) {
      return false;
    }
    const contexto = contextoActual;
    const evaluar = () =>
      evaluarPublicacion(entregables.value, id, {
        ...contexto,
        listadoCompleto: listadoCompleto.value,
      });
    const inicial = evaluar();
    if (!inicial.elegible) {
      mensajeError.value = inicial.motivo;
      return false;
    }
    const compatible = inicial.esPadre ? contratoPublicacion.padres : contratoPublicacion.hojas;
    if (!compatible) {
      mensajeError.value = inicial.esPadre
        ? contratoPublicacion.motivoPadres
        : contratoPublicacion.motivoHojas;
      return false;
    }
    const version = versionCarga;
    cargando.value = true;
    mensajeError.value = null;
    avisoPublicacion.value = null;
    try {
      if (!(await comprobarContextoVigente(version))) {
        return false;
      }
      const actuales = await entregablesService.listar(
        contexto.asignacionCursoId,
        contexto.periodoAcademicoId,
      );
      if (version !== versionCarga) {
        return false;
      }
      entregables.value = actuales;
      listadoCompleto.value = true;
      const vigente = evaluar();
      if (!vigente.elegible) {
        throw new Error(vigente.motivo ?? 'No se puede publicar este entregable.');
      }
      if (!(vigente.esPadre ? contratoPublicacion.padres : contratoPublicacion.hojas)) {
        throw new Error(contratoPublicacion.motivoPadres);
      }
      const publicado = await entregablesService.publicar(id);
      if (version !== versionCarga) {
        return true;
      }
      publicacionesConfirmadas.add(id);
      entregables.value = entregables.value.map((e) => (e.id === id ? publicado : e));
      // La escritura ya fue confirmada: recargamos listado y resumen en paralelo.
      await Promise.all([
        (async () => {
          try {
            const listado = await entregablesService.listar(
              contexto.asignacionCursoId,
              contexto.periodoAcademicoId,
            );
            if (version !== versionCarga) {
              return;
            }
            entregables.value = listado;
            listadoCompleto.value = true;
          } catch {
            if (version !== versionCarga) {
              return;
            }
            listadoCompleto.value = false;
            avisoPublicacion.value =
              'La publicación se confirmó, pero no se pudo recargar el árbol. Actualiza el listado; no vuelvas a publicar.';
          }
        })(),
        actualizarResumen(contexto.asignacionCursoId, contexto.periodoAcademicoId, version),
      ]);
      if (version === versionCarga && errorResumen.value) {
        avisoPublicacion.value =
          'La publicación se confirmó, pero no se pudo actualizar el resumen. Actualiza el listado; no vuelvas a publicar.';
      }
      return true;
    } catch (error) {
      if (version === versionCarga) {
        mensajeError.value = mensajeDeError(error);
      }
      return false;
    } finally {
      if (version === versionCarga) {
        cargando.value = false;
      }
    }
  }

  async function editar(id: string, datos: EditarEntregablePayload): Promise<boolean> {
    if (cargando.value) {
      return false;
    }
    if (
      (contextoActual?.estadoPeriodo !== 'ABIERTO' &&
        contextoActual?.estadoPeriodo !== 'POR_ABRIR') ||
      !contextoActual.permiteEdicion
    ) {
      mensajeError.value = 'Solo se pueden editar entregables en un periodo activo o por abrir.';
      return false;
    }
    const actual = obtenerBorrador(id);
    if (!actual) {
      return false;
    }
    const version = versionCarga;
    cargando.value = true;
    mensajeError.value = null;
    try {
      if (!(await comprobarContextoVigente(version))) {
        return false;
      }
      await refrescarRama(id, version);
      if (version !== versionCarga || !obtenerBorrador(id)) {
        return false;
      }
      const actualizado = await entregablesService.editar(id, datos);
      if (version === versionCarga && esContextoActual(actual)) {
        entregables.value = entregables.value.map((item) => (item.id === id ? actualizado : item));
        await actualizarResumen(actual.asignacionCursoId, actual.periodoAcademicoId, version);
      }
      return true;
    } catch (error) {
      if (version === versionCarga) {
        mensajeError.value = mensajeDeError(error);
      }
      return false;
    } finally {
      if (version === versionCarga) {
        cargando.value = false;
      }
    }
  }

  async function eliminar(id: string): Promise<boolean> {
    if (cargando.value) {
      return false;
    }
    if (
      (contextoActual?.estadoPeriodo !== 'ABIERTO' &&
        contextoActual?.estadoPeriodo !== 'POR_ABRIR') ||
      !contextoActual.permiteEdicion
    ) {
      mensajeError.value = 'Solo se pueden eliminar entregables en un periodo activo o por abrir.';
      return false;
    }
    const actual = obtenerBorrador(id);
    if (!actual) {
      return false;
    }
    const version = versionCarga;
    cargando.value = true;
    mensajeError.value = null;
    try {
      if (!(await comprobarContextoVigente(version))) {
        return false;
      }
      await refrescarRama(id, version);
      if (version !== versionCarga || !obtenerBorrador(id)) {
        return false;
      }
      await entregablesService.eliminar(id);
      if (version === versionCarga && esContextoActual(actual)) {
        entregables.value = entregables.value.filter((item) => item.id !== id);
        // DELETE ya terminó: un fallo posterior del resumen no debe ofrecer repetirlo.
        await actualizarResumen(actual.asignacionCursoId, actual.periodoAcademicoId, version);
      }
      return true;
    } catch (error) {
      if (version === versionCarga) {
        mensajeError.value = mensajeDeError(error);
      }
      return false;
    } finally {
      if (version === versionCarga) {
        cargando.value = false;
      }
    }
  }

  async function reponderar(payload: ReponderarEntregablesPayload): Promise<boolean> {
    if (cargando.value || !esContextoActual(payload)) {
      return false;
    }
    if (!contextoActual?.permiteEdicion) {
      mensajeError.value = 'El contexto académico actual solo permite consultar ponderaciones.';
      return false;
    }
    const version = versionCarga;
    mensajeError.value = null;
    try {
      validarReponderacion(entregables.value, payload, contextoActual?.estadoPeriodo ?? null);
      cargando.value = true;
      if (!(await comprobarContextoVigente(version))) {
        return false;
      }
      const resultado = await entregablesService.reponderar(payload);
      if (version === versionCarga && esContextoActual(payload)) {
        const pesos = new Map<string, number>(
          payload.ponderaciones.map((item) => [item.entregableId, item.peso]),
        );
        const aplicarPesosResumen = (
          nodos: Array<{
            id: string;
            pesoComponente: number;
            subEntregables?: Array<{ id: string; pesoComponente: number; subEntregables?: unknown[] }>;
          }>,
        ): void => {
          for (const nodo of nodos) {
            pesos.set(nodo.id, nodo.pesoComponente);
            if (nodo.subEntregables?.length) {
              aplicarPesosResumen(nodo.subEntregables as typeof nodos);
            }
          }
        };
        aplicarPesosResumen(resultado.entregables);
        entregables.value = entregables.value.map((entregable) => ({
          ...entregable,
          peso: pesos.get(entregable.id) ?? entregable.peso,
        }));
        resumen.value = resultado;
        errorResumen.value = null;
      }
      return true;
    } catch (error) {
      if (version === versionCarga) {
        mensajeError.value = mensajeDeError(error);
      }
      return false;
    } finally {
      if (version === versionCarga) {
        cargando.value = false;
      }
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
    listadoCompleto,
    contextoBloqueado,
    estadoPeriodoVigente,
    avisoPublicacion,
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
