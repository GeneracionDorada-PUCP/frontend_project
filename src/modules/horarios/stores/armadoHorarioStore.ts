import { defineStore } from 'pinia';
import { computed, ref } from 'vue';

import { estructuraEscolarService } from '@/modules/estructura-escolar/services/estructuraEscolarService';
import type { AnioEscolar, Grado } from '@/modules/estructura-escolar/types/EstructuraEscolar';
import { armadoHorariosService } from '@/modules/horarios/services/armadoHorariosService';
import type {
  ClaseSinAula,
  ColocarClaseDto,
  ConsultaDisponibilidad,
  ConsultaEspacios,
  DiaSemana,
  EstadoHorario,
  SeccionConEstadoHorario,
  VistaDisponibilidad,
  VistaDocentesCurso,
  VistaEspacios,
  VistaHorario,
} from '@/modules/horarios/types/Horario';
import {
  clasesSinAula as listarClasesSinAula,
  listarFranjas,
} from '@/modules/horarios/utils/grilla';
import { obtenerCodigoError } from '@/shared/api/errores';

/**
 * Códigos que indican que la pantalla quedó desactualizada: otra persona editó, aprobó o reabrió
 * el horario mientras se trabajaba. Tras ellos se vuelve a cargar el horario.
 */
const CODIGOS_HORARIO_DESACTUALIZADO = new Set([
  'HORARIO_MODIFICADO',
  'HORARIO_NO_EDITABLE',
  'ESTADO_INVALIDO',
]);

/** Estado del horario por el que se filtra la lista de secciones; `todos` no restringe. */
export type FiltroEstadoHorario = 'todos' | 'PUBLICADO' | 'BORRADOR' | 'SIN_HORARIO';

/** Si el estado del horario de una sección cumple el filtro; «sin horario» es la ausencia de horario. */
function coincideConEstado(
  estadoHorario: EstadoHorario | null,
  filtro: FiltroEstadoHorario,
): boolean {
  if (filtro === 'todos') {
    return true;
  }
  return filtro === 'SIN_HORARIO' ? estadoHorario === null : estadoHorario === filtro;
}

/**
 * Estado del armado de horarios: las secciones del año elegido (con el estado de su horario), guardadas en
 * memoria, los filtros elegidos sobre ellas y el horario que se está armando. Cada año se pide una sola vez, al
 * elegirlo; el grado, la sección y el estado se filtran en el navegador, sin volver al servidor. Los errores se
 * propagan a la pantalla.
 */
// oxlint-disable-next-line max-lines-per-function -- el setup de Pinia reúne el estado y las acciones del módulo; cada acción interna sí cumple el límite.
export const useArmadoHorarioStore = defineStore('armadoHorario', () => {
  const anios = ref<AnioEscolar[]>([]);
  const grados = ref<Grado[]>([]);
  const anioSeleccionadoId = ref<string | null>(null);
  const gradoFiltroId = ref<string | null>(null);
  const seccionFiltroNombre = ref<string | null>(null);
  const estadoFiltro = ref<FiltroEstadoHorario>('todos');
  /** Secciones ya pedidas, por año: de aquí salen el selector de sección y la lista. */
  const seccionesPorAnio = ref<Record<string, SeccionConEstadoHorario[]>>({});
  /** Cuántos años se están pidiendo sin tener nada que mostrar de ellos. */
  const cargasVisibles = ref(0);
  /** Se están pidiendo las secciones de un año que aún no estaba en memoria. */
  const cargandoSecciones = computed(() => cargasVisibles.value > 0);
  /** Se está haciendo una actualización pedida desde el botón «Actualizar». */
  const actualizando = ref(false);
  // Última carga de cada año: una respuesta que llega después de otra más reciente del mismo año se descarta.
  const versionesCarga = new Map<string, number>();
  /**
   * Los estados mostrados pueden haber cambiado: se enciende al abrir un horario, porque ahí se
   * arma, aprueba o reabre, y se apaga al volver a cargar las secciones del año.
   */
  const resultadosDesactualizados = ref(false);

  const vista = ref<VistaHorario | null>(null);
  const cargando = ref(false);
  const guardando = ref(false);

  const anioSeleccionado = computed(
    () => anios.value.find((anio) => anio.id === anioSeleccionadoId.value) ?? null,
  );

  const filas = computed(() => vista.value?.matriz?.filas ?? []);
  const franjas = computed(() => listarFranjas(filas.value));
  const esBorrador = computed(() => vista.value?.estado === 'BORRADOR');
  const esAprobado = computed(() => vista.value?.estado === 'PUBLICADO');
  const anioCerrado = computed(() => vista.value?.seccion.estadoAnio === 'CERRADO');

  /** El año por el que arranca la pantalla y al que vuelve «Limpiar filtros»: el activo, si lo hay. */
  const anioPorDefectoId = computed(
    () => anios.value.find((anio) => anio.activo === 'ACTIVO')?.id ?? null,
  );

  /** Las secciones del año y grado elegidos: alimentan el selector de sección. */
  const secciones = computed(() =>
    (seccionesPorAnio.value[anioSeleccionadoId.value ?? ''] ?? []).filter(
      ({ seccion }) => gradoFiltroId.value === null || seccion.gradoId === gradoFiltroId.value,
    ),
  );

  /** Nombres de sección que ofrece el selector: cada uno una sola vez, aunque exista en varios grados. */
  const nombresSecciones = computed(() =>
    [...new Set(secciones.value.map(({ seccion }) => seccion.nombre))].sort((a, b) =>
      a.localeCompare(b, 'es', { numeric: true }),
    ),
  );

  /** Las secciones que cumplen el año, el grado, la sección y el estado elegidos. */
  const resultados = computed(() =>
    secciones.value.filter(
      ({ seccion, estadoHorario }) =>
        (seccionFiltroNombre.value === null || seccion.nombre === seccionFiltroNombre.value) &&
        coincideConEstado(estadoHorario, estadoFiltro.value),
    ),
  );

  /** Hay algún filtro distinto del de apertura (año activo, todos los grados, secciones y estados). */
  const hayFiltros = computed(
    () =>
      gradoFiltroId.value !== null ||
      seccionFiltroNombre.value !== null ||
      estadoFiltro.value !== 'todos' ||
      anioSeleccionadoId.value !== anioPorDefectoId.value,
  );

  /** El horario admite cambios: existe, está en borrador y su año no está cerrado. */
  const editable = computed(() => esBorrador.value && !anioCerrado.value);

  /** El horario se puede aprobar: es editable y todos sus cursos cumplen sus horas. */
  const puedeAprobar = computed(() => editable.value && vista.value?.completo === true);

  /** Advertencias del servidor sobre el horario (docente no disponible, curso fuera del grado, horas cambiadas). */
  const advertencias = computed(() => vista.value?.advertencias ?? []);

  /** Aula base de la sección abierta; null si todavía no tiene. */
  const aulaBase = computed(() => vista.value?.seccion.aulaBase ?? null);

  /** El horario existe pero su sección no tiene aula base: las clases sin espacio propio no tienen aula. */
  const sinAulaBase = computed(() => vista.value !== null && aulaBase.value === null);

  /** Clases que todavía no tienen aula (impiden aprobar el horario). */
  const clasesSinAula = computed<ClaseSinAula[]>(() => listarClasesSinAula(filas.value));

  const cursosPendientes = computed(
    () => vista.value?.cursos.filter((curso) => curso.estado !== 'COMPLETO') ?? [],
  );

  function nombreCurso(componenteId: string): string {
    return vista.value?.cursos.find((c) => c.componenteId === componenteId)?.nombre ?? 'Curso';
  }

  function nombreDocente(docenteId: string | null): string {
    if (docenteId === null) {
      return 'Sin docente';
    }
    return vista.value?.docentes.find((d) => d.id === docenteId)?.nombre ?? 'Docente';
  }

  /** Pide los años (del más reciente al más antiguo) y los grados que ofrecen los selectores. */
  async function cargarCatalogos(): Promise<void> {
    const [listaAnios, listaGrados] = await Promise.all([
      estructuraEscolarService.listarAniosEscolares(),
      estructuraEscolarService.listarGradosVigentes(),
    ]);
    anios.value = [...listaAnios].sort((a, b) => b.anio - a.anio);
    grados.value = listaGrados;
  }

  /**
   * Pide las secciones de un año y las deja en memoria. Una respuesta atrasada de una carga anterior del mismo
   * año se descarta, y si falla se conserva lo que ya había. Con `silencioso` no cuenta como carga visible.
   */
  async function cargarSecciones(anioId: string, silencioso = false): Promise<void> {
    const version = (versionesCarga.get(anioId) ?? 0) + 1;
    versionesCarga.set(anioId, version);
    const visible = !silencioso && seccionesPorAnio.value[anioId] === undefined;
    if (visible) {
      cargasVisibles.value += 1;
    }
    try {
      const lista = await armadoHorariosService.listarSecciones(anioId);
      if (version === versionesCarga.get(anioId)) {
        seccionesPorAnio.value = { ...seccionesPorAnio.value, [anioId]: lista };
        resultadosDesactualizados.value = false;
      }
    } finally {
      if (visible) {
        cargasVisibles.value -= 1;
      }
    }
  }

  /** Pide las secciones del año elegido si todavía no están en memoria. */
  async function asegurarSecciones(): Promise<void> {
    const anioId = anioSeleccionadoId.value;
    if (anioId !== null && seccionesPorAnio.value[anioId] === undefined) {
      await cargarSecciones(anioId);
    }
  }

  /**
   * Carga los años, los grados y las secciones del año elegido; lo que ya está en memoria no se vuelve a pedir.
   * Deja elegido el año indicado (por ejemplo, al volver desde un horario) o, si no hay, el activo; si tampoco
   * hay año activo, el selector arranca sin elegir y no se pide ninguna sección.
   */
  async function inicializar(anioPreferidoId?: string): Promise<void> {
    if (anios.value.length === 0 || grados.value.length === 0) {
      await cargarCatalogos();
    }
    const inicial =
      anios.value.find((anio) => anio.id === anioPreferidoId) ??
      anios.value.find((anio) => anio.activo === 'ACTIVO');
    if (inicial && anioSeleccionadoId.value === null) {
      anioSeleccionadoId.value = inicial.id;
    }
    await asegurarSecciones();
  }

  /**
   * Cambia el año y deja sin efecto la sección elegida: las que se ofrecen son otras. Si ese año todavía no
   * estaba en memoria, sus secciones se piden ahora; los años ya vistos aparecen al instante.
   */
  async function seleccionarAnio(anioId: string | null): Promise<void> {
    anioSeleccionadoId.value = anioId;
    seccionFiltroNombre.value = null;
    await asegurarSecciones();
  }

  /** Cambiar el grado deja sin efecto la sección elegida: las que se ofrecen son otras. */
  function seleccionarGrado(gradoId: string | null): void {
    gradoFiltroId.value = gradoId;
    seccionFiltroNombre.value = null;
  }

  function seleccionarSeccion(nombre: string | null): void {
    seccionFiltroNombre.value = nombre;
  }

  function seleccionarEstado(estado: FiltroEstadoHorario): void {
    estadoFiltro.value = estado;
  }

  /**
   * «Actualizar»: vuelve a pedir años, grados y las secciones del año elegido; los filtros se conservan. Los demás
   * años que estaban en memoria se descartan y se piden de nuevo cuando se vuelvan a elegir. Si el año elegido ya
   * no existe (o no había) pasa al activo. Con `silencioso` (el refresco periódico) no enciende `actualizando`.
   * Si falla se conserva lo que se ve y el error se propaga.
   */
  async function actualizar({ silencioso = false }: { silencioso?: boolean } = {}): Promise<void> {
    if (!silencioso) {
      actualizando.value = true;
    }
    try {
      await cargarCatalogos();
      if (!anios.value.some((anio) => anio.id === anioSeleccionadoId.value)) {
        anioSeleccionadoId.value = anioPorDefectoId.value;
        seccionFiltroNombre.value = null;
      }
      await recargarAnioElegido();
    } finally {
      if (!silencioso) {
        actualizando.value = false;
      }
    }
  }

  /** Vuelve a pedir el año elegido y suelta los demás años de memoria, que pudieron quedar desactualizados. */
  async function recargarAnioElegido(): Promise<void> {
    const anioId = anioSeleccionadoId.value;
    if (anioId === null) {
      return;
    }
    await cargarSecciones(anioId, true);
    const elegido = seccionesPorAnio.value[anioId];
    seccionesPorAnio.value = elegido === undefined ? {} : { [anioId]: elegido };
  }

  /** «Limpiar filtros»: vuelve al año activo, a todos los grados, secciones y estados. */
  async function limpiarFiltros(): Promise<void> {
    gradoFiltroId.value = null;
    estadoFiltro.value = 'todos';
    await seleccionarAnio(anioPorDefectoId.value);
  }

  /**
   * Vuelve a pedir en segundo plano las secciones del año elegido cuando el estado de algún horario pudo cambiar (se abrió uno).
   * No hace nada si no pudo cambiar; si falla conserva lo que se ve y reintenta en la próxima visita.
   */
  async function actualizarResultados(): Promise<void> {
    if (!resultadosDesactualizados.value) {
      return;
    }
    try {
      await recargarAnioElegido();
    } catch {
      // La tabla ya muestra datos válidos; un fallo en segundo plano no debe interrumpir al usuario.
    }
  }

  /** Carga el horario de una sección; si aún no existe, `vista.existe` es false. */
  async function abrirHorario(seccionId: string): Promise<void> {
    resultadosDesactualizados.value = true;
    cargando.value = true;
    vista.value = null;
    try {
      vista.value = await armadoHorariosService.obtener(seccionId);
    } finally {
      cargando.value = false;
    }
  }

  function cerrarHorario(): void {
    vista.value = null;
  }

  function seccionAbiertaId(): string {
    if (vista.value === null) {
      throw new Error('No hay un horario abierto');
    }
    return vista.value.seccion.id;
  }

  /**
   * Ejecuta un cambio sobre el horario abierto y se queda con el horario que devuelve el servidor.
   * Si el cambio falla porque el horario ya no está como lo ve la pantalla, se vuelve a cargar
   * antes de propagar el error, para que quien edita vea lo último.
   */
  async function ejecutarCambio(operacion: (seccionId: string) => Promise<VistaHorario>) {
    const seccionId = seccionAbiertaId();
    guardando.value = true;
    try {
      vista.value = await operacion(seccionId);
    } catch (error) {
      const codigo = obtenerCodigoError(error);
      if (codigo !== null && CODIGOS_HORARIO_DESACTUALIZADO.has(codigo)) {
        await recargarSinFallar(seccionId);
      }
      throw error;
    } finally {
      guardando.value = false;
    }
  }

  async function recargarSinFallar(seccionId: string): Promise<void> {
    try {
      vista.value = await armadoHorariosService.obtener(seccionId);
    } catch {
      // Si la recarga también falla se mantiene el error original, que es el que se muestra.
    }
  }

  const crearHorario = () => ejecutarCambio((id) => armadoHorariosService.crear(id));

  const colocarClase = (dto: ColocarClaseDto) =>
    ejecutarCambio((id) => armadoHorariosService.colocarClase(id, dto));

  const liberarClase = (dia: DiaSemana, franjaIds: string[]) =>
    ejecutarCambio((id) => armadoHorariosService.liberarClase(id, { dia, franjaIds }));

  const reasignarDocente = (componenteId: string, docenteId: string) =>
    ejecutarCambio((id) => armadoHorariosService.reasignarDocente(id, componenteId, docenteId));

  const cambiarEspacioClase = (dia: DiaSemana, franjaIds: string[], espacioId: string | null) =>
    ejecutarCambio((id) =>
      armadoHorariosService.cambiarEspacioClase(id, { dia, franjaIds, espacioId }),
    );

  const aprobar = () => ejecutarCambio((id) => armadoHorariosService.aprobar(id));

  const reabrir = () => ejecutarCambio((id) => armadoHorariosService.reabrir(id));

  /** Qué docentes pueden dictar un curso en unas franjas del horario abierto. */
  function consultarDisponibilidad(consulta: ConsultaDisponibilidad): Promise<VistaDisponibilidad> {
    return armadoHorariosService.consultarDisponibilidad(seccionAbiertaId(), consulta);
  }

  /** Espacios que se pueden elegir para una clase del horario abierto, y los que no con su motivo. */
  function consultarEspacios(consulta: ConsultaEspacios): Promise<VistaEspacios> {
    return armadoHorariosService.consultarEspacios(seccionAbiertaId(), consulta);
  }

  /** Docentes a los que se puede cambiar un curso del horario abierto, con sus cruces. */
  function consultarDocentesDeCurso(componenteId: string): Promise<VistaDocentesCurso> {
    return armadoHorariosService.consultarDocentesDeCurso(seccionAbiertaId(), componenteId);
  }

  return {
    anios,
    grados,
    anioSeleccionadoId,
    anioSeleccionado,
    gradoFiltroId,
    seccionFiltroNombre,
    estadoFiltro,
    secciones,
    nombresSecciones,
    resultados,
    cargandoSecciones,
    actualizando,
    hayFiltros,
    resultadosDesactualizados,
    vista,
    cargando,
    guardando,
    filas,
    franjas,
    esBorrador,
    esAprobado,
    anioCerrado,
    editable,
    puedeAprobar,
    advertencias,
    aulaBase,
    sinAulaBase,
    clasesSinAula,
    cursosPendientes,
    nombreCurso,
    nombreDocente,
    inicializar,
    seleccionarAnio,
    seleccionarGrado,
    seleccionarSeccion,
    seleccionarEstado,
    actualizar,
    limpiarFiltros,
    actualizarResultados,
    abrirHorario,
    cerrarHorario,
    crearHorario,
    colocarClase,
    liberarClase,
    reasignarDocente,
    cambiarEspacioClase,
    aprobar,
    reabrir,
    consultarEspacios,
    consultarDisponibilidad,
    consultarDocentesDeCurso,
  };
});
