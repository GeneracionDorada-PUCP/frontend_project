import { defineStore } from 'pinia';
import { computed, ref } from 'vue';

import { estructuraEscolarService } from '@/modules/estructura-escolar/services/estructuraEscolarService';
import type { AnioEscolar, Grado } from '@/modules/estructura-escolar/types/EstructuraEscolar';
import { armadoHorariosService } from '@/modules/horarios/services/armadoHorariosService';
import type {
  ColocarClaseDto,
  ConsultaDisponibilidad,
  DiaSemana,
  EstadoHorario,
  SeccionConEstadoHorario,
  VistaDisponibilidad,
  VistaDocentesCurso,
  VistaHorario,
} from '@/modules/horarios/types/Horario';
import { listarFranjas } from '@/modules/horarios/utils/grilla';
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

/** Filtros de una búsqueda de secciones; el grado, la sección y el estado son opcionales. */
interface FiltrosBusqueda {
  anioId: string;
  gradoId: string | null;
  seccionId: string | null;
  estado: FiltroEstadoHorario;
}

/**
 * Estado del armado de horarios: la búsqueda de secciones (año, grado y sección elegidos, y sus
 * horarios) y el horario que se está armando. Los errores se propagan a la pantalla.
 */
// oxlint-disable-next-line max-lines-per-function -- el setup de Pinia reúne el estado y las acciones del módulo; cada acción interna sí cumple el límite.
export const useArmadoHorarioStore = defineStore('armadoHorario', () => {
  const anios = ref<AnioEscolar[]>([]);
  const grados = ref<Grado[]>([]);
  const anioSeleccionadoId = ref<string | null>(null);
  const gradoFiltroId = ref<string | null>(null);
  const seccionFiltroId = ref<string | null>(null);
  const estadoFiltro = ref<FiltroEstadoHorario>('todos');
  /** Secciones del año y grado elegidos: alimentan el selector de sección. */
  const secciones = ref<SeccionConEstadoHorario[]>([]);
  /** Resultado de la última búsqueda: la lista se actualiza sola cada vez que cambia un filtro. */
  const resultados = ref<SeccionConEstadoHorario[]>([]);
  /** Verdadero una vez hecha la primera búsqueda; hasta entonces la pantalla no muestra resultados. */
  const buscado = ref(false);
  const buscando = ref(false);
  /** Se están pidiendo las secciones que ofrece el selector de sección. */
  const cargandoSecciones = ref(false);
  // Identifica la última consulta de secciones: una respuesta atrasada de una anterior se descarta.
  let ultimaConsultaSecciones = 0;
  /** Filtros con los que se hizo la última búsqueda, para actualizar sus resultados al volver. */
  let filtrosBuscados: FiltrosBusqueda | null = null;
  // Cuenta las búsquedas hechas: una actualización en segundo plano que termina después de una
  // búsqueda nueva ya no corresponde a lo que se ve y se descarta.
  let versionResultados = 0;
  /**
   * Los estados mostrados pueden haber cambiado: se enciende al abrir un horario, porque ahí se
   * arma, aprueba o reabre, y se apaga al buscar o al actualizar los resultados.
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

  /** El horario admite cambios: existe, está en borrador y su año no está cerrado. */
  const editable = computed(() => esBorrador.value && !anioCerrado.value);

  /** El horario se puede aprobar: es editable y todos sus cursos cumplen sus horas. */
  const puedeAprobar = computed(() => editable.value && vista.value?.completo === true);

  /** Advertencias del servidor sobre el horario (docente no disponible, curso fuera del grado, horas cambiadas). */
  const advertencias = computed(() => vista.value?.advertencias ?? []);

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

  /**
   * Carga los años y grados para los selectores; si ya están cargados no los vuelve a pedir. Elige el
   * año indicado (por ejemplo, al volver desde un horario) o, si no hay, el año activo, y lista de
   * una vez sus secciones; si tampoco hay año activo, el selector arranca sin elegir.
   */
  async function inicializar(anioPreferidoId?: string): Promise<void> {
    cargando.value = true;
    try {
      if (anios.value.length === 0 || grados.value.length === 0) {
        const [listaAnios, listaGrados] = await Promise.all([
          estructuraEscolarService.listarAniosEscolares(),
          estructuraEscolarService.listarGradosVigentes(),
        ]);
        anios.value = [...listaAnios].sort((a, b) => b.anio - a.anio);
        grados.value = listaGrados;
      }

      const inicial =
        anios.value.find((anio) => anio.id === anioPreferidoId) ??
        anios.value.find((anio) => anio.activo === 'ACTIVO');
      if (inicial && anioSeleccionadoId.value === null) {
        anioSeleccionadoId.value = inicial.id;
        await Promise.all([cargarSecciones(), buscar()]);
      }
    } finally {
      cargando.value = false;
    }
  }

  /** Pide las secciones del año y grado elegidos; sin año no hay nada que pedir. */
  async function cargarSecciones(): Promise<void> {
    const consulta = ++ultimaConsultaSecciones;
    if (anioSeleccionadoId.value === null) {
      secciones.value = [];
      cargandoSecciones.value = false;
      return;
    }

    cargandoSecciones.value = true;
    try {
      const lista = await armadoHorariosService.listarSecciones(
        anioSeleccionadoId.value,
        gradoFiltroId.value ?? undefined,
      );
      if (consulta === ultimaConsultaSecciones) {
        secciones.value = lista;
      }
    } finally {
      if (consulta === ultimaConsultaSecciones) {
        cargandoSecciones.value = false;
      }
    }
  }

  /**
   * Cambia el año o el grado, vuelve a pedir las secciones para que el selector de sección ofrezca
   * solo las que corresponden y actualiza la lista de resultados.
   */
  async function cambiarFiltro(aplicar: () => void): Promise<void> {
    cargando.value = true;
    try {
      aplicar();
      seccionFiltroId.value = null;
      await Promise.all([cargarSecciones(), buscar()]);
    } finally {
      cargando.value = false;
    }
  }

  const seleccionarAnio = (anioId: string | null) =>
    cambiarFiltro(() => {
      anioSeleccionadoId.value = anioId;
    });

  const seleccionarGrado = (gradoId: string | null) =>
    cambiarFiltro(() => {
      gradoFiltroId.value = gradoId;
    });

  async function seleccionarSeccion(seccionId: string | null): Promise<void> {
    seccionFiltroId.value = seccionId;
    await buscar();
  }

  async function seleccionarEstado(estado: FiltroEstadoHorario): Promise<void> {
    estadoFiltro.value = estado;
    await buscar();
  }

  /** Pide las secciones de unos filtros y deja las que cumplen la sección y el estado elegidos. */
  async function consultarResultados(filtros: FiltrosBusqueda): Promise<SeccionConEstadoHorario[]> {
    const lista = await armadoHorariosService.listarSecciones(
      filtros.anioId,
      filtros.gradoId ?? undefined,
    );
    return lista.filter(
      (fila) =>
        (filtros.seccionId === null || fila.seccion.id === filtros.seccionId) &&
        coincideConEstado(fila.estadoHorario, filtros.estado),
    );
  }

  /**
   * Busca las secciones con los filtros elegidos y muestra los resultados. Pide el año: sin él no se
   * puede buscar y devuelve false. Si la búsqueda falla se conservan los resultados anteriores, y una
   * respuesta que llega después de otra búsqueda más reciente se descarta.
   */
  async function buscar(): Promise<boolean> {
    if (anioSeleccionadoId.value === null) {
      return false;
    }
    const filtros: FiltrosBusqueda = {
      anioId: anioSeleccionadoId.value,
      gradoId: gradoFiltroId.value,
      seccionId: seccionFiltroId.value,
      estado: estadoFiltro.value,
    };

    const version = ++versionResultados;
    buscando.value = true;
    try {
      const lista = await consultarResultados(filtros);
      if (version === versionResultados) {
        resultados.value = lista;
        filtrosBuscados = filtros;
        buscado.value = true;
        resultadosDesactualizados.value = false;
      }
      return true;
    } finally {
      if (version === versionResultados) {
        buscando.value = false;
      }
    }
  }

  /**
   * Actualiza en segundo plano los estados de los resultados mostrados, con los filtros de la
   * última búsqueda aunque se hayan cambiado después sin buscar. No hace nada si los resultados no
   * pueden haber cambiado. No enciende `buscando`, así la tabla no se tapa con un cargador, y si
   * falla conserva lo que ya se ve y reintenta en la próxima visita.
   */
  async function actualizarResultados(): Promise<void> {
    if (filtrosBuscados === null || !resultadosDesactualizados.value) {
      return;
    }
    const version = versionResultados;
    try {
      const lista = await consultarResultados(filtrosBuscados);
      if (version === versionResultados) {
        resultados.value = lista;
        resultadosDesactualizados.value = false;
      }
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

  const aprobar = () => ejecutarCambio((id) => armadoHorariosService.aprobar(id));

  const reabrir = () => ejecutarCambio((id) => armadoHorariosService.reabrir(id));

  /** Qué docentes pueden dictar un curso en unas franjas del horario abierto. */
  function consultarDisponibilidad(consulta: ConsultaDisponibilidad): Promise<VistaDisponibilidad> {
    return armadoHorariosService.consultarDisponibilidad(seccionAbiertaId(), consulta);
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
    seccionFiltroId,
    estadoFiltro,
    secciones,
    resultados,
    buscado,
    buscando,
    resultadosDesactualizados,
    cargandoSecciones,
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
    cursosPendientes,
    nombreCurso,
    nombreDocente,
    inicializar,
    cargarSecciones,
    seleccionarAnio,
    seleccionarGrado,
    seleccionarSeccion,
    seleccionarEstado,
    buscar,
    actualizarResultados,
    abrirHorario,
    cerrarHorario,
    crearHorario,
    colocarClase,
    liberarClase,
    reasignarDocente,
    aprobar,
    reabrir,
    consultarDisponibilidad,
    consultarDocentesDeCurso,
  };
});
