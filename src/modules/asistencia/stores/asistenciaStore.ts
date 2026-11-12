import { defineStore } from 'pinia';
import { computed, ref } from 'vue';

import { asistenciaService } from '@/modules/asistencia/services/asistenciaService';
import type {
  CambioEntrada,
  DiaDeAsistencia,
  EntradaBorrador,
  EstadoAsistencia,
  ModoAsistencia,
  RegistroEntrada,
  TotalesAsistencia,
} from '@/modules/asistencia/types/Asistencia';

/** Borrador de partida: lo ya guardado en el servidor, y sin marcar donde aún no hay registro. */
function borradorDesde(dia: DiaDeAsistencia): Record<string, EntradaBorrador> {
  const borrador: Record<string, EntradaBorrador> = {};
  for (const alumno of dia.alumnos) {
    borrador[alumno.matriculaId] = {
      estado: alumno.registro?.estado ?? null,
      observacion: alumno.registro?.observacion ?? '',
    };
  }
  return borrador;
}

/** Una observación vacía o de solo espacios se guarda como `null`. */
function observacionLimpia(texto: string): string | null {
  return texto.trim() || null;
}

/** Porcentaje con un decimal; 0 cuando no hay alumnos para no producir NaN. */
function porcentaje(cantidad: number, total: number): number {
  return total === 0 ? 0 : Math.round((cantidad / total) * 1000) / 10;
}

// oxlint-disable-next-line max-lines-per-function -- el setup de Pinia reúne el estado y las acciones del módulo; cada acción interna sí cumple el límite.
export const useAsistenciaStore = defineStore('asistencia', () => {
  const dia = ref<DiaDeAsistencia | null>(null);
  const borrador = ref<Record<string, EntradaBorrador>>({});
  const editando = ref(false);
  const cargando = ref(false);
  const guardando = ref(false);

  // Identifica la consulta más reciente para descartar respuestas tardías al cambiar de fecha.
  let ultimaConsulta = 0;

  const modo = computed<ModoAsistencia | null>(() => {
    if (!dia.value) {
      return null;
    }
    const { tipoDia, registroExiste } = dia.value;
    if (tipoDia === 'FUERA_DEL_ANIO') {
      return 'fueraDelAnio';
    }
    if (tipoDia === 'SIN_CLASES') {
      return 'sinClases';
    }
    if (tipoDia === 'FUTURO') {
      return 'futuro';
    }
    if (tipoDia === 'PASADO') {
      return registroExiste ? 'consulta' : 'sinRegistro';
    }
    if (!registroExiste) {
      return 'pendiente';
    }
    return editando.value ? 'editando' : 'registrado';
  });

  /** Solo hoy admite marcar: sin registro todavía o corrigiendo el ya guardado. */
  const admiteMarcar = computed(() => modo.value === 'pendiente' || modo.value === 'editando');

  const totales = computed<TotalesAsistencia>(() => {
    const alumnos = dia.value?.alumnos ?? [];
    // Al marcar cuenta el borrador en vivo; en el resto, lo guardado en el servidor.
    const estados = admiteMarcar.value
      ? alumnos.map((a) => borrador.value[a.matriculaId]?.estado)
      : alumnos.map((a) => a.registro?.estado);
    const presentes = estados.filter((e) => e === 'PRESENTE').length;
    const tardanzas = estados.filter((e) => e === 'TARDANZA').length;
    const ausentes = estados.filter((e) => e === 'AUSENTE').length;
    return {
      alumnos: alumnos.length,
      presentes,
      tardanzas,
      ausentes,
      porcentajePresentes: porcentaje(presentes, alumnos.length),
      porcentajeTardanzas: porcentaje(tardanzas, alumnos.length),
      porcentajeAusentes: porcentaje(ausentes, alumnos.length),
    };
  });

  /** Solo las diferencias contra lo guardado, con únicamente las columnas que cambiaron. */
  const cambios = computed<CambioEntrada[]>(() => {
    const resultado: CambioEntrada[] = [];
    for (const alumno of dia.value?.alumnos ?? []) {
      const actual = borrador.value[alumno.matriculaId];
      if (!actual) {
        continue;
      }
      const cambio: CambioEntrada = { matriculaId: alumno.matriculaId };
      if (actual.estado && actual.estado !== alumno.registro?.estado) {
        cambio.estado = actual.estado;
      }
      const observacion = observacionLimpia(actual.observacion);
      if (observacion !== (alumno.registro?.observacion?.trim() || null)) {
        cambio.observacion = observacion;
      }
      if (cambio.estado !== undefined || cambio.observacion !== undefined) {
        resultado.push(cambio);
      }
    }
    return resultado;
  });

  const puedeGuardar = computed(() => {
    const alumnos = dia.value?.alumnos ?? [];
    // Una sección sin alumnos no tiene nada que registrar.
    const completo =
      alumnos.length > 0 && alumnos.every((a) => borrador.value[a.matriculaId]?.estado);
    if (modo.value === 'pendiente') {
      return completo;
    }
    if (modo.value === 'editando') {
      return completo && cambios.value.length > 0;
    }
    return false;
  });

  /**
   * Carga la asistencia de una fecha (hoy si no se indica) y arma el borrador con ella. Una
   * respuesta o error que llega después de pedir otra fecha se descarta.
   */
  async function cargar(fecha?: string): Promise<void> {
    ultimaConsulta += 1;
    const consulta = ultimaConsulta;
    editando.value = false;
    cargando.value = true;
    try {
      const respuesta = await asistenciaService.consultar(fecha);
      if (consulta === ultimaConsulta) {
        dia.value = respuesta;
        borrador.value = borradorDesde(respuesta);
      }
    } catch (error) {
      // Al teclear una fecha salen consultas intermedias (p. ej. año 0002) que el servidor rechaza:
      // solo el error de la consulta vigente debe llegar a la pantalla.
      if (consulta === ultimaConsulta) {
        throw error;
      }
    } finally {
      if (consulta === ultimaConsulta) {
        cargando.value = false;
      }
    }
  }

  function marcar(matriculaId: string, estado: EstadoAsistencia): void {
    const entrada = borrador.value[matriculaId];
    if (admiteMarcar.value && entrada) {
      entrada.estado = estado;
    }
  }

  function observar(matriculaId: string, texto: string): void {
    const entrada = borrador.value[matriculaId];
    if (admiteMarcar.value && entrada) {
      entrada.observacion = texto;
    }
  }

  /** Solo rellena el borrador; nada se envía hasta guardar. */
  function marcarTodosPresente(): void {
    if (!admiteMarcar.value) {
      return;
    }
    for (const entrada of Object.values(borrador.value)) {
      entrada.estado = 'PRESENTE';
    }
  }

  function iniciarEdicion(): void {
    if (modo.value === 'registrado') {
      editando.value = true;
    }
  }

  /** Descarta lo marcado y vuelve a lo que tiene guardado el servidor. */
  function cancelar(): void {
    if (dia.value) {
      borrador.value = borradorDesde(dia.value);
    }
    editando.value = false;
  }

  /** Un registro por alumno con lo marcado en el borrador; los que no tienen estado se omiten. */
  function registrosDelBorrador(
    alumnos: NonNullable<typeof dia.value>['alumnos'],
  ): RegistroEntrada[] {
    const registros: RegistroEntrada[] = [];
    for (const alumno of alumnos) {
      const entrada = borrador.value[alumno.matriculaId];
      // `puedeGuardar` ya garantiza que todos tienen estado.
      if (entrada?.estado) {
        registros.push({
          matriculaId: alumno.matriculaId,
          estado: entrada.estado,
          observacion: observacionLimpia(entrada.observacion),
        });
      }
    }
    return registros;
  }

  /**
   * Registra el día (pendiente) o corrige solo lo cambiado (editando) y deja el día que devolvió
   * el servidor, sin volver a consultarlo. Ignora la llamada si ya hay un guardado en curso, para
   * que un doble clic no envíe dos solicitudes. Si falla, relanza el error y conserva el borrador.
   * Si mientras guardaba se pidió otra fecha, el guardado se completa pero su respuesta se descarta.
   */
  async function guardar(): Promise<void> {
    if (guardando.value || !puedeGuardar.value || !dia.value) {
      return;
    }
    const registros = registrosDelBorrador(dia.value.alumnos);
    const consulta = ultimaConsulta;
    guardando.value = true;
    try {
      const respuesta =
        modo.value === 'pendiente'
          ? await asistenciaService.registrarHoy(registros)
          : await asistenciaService.corregirHoy(cambios.value);
      if (consulta === ultimaConsulta) {
        dia.value = respuesta;
        borrador.value = borradorDesde(respuesta);
        editando.value = false;
      }
    } finally {
      guardando.value = false;
    }
  }

  return {
    dia,
    borrador,
    editando,
    cargando,
    guardando,
    modo,
    totales,
    puedeGuardar,
    cargar,
    marcar,
    observar,
    marcarTodosPresente,
    iniciarEdicion,
    cancelar,
    guardar,
  };
});
