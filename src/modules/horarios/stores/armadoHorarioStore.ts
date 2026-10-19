import { defineStore } from 'pinia';
import { computed, ref } from 'vue';

import { estructuraEscolarService } from '@/modules/estructura-escolar/services/estructuraEscolarService';
import type { AnioEscolar, Grado } from '@/modules/estructura-escolar/types/EstructuraEscolar';
import { armadoHorariosService } from '@/modules/horarios/services/armadoHorariosService';
import type {
  ColocarClaseDto,
  ConsultaDisponibilidad,
  DiaSemana,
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

/**
 * Elige el año que se arma por defecto: el que está por abrirse (el horario se prepara antes de
 * que empiece el año), si no el activo y, si no, el más reciente.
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
 * Estado del armado de horarios: el selector de secciones (año, grado y sus horarios) y el horario
 * que se está armando. Los errores se propagan a la pantalla.
 */
export const useArmadoHorarioStore = defineStore('armadoHorario', () => {
  const anios = ref<AnioEscolar[]>([]);
  const grados = ref<Grado[]>([]);
  const anioSeleccionadoId = ref<string | null>(null);
  const gradoFiltroId = ref<string | null>(null);
  const secciones = ref<SeccionConEstadoHorario[]>([]);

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

  /** Carga los años y grados, y deja elegido un año con las secciones que tiene. */
  async function inicializar(anioPreferidoId?: string): Promise<void> {
    cargando.value = true;
    try {
      const [listaAnios, listaGrados] = await Promise.all([
        estructuraEscolarService.listarAniosEscolares(),
        estructuraEscolarService.listarGradosVigentes(),
      ]);
      anios.value = [...listaAnios].sort((a, b) => b.anio - a.anio);
      grados.value = listaGrados;

      const preferido = anios.value.find((anio) => anio.id === anioPreferidoId);
      anioSeleccionadoId.value = (preferido ?? elegirAnioPorDefecto(anios.value))?.id ?? null;
      gradoFiltroId.value = null;

      await cargarSecciones();
    } finally {
      cargando.value = false;
    }
  }

  /** Vuelve a pedir las secciones del año y del grado elegidos. */
  async function cargarSecciones(): Promise<void> {
    if (anioSeleccionadoId.value === null) {
      secciones.value = [];
      return;
    }
    secciones.value = await armadoHorariosService.listarSecciones(
      anioSeleccionadoId.value,
      gradoFiltroId.value ?? undefined,
    );
  }

  async function seleccionarAnio(anioId: string): Promise<void> {
    cargando.value = true;
    try {
      anioSeleccionadoId.value = anioId;
      gradoFiltroId.value = null;
      await cargarSecciones();
    } finally {
      cargando.value = false;
    }
  }

  async function seleccionarGrado(gradoId: string | null): Promise<void> {
    cargando.value = true;
    try {
      gradoFiltroId.value = gradoId;
      await cargarSecciones();
    } finally {
      cargando.value = false;
    }
  }

  /** Carga el horario de una sección; si aún no existe, `vista.existe` es false. */
  async function abrirHorario(seccionId: string): Promise<void> {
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
    secciones,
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
    cursosPendientes,
    nombreCurso,
    nombreDocente,
    inicializar,
    cargarSecciones,
    seleccionarAnio,
    seleccionarGrado,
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
