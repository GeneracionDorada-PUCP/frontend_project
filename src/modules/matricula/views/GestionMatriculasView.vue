<script setup lang="ts">
import { computed, onMounted, ref, useId, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  ArrowRight,
  BadgeCheck,
  CheckCircle,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  CreditCard,
  Eye,
  FilePenLine,
  Loader2,
  Percent,
  Receipt,
  School,
  Search,
  UserMinus,
  UserPlus,
  Users,
} from '@lucide/vue';

import BaseAvatar from '@/shared/components/data/BaseAvatar.vue';
import BaseCardKPI from '@/shared/components/data/BaseCardKPI.vue';
import PageHeader from '@/shared/components/layout/PageHeader.vue';
import BaseBoton from '@/shared/components/forms/BaseBoton.vue';
import BasePaginacion from '@/shared/components/data/BasePaginacion.vue';
import BaseAlerta from '@/shared/components/feedback/BaseAlerta.vue';
import BaseLoader from '@/shared/components/feedback/BaseLoader.vue';
import BaseCampo from '@/shared/components/forms/BaseCampo.vue';
import BaseInput from '@/shared/components/forms/BaseInput.vue';
import BaseModal from '@/shared/components/overlays/BaseModal.vue';
import BaseModalConfirmacion from '@/shared/components/overlays/BaseModalConfirmacion.vue';
import { useErrorApi } from '@/shared/composables/useErrorApi';
import { useToast } from '@/shared/composables/useToast';
import CampoSeleccion, {
  type OpcionSeleccion,
} from '@/modules/matricula/components/CampoSeleccion.vue';
import EtiquetaEstado from '@/modules/matricula/components/EtiquetaEstado.vue';
import { matriculaService } from '@/modules/matricula/services/matriculaService';
import {
  MOTIVO_DESCUENTO_MAXIMO,
  validarMotivoDescuento,
} from '@/modules/matricula/utils/validacionesMatricula';
import { useMatriculaStore } from '@/modules/matricula/stores/matriculaStore';
import type {
  EstadoProceso,
  FilaProceso,
  ListadoProceso,
  ResumenProceso,
  SeccionVacantes,
} from '@/modules/matricula/types/Matricula';
import {
  ETIQUETA_ESTADO_PROCESO,
  ETIQUETA_RESULTADO_PROMOCION,
  ETIQUETA_TIPO_SOLICITUD,
  formatearFecha,
  formatearFechaHora,
  iniciales,
  nombreCompleto,
  tiempoRelativo,
} from '@/modules/matricula/utils/formato';

const router = useRouter();
const route = useRoute();
const store = useMatriculaStore();
const toast = useToast();
const { mensaje, tipoAlerta, manejarError, limpiarError } = useErrorApi();
const errorRetiro = useErrorApi();
const idMotivoRetiro = useId();

const MOTIVO_RETIRO_MINIMO = 5;
const MOTIVO_RETIRO_MAXIMO = 250;
const PENDIENTES_VISIBLES = 3;
const TAMANO_PAGINA = 5;

const resumen = ref<ResumenProceso | null>(null);
const pendientes = ref<FilaProceso[]>([]);
const listado = ref<ListadoProceso | null>(null);
const seccionesAnio = ref<SeccionVacantes[]>([]);
const grados = ref<OpcionSeleccion[]>([]);
const verTodosPendientes = ref(false);
const gradoPendientes = ref('');
const buscar = ref('');
const gradoListado = ref('');
const seccionListado = ref('');
const estadoListado = ref<EstadoProceso | ''>('');
const origenFiltro = ref<'TODOS' | 'CONTINUIDAD' | 'ADMISION'>('TODOS');
const pagina = ref(1);
const cargando = ref(true);
const cargandoListado = ref(false);
const procesandoAccion = ref(false);

const filaContinuidad = ref<FilaProceso | null>(null);
const mostrarConfirmarContinuidad = ref(false);
const filaRetiro = ref<FilaProceso | null>(null);
const mostrarRetiro = ref(false);
const fechaRetiro = ref('');
const motivoRetiro = ref('');
const intentoRetiro = ref(false);

// Pop-up modal central de confirmación de descuentos y órdenes de pago
const mostrarPopupExito = ref(false);
const tituloPopupExito = ref('');
const mensajePopupExito = ref('');

function abrirPopupExitoYRefrescar(titulo: string, texto: string): void {
  tituloPopupExito.value = titulo;
  mensajePopupExito.value = texto;
  mostrarPopupExito.value = true;
  setTimeout(() => {
    window.location.reload();
  }, 1600);
}

const errorFechaRetiro = computed(() =>
  intentoRetiro.value && !fechaRetiro.value ? 'Ingrese la fecha de retiro' : undefined,
);
const errorMotivoRetiro = computed(() => {
  if (!intentoRetiro.value) {
    return undefined;
  }
  const texto = motivoRetiro.value.trim();
  if (texto.length < MOTIVO_RETIRO_MINIMO) {
    return `Explique el motivo del retiro (al menos ${MOTIVO_RETIRO_MINIMO} caracteres).`;
  }
  return texto.length > MOTIVO_RETIRO_MAXIMO
    ? `El motivo no debe superar los ${MOTIVO_RETIRO_MAXIMO} caracteres.`
    : undefined;
});

const mensajeContinuidad = computed(() => {
  const fila = filaContinuidad.value;
  if (!fila) {
    return '';
  }
  const grado = fila.gradoDestino?.nombre ?? 'el grado que le corresponde';
  return (
    `Se creará la matrícula ${resumen.value?.anio ?? ''} de ${nombreCompleto(fila)} en ` +
    `${grado} con sus datos vigentes. Luego asignará la sección y el descuento para aprobarla ` +
    'y dejarlo como promovido.'
  );
});

const anioId = computed(() => store.anioSeleccionadoId ?? undefined);

const anioSeleccionadoObj = computed(
  () =>
    store.anios.find((a) => a.anioEscolarId === store.anioSeleccionadoId) ?? store.anioSeleccionado,
);

const esPorAbrir = computed(() => anioSeleccionadoObj.value?.estado === 'POR_ABRIR');
const esActivo = computed(() => anioSeleccionadoObj.value?.estado === 'ACTIVO');

const etiquetaAnio = computed(() => {
  if (esPorAbrir.value) {
    return 'AÑO POR ABRIR';
  }
  if (esActivo.value) {
    return 'AÑO EN CURSO';
  }
  return '';
});

const claseEstiloDropdownAnio = computed(() => {
  if (esPorAbrir.value) {
    return 'anio-selector--por-abrir';
  }
  return 'anio-selector--activo';
});

const kpiPendienteConfirmacion = computed(() => {
  if (resumen.value?.pendienteConfirmacionFicha !== undefined) {
    return resumen.value.pendienteConfirmacionFicha;
  }
  return resumen.value?.pendienteActualizacion ?? 0;
});

const kpiPendienteValidacionFicha = computed(() => {
  if (resumen.value?.pendienteValidacionFicha !== undefined) {
    return resumen.value.pendienteValidacionFicha;
  }
  return resumen.value?.pendienteValidacion ?? 0;
});

const kpiPendienteValidacionDescuento = computed(() => {
  if (resumen.value?.pendienteValidacionDescuento !== undefined) {
    return resumen.value.pendienteValidacionDescuento;
  }
  return 0;
});

const kpiConfirmada = computed(() => resumen.value?.matriculados ?? 0);
const kpiPendientePago = computed(() => resumen.value?.pendientePago ?? 0);

const opcionesSeccionListado = computed<OpcionSeleccion[]>(() => {
  const filtradas = gradoListado.value
    ? seccionesAnio.value.filter((s) => s.gradoId === gradoListado.value)
    : seccionesAnio.value;
  return [
    { valor: '', texto: 'Todas las secciones' },
    ...filtradas.map((s) => ({
      valor: s.id,
      texto: gradoListado.value
        ? `Sección ${s.nombre} (${s.matriculados}/${s.aforo})`
        : `${s.gradoNombre} · Secc. ${s.nombre} (${s.matriculados}/${s.aforo})`,
    })),
  ];
});

const seccionesMonitorAforo = computed<SeccionVacantes[]>(() => {
  if (seccionListado.value) {
    return seccionesAnio.value.filter((s) => s.id === seccionListado.value);
  }
  if (gradoListado.value) {
    return seccionesAnio.value.filter((s) => s.gradoId === gradoListado.value);
  }
  return [];
});

const desplegadoValidacionFicha = ref(true);
const desplegadoValidacionDescuento = ref(false);

const mostrarBandejaDescuentos = ref(false);
const busquedaDescuentos = ref('');
const gradoFiltroDescuentos = ref('');
const cargandoDescuentos = ref(false);
const procesandoDescuentos = ref(false);
const alumnosDescuentosRaw = ref<FilaProceso[]>([]);
const seleccionadosDescuentos = ref<string[]>([]);
const mostrarModalEdicionDescuento = ref(false);
const itemsEdicionDescuento = ref<
  Array<{
    matriculaId: string;
    nombre: string;
    dni: string;
    grado: string;
    porcentajeAnterior: number;
    porcentaje: number;
    motivo: string;
  }>
>([]);
const intentoGuardarDescuentos = ref(false);

/** Error del motivo de cada alumno; solo se muestra después de intentar guardar. */
function errorMotivoItem(item: { porcentaje: number; motivo: string }): string | undefined {
  return intentoGuardarDescuentos.value
    ? validarMotivoDescuento(Number(item.porcentaje) || 0, item.motivo)
    : undefined;
}
const mostrarConfirmarAprobarDescuentos = ref(false);

// --- Sección de cada estudiante: la elige el encargado antes de generar la orden de pago ---
const asignandoSeccion = ref<string | null>(null);

/** Secciones del grado del estudiante con su ocupación, para elegir el aula. */
function opcionesSeccionAlumno(alumno: FilaProceso): OpcionSeleccion[] {
  const secciones = seccionesAnio.value.filter((s) => s.gradoId === alumno.gradoDestino?.id);
  return [
    { valor: '', texto: 'Elegir sección' },
    ...secciones.map((s) => ({
      valor: s.id,
      texto: `Sección ${s.nombre} · ${s.matriculados}/${s.aforo} (${s.vacantes} libres)`,
      deshabilitada: s.vacantes === 0 && !(alumno.seccionConfirmada && s.id === alumno.seccion?.id),
    })),
  ];
}

const sinSeccionEnBandeja = computed(
  () => alumnosDescuentos.value.filter((a) => !a.seccion || !a.seccionConfirmada).length,
);

async function handleAsignarSeccion(alumno: FilaProceso, seccionId: string): Promise<void> {
  if (
    !alumno.matriculaId ||
    !seccionId ||
    (alumno.seccionConfirmada && seccionId === alumno.seccion?.id)
  ) {
    return;
  }
  asignandoSeccion.value = alumno.matriculaId;
  limpiarError();
  try {
    const { seccion } = await store.asignarSeccion(alumno.matriculaId, seccionId);
    alumno.seccion = { id: seccion.id, nombre: seccion.nombre };
    alumno.seccionConfirmada = true;
    if (anioId.value) {
      seccionesAnio.value = await store.listarSeccionesConVacantes(anioId.value);
    }
  } catch (error: unknown) {
    manejarError(error);
  } finally {
    asignandoSeccion.value = null;
  }
}

const alumnosDescuentos = computed(() => {
  const mapaEtapaListado = new Map<string, string>();
  if (listado.value?.elementos) {
    for (const fila of listado.value.elementos) {
      const etapa = fila.etapaContinuidad ?? fila.etapa_continuidad;
      if (fila.dni && etapa) {
        mapaEtapaListado.set(fila.dni, etapa);
      }
      if (fila.matriculaId && etapa) {
        mapaEtapaListado.set(fila.matriculaId, etapa);
      }
    }
  }

  return alumnosDescuentosRaw.value.filter((a) => {
    const etapaDirecta = a.etapaContinuidad ?? a.etapa_continuidad;
    if (etapaDirecta === 'PENDIENTE_VALIDACION_DESCUENTO') {
      return true;
    }
    const etapaListado =
      (a.dni && mapaEtapaListado.get(a.dni)) ||
      (a.matriculaId && mapaEtapaListado.get(a.matriculaId));
    return etapaListado === 'PENDIENTE_VALIDACION_DESCUENTO';
  });
});

watch(
  () => alumnosDescuentos.value.length,
  (conteo) => {
    desplegadoValidacionDescuento.value = conteo > 0;
  },
  { immediate: true },
);

const alumnosDescuentosFiltrados = computed(() => {
  return alumnosDescuentos.value.filter((a) => {
    const coincideTexto =
      !busquedaDescuentos.value.trim() ||
      nombreCompleto(a).toLowerCase().includes(busquedaDescuentos.value.toLowerCase()) ||
      a.dni.includes(busquedaDescuentos.value.trim());
    const coincideGrado =
      !gradoFiltroDescuentos.value || a.gradoDestino?.id === gradoFiltroDescuentos.value;
    return coincideTexto && coincideGrado;
  });
});

const todosSeleccionados = computed(
  () =>
    alumnosDescuentosFiltrados.value.length > 0 &&
    alumnosDescuentosFiltrados.value.every((a) =>
      a.matriculaId ? seleccionadosDescuentos.value.includes(a.matriculaId) : false,
    ),
);

function toggleSeleccionarTodos(): void {
  if (todosSeleccionados.value) {
    seleccionadosDescuentos.value = [];
  } else {
    seleccionadosDescuentos.value = alumnosDescuentosFiltrados.value
      .map((a) => a.matriculaId)
      .filter((id): id is string => Boolean(id));
  }
}

function toggleSeleccionAlumno(matriculaId: string | null): void {
  if (!matriculaId) {
    return;
  }
  const idx = seleccionadosDescuentos.value.indexOf(matriculaId);
  if (idx >= 0) {
    seleccionadosDescuentos.value.splice(idx, 1);
  } else {
    seleccionadosDescuentos.value.push(matriculaId);
  }
}

async function cargarAlumnosDescuentos(): Promise<void> {
  cargandoDescuentos.value = true;
  try {
    const res = await matriculaService.listarProceso({
      anioEscolarId: anioId.value,
      etapaContinuidad: 'PENDIENTE_VALIDACION_DESCUENTO',
      tamanoPagina: 100,
    });
    alumnosDescuentosRaw.value = res.elementos;
    seleccionadosDescuentos.value = [];
  } catch (error: unknown) {
    manejarError(error);
  } finally {
    cargandoDescuentos.value = false;
  }
}

function abrirModalModificarDescuentos(): void {
  const elegidos = alumnosDescuentos.value.filter(
    (a) => a.matriculaId && seleccionadosDescuentos.value.includes(a.matriculaId),
  );
  itemsEdicionDescuento.value = elegidos.map((a) => ({
    matriculaId: a.matriculaId!,
    nombre: nombreCompleto(a),
    dni: a.dni,
    grado: a.gradoDestino?.nombre ?? '—',
    porcentajeAnterior: a.porcentajeDescuento ?? 0,
    porcentaje: a.porcentajeDescuento ?? 0,
    motivo: a.motivoDescuento ?? '',
  }));
  intentoGuardarDescuentos.value = false;
  mostrarModalEdicionDescuento.value = true;
}

async function handleGuardarDescuentosMasivos(): Promise<void> {
  intentoGuardarDescuentos.value = true;
  if (itemsEdicionDescuento.value.some((i) => errorMotivoItem(i))) {
    return;
  }
  procesandoDescuentos.value = true;
  limpiarError();
  try {
    await matriculaService.actualizarDescuentosMasivos(
      itemsEdicionDescuento.value.map((i) => ({
        matricula_id: i.matriculaId,
        porcentaje_descuento: Number(i.porcentaje) || 0,
        motivoDescuento: i.motivo.trim() || undefined,
      })),
    );
    mostrarModalEdicionDescuento.value = false;
    abrirPopupExitoYRefrescar(
      'Descuentos actualizados',
      'Los porcentajes de descuento se actualizaron correctamente. Actualizando la vista...',
    );
  } catch (error: unknown) {
    procesandoDescuentos.value = false;
    manejarError(error);
  }
}

async function handleConfirmarAprobarDescuentos(): Promise<void> {
  procesandoDescuentos.value = true;
  limpiarError();
  try {
    const res = await matriculaService.aprobarDescuentos(anioId.value);
    mostrarConfirmarAprobarDescuentos.value = false;
    mostrarBandejaDescuentos.value = false;
    abrirPopupExitoYRefrescar(
      'Órdenes de pago generadas',
      `Se confirmaron los descuentos y se habilitaron las órdenes de pago para ${res.procesados ?? 'los'} estudiante(s). Actualizando la vista...`,
    );
  } catch (error: unknown) {
    procesandoDescuentos.value = false;
    manejarError(error);
  }
}

const OPCIONES_ESTADO: OpcionSeleccion[] = [
  { valor: '', texto: 'Todos los estados' },
  ...(Object.entries(ETIQUETA_ESTADO_PROCESO) as [EstadoProceso, string][])
    .filter(([valor]) => valor !== 'ANULADA')
    .map(([valor, texto]) => ({ valor, texto })),
];

const OPCIONES_ESTADO_POR_ABRIR: OpcionSeleccion[] = [
  { valor: '', texto: 'Todos los estados' },
  { valor: 'SIN_INICIAR', texto: 'Pend. confirmación ficha' },
  { valor: 'PENDIENTE_VALIDACION', texto: 'Pend. validación ficha' },
  { valor: 'PENDIENTE_PAGO', texto: 'Pendiente de pago' },
  { valor: 'MATRICULADO', texto: 'Matriculado' },
];

const opcionesEstadoListado = computed<OpcionSeleccion[]>(() =>
  esPorAbrir.value ? OPCIONES_ESTADO_POR_ABRIR : OPCIONES_ESTADO,
);

const opcionesAnio = computed<OpcionSeleccion[]>(() =>
  store.anios.map((a) => ({
    valor: a.anioEscolarId,
    texto: a.estado === 'POR_ABRIR' ? `Periodo ${a.anio} (Por abrir)` : `Periodo ${a.anio}`,
  })),
);

const pendientesVisibles = computed(() =>
  verTodosPendientes.value ? pendientes.value : pendientes.value.slice(0, PENDIENTES_VISIBLES),
);

const totalPaginas = computed(() =>
  listado.value ? Math.max(Math.ceil(listado.value.total / listado.value.tamanoPagina), 1) : 1,
);

async function cargarGrados(): Promise<void> {
  if (!anioId.value) {
    return;
  }
  const secciones = await matriculaService.listarSeccionesConVacantes(anioId.value);
  seccionesAnio.value = secciones;
  const unicos = new Map(secciones.map((s) => [s.gradoId, s.gradoNombre]));
  grados.value = [...unicos].map(([valor, texto]) => ({ valor, texto }));
}

async function cargarPendientes(): Promise<void> {
  pendientes.value = await matriculaService.listarPendientes(anioId.value, gradoPendientes.value);
  desplegadoValidacionFicha.value = pendientes.value.length > 0;
}

async function cargarListado(): Promise<void> {
  cargandoListado.value = true;
  try {
    const origenParam = origenFiltro.value === 'TODOS' ? undefined : origenFiltro.value;
    listado.value = await matriculaService.listarProceso({
      anioEscolarId: anioId.value,
      buscar: buscar.value,
      gradoId: gradoListado.value,
      seccionGradoAnioId: seccionListado.value,
      estado: estadoListado.value,
      origen: origenParam,
      pagina: pagina.value,
      tamanoPagina: TAMANO_PAGINA,
    });
  } catch (error: unknown) {
    manejarError(error);
  } finally {
    cargandoListado.value = false;
  }
}

async function cargarTodo(): Promise<void> {
  limpiarError();
  cargando.value = true;
  try {
    await store.cargarAnios();
    if (!store.anioSeleccionadoId && store.anios.length > 0) {
      const activo = store.anios.find((a) => a.estado === 'ACTIVO');
      const porAbrir = store.anios.find((a) => a.estado === 'POR_ABRIR');
      const preferido = activo ?? porAbrir ?? store.anios[0];
      if (preferido) {
        store.seleccionarAnio(preferido.anioEscolarId);
      }
    }
    resumen.value = await matriculaService.obtenerResumen(anioId.value);
    if (!store.anioSeleccionadoId) {
      store.seleccionarAnio(resumen.value.anioEscolarId);
    }
    await Promise.all([cargarGrados(), cargarPendientes(), cargarListado()]);
    if (esPorAbrir.value) {
      await cargarAlumnosDescuentos();
    }
  } catch (error: unknown) {
    manejarError(error);
  } finally {
    cargando.value = false;
  }
}

watch(
  () => store.anioSeleccionadoId,
  (nuevo, anterior) => {
    if (anterior && nuevo !== anterior) {
      estadoListado.value = '';
      seccionListado.value = '';
      pagina.value = 1;
      cargarTodo();
    }
  },
);
watch(gradoListado, () => {
  seccionListado.value = '';
});
watch(gradoPendientes, () => cargarPendientes().catch(manejarError));
watch(mostrarBandejaDescuentos, (abierta) => {
  if (abierta) {
    cargarAlumnosDescuentos();
  }
});
watch(esPorAbrir, (valor) => {
  if (valor) {
    cargarAlumnosDescuentos();
  }
});
watch([gradoListado, seccionListado, estadoListado, origenFiltro], () => {
  pagina.value = 1;
  cargarListado();
});

let temporizador: ReturnType<typeof setTimeout> | undefined;
watch(buscar, () => {
  clearTimeout(temporizador);
  temporizador = setTimeout(() => {
    pagina.value = 1;
    cargarListado();
  }, 300);
});

function irAPagina(nueva: number): void {
  if (nueva < 1 || nueva > totalPaginas.value || nueva === pagina.value) {
    return;
  }
  pagina.value = nueva;
  cargarListado();
}

function revisar(fila: FilaProceso): void {
  if (fila.matriculaId) {
    router.push({ name: 'admin-matricula-revision', params: { id: fila.matriculaId } });
  }
}

function verConstancia(fila: FilaProceso): void {
  if (fila.ordenPago?.comprobanteId) {
    router.push({ name: 'comprobante-pago', params: { id: fila.ordenPago.comprobanteId } });
  } else {
    revisar(fila);
  }
}

function puedeRetirar(fila: FilaProceso): boolean {
  return Boolean(fila.matriculaId) && ['MATRICULADO', 'PENDIENTE_PAGO'].includes(fila.estado);
}

function textoResultadoPromocion(fila: FilaProceso): string | null {
  if (fila.tipo !== 'CONTINUIDAD') {
    return null;
  }
  return fila.resultadoPromocion
    ? `Académico: ${ETIQUETA_RESULTADO_PROMOCION[fila.resultadoPromocion]}`
    : 'Académico: sin resultado registrado';
}

async function handleConfirmarContinuidad(): Promise<void> {
  const fila = filaContinuidad.value;
  if (!fila || !anioId.value) {
    return;
  }
  procesandoAccion.value = true;
  limpiarError();
  try {
    const iniciada = await matriculaService.iniciarContinuidad(fila.estudianteId, anioId.value);
    toast.exito(
      `Matrícula por continuidad iniciada en ${iniciada.gradoDestino}. ` +
        'Asigne la sección y apruebe la ficha.',
    );
    await router.push({ name: 'admin-matricula-revision', params: { id: iniciada.matriculaId } });
  } catch (error: unknown) {
    manejarError(error);
  } finally {
    procesandoAccion.value = false;
  }
}

function handleRetirar(fila: FilaProceso): void {
  filaRetiro.value = fila;
  fechaRetiro.value = new Date().toISOString().slice(0, 10);
  motivoRetiro.value = '';
  intentoRetiro.value = false;
  errorRetiro.limpiarError();
  mostrarRetiro.value = true;
}

async function handleConfirmarRetiro(): Promise<void> {
  intentoRetiro.value = true;
  const fila = filaRetiro.value;
  if (!fila?.matriculaId || errorFechaRetiro.value || errorMotivoRetiro.value) {
    return;
  }
  procesandoAccion.value = true;
  errorRetiro.limpiarError();
  try {
    const resultado = await matriculaService.registrarRetiro(fila.matriculaId, {
      fechaRetiro: fechaRetiro.value,
      motivo: motivoRetiro.value.trim(),
    });
    mostrarRetiro.value = false;
    const deuda =
      resultado.deudaPendiente > 0
        ? ` Deuda pendiente por liquidar: S/ ${resultado.deudaPendiente.toFixed(2)}.`
        : ' No tiene deuda pendiente.';
    toast.exito(
      `${nombreCompleto(fila)} quedó como retirado y se eliminó su matrícula del siguiente año.${deuda}`,
    );
    await cargarTodo();
  } catch (error: unknown) {
    errorRetiro.manejarError(error);
  } finally {
    procesandoAccion.value = false;
  }
}

function gradoYSeccion(fila: FilaProceso): string {
  const grado = fila.gradoDestino?.nombre ?? '—';
  return fila.seccion ? `${grado} · Sección ${fila.seccion.nombre}` : grado;
}

function porcentajeOcupacion(s: SeccionVacantes): number {
  if (s.aforo <= 0) {
    return 0;
  }
  return Math.min(Math.round((s.matriculados / s.aforo) * 100), 100);
}

onMounted(async () => {
  if (typeof route.query.buscar === 'string') {
    buscar.value = route.query.buscar;
  }
  if (typeof route.query.anio === 'string') {
    try {
      await store.cargarAnios();
      const destino = store.anios.find((a) => String(a.anio) === route.query.anio);
      if (destino) {
        store.seleccionarAnio(destino.anioEscolarId);
      }
    } catch (error: unknown) {
      manejarError(error);
    }
  }
  await cargarTodo();
});
</script>

<template>
  <section class="gestion">
    <PageHeader
      :titulo="`Gestión de Matrículas ${resumen?.anio ?? ''}`"
      :subtitulo="`PERIODO ORDINARIO ${resumen?.anio ?? ''} · Convocatoria regular`"
    >
      <template v-if="etiquetaAnio" #badge>
        <span
          class="gestion__etiqueta-anio"
          :class="
            esPorAbrir ? 'gestion__etiqueta-anio--por-abrir' : 'gestion__etiqueta-anio--activo'
          "
        >
          {{ etiquetaAnio }}
        </span>
      </template>
      <template #acciones>
        <div class="gestion__cabecera-derecha">
          <BaseBoton
            v-if="!esPorAbrir"
            :icono="UserPlus"
            @click="router.push({ name: 'admin-matricula-nuevo' })"
          >
            + Inscribir Estudiante
          </BaseBoton>
          <CampoSeleccion
            v-if="opcionesAnio.length > 1"
            :model-value="store.anioSeleccionadoId ?? ''"
            etiqueta="Año escolar"
            :opciones="opcionesAnio"
            :clase-select="claseEstiloDropdownAnio"
            @update:model-value="store.seleccionarAnio"
          />
          <div v-if="resumen" class="gestion__total">
            <School aria-hidden="true" />
            <span>Total de estudiantes del periodo:</span>
            <strong>{{ resumen.totalEstudiantes }}</strong>
            <span v-if="resumen.retirados > 0" class="gestion__retirados">
              · {{ resumen.retirados }} retirado{{ resumen.retirados === 1 ? '' : 's' }}
            </span>
          </div>
        </div>
      </template>
    </PageHeader>

    <BaseAlerta v-if="mensaje" :tipo="tipoAlerta">{{ mensaje }}</BaseAlerta>
    <BaseLoader v-if="cargando" texto="Cargando información..." />

    <template v-if="!cargando && resumen">
      <!-- KPIs para AÑO POR ABRIR -->
      <div v-if="esPorAbrir" class="gestion__indicadores gestion__indicadores--cinco">
        <BaseCardKPI
          etiqueta="Pend. confirmación ficha"
          :valor="kpiPendienteConfirmacion"
          :icono="ClipboardList"
          pie="Acción del apoderado · Esperando confirmación"
        />
        <BaseCardKPI
          etiqueta="Pend. validación ficha"
          :valor="kpiPendienteValidacionFicha"
          :icono="FilePenLine"
          tono-icono="error"
          pie="Acción del encargado · Fichas modificadas"
        />
        <BaseCardKPI
          etiqueta="Pend. validación descuento"
          :valor="kpiPendienteValidacionDescuento"
          :icono="Percent"
          tono-icono="advertencia"
          pie="Acción del colegio · Listos para descuento"
        />
        <BaseCardKPI
          etiqueta="Pendiente de pago"
          :valor="kpiPendientePago"
          :icono="CreditCard"
          pie="Acción del apoderado · Órdenes emitidas"
        />
        <BaseCardKPI
          etiqueta="Matriculados"
          :valor="kpiConfirmada"
          :icono="BadgeCheck"
          pie="Proceso finalizado · Constancias emitidas"
        />
      </div>

      <!-- KPIs operativos para AÑO EN CURSO (ACTIVO) -->
      <div v-else class="gestion__indicadores">
        <BaseCardKPI
          etiqueta="Pendiente validación"
          :valor="resumen.pendienteValidacion"
          :icono="FilePenLine"
          tono-icono="error"
          pie="Acción del encargado · Urgente"
        />
        <BaseCardKPI
          etiqueta="Pend. actualización datos"
          :valor="resumen.pendienteActualizacion"
          :icono="ClipboardList"
          tono-icono="advertencia"
          pie="Acción del apoderado · Esperando envío"
        />
        <BaseCardKPI
          etiqueta="Pendiente de pago"
          :valor="resumen.pendientePago"
          :icono="CreditCard"
          pie="Acción del apoderado · Pasarela de pagos"
        />
        <BaseCardKPI
          etiqueta="Matriculados"
          :valor="resumen.matriculados"
          :icono="BadgeCheck"
          pie="Proceso finalizado · Constancias emitidas"
        />
      </div>

      <!-- Fichas que esperan la validación del encargado (ACTIVO) -->
      <section v-if="!esPorAbrir" class="panel panel--urgente" aria-labelledby="titulo-pendientes">
        <header class="panel__encabezado">
          <h2 id="titulo-pendientes" class="panel__titulo panel__titulo--urgente">
            PENDIENTE DE VALIDACIÓN
          </h2>
          <span class="panel__contador panel__contador--urgente">
            {{ pendientes.length }} solicitudes requieren atención
          </span>
          <span class="panel__orden">Orden: más antiguo al más reciente</span>
          <CampoSeleccion
            v-model="gradoPendientes"
            class="panel__filtro"
            aria-label="Filtrar pendientes por grado"
            :opciones="[{ valor: '', texto: 'Todos los grados' }, ...grados]"
          />
        </header>
        <div class="tabla">
          <table>
            <thead>
              <tr>
                <th scope="col">Estudiante</th>
                <th scope="col">DNI</th>
                <th scope="col">Grado destino</th>
                <th scope="col">Fecha y hora de envío</th>
                <th scope="col" class="tabla__acciones">Acciones</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="fila in pendientesVisibles" :key="fila.estudianteId">
                <td>
                  <span class="tabla__persona">
                    <span class="tabla__avatar" aria-hidden="true">{{ iniciales(fila) }}</span>
                    {{ nombreCompleto(fila) }}
                  </span>
                </td>
                <td class="tabla__dni">{{ fila.dni }}</td>
                <td>
                  {{ fila.gradoDestino?.nombre ?? '—' }}
                  <span class="tabla__secundario">{{ ETIQUETA_TIPO_SOLICITUD[fila.tipo] }}</span>
                </td>
                <td>
                  {{ formatearFechaHora(fila.fechaEnvio) }}
                  <span class="tabla__secundario">{{ tiempoRelativo(fila.fechaEnvio) }}</span>
                </td>
                <td class="tabla__acciones">
                  <button
                    type="button"
                    class="boton-tabla boton-tabla--urgente"
                    @click="revisar(fila)"
                  >
                    Revisar ficha <ArrowRight aria-hidden="true" />
                  </button>
                </td>
              </tr>
              <tr v-if="pendientes.length === 0">
                <td colspan="5" class="tabla__vacio">No hay fichas pendientes de validación.</td>
              </tr>
            </tbody>
          </table>
        </div>
        <footer v-if="pendientes.length > PENDIENTES_VISIBLES" class="panel__pie">
          <span
            >Mostrando {{ pendientesVisibles.length }} de {{ pendientes.length }} solicitudes</span
          >
          <button
            type="button"
            class="panel__enlace"
            @click="verTodosPendientes = !verTodosPendientes"
          >
            {{ verTodosPendientes ? 'Ver menos' : `Ver todos (${pendientes.length} pendientes)` }}
            <ArrowRight aria-hidden="true" />
          </button>
        </footer>
      </section>

      <!-- Dos bloques de acción apilados para AÑO POR ABRIR -->
      <div v-else class="gestion__bloques-accion">
        <!-- Bloque 1: Pendiente de Validación (Rojo) -->
        <section class="panel panel--urgente" aria-labelledby="titulo-pendientes-pa">
          <header
            class="panel__encabezado panel__encabezado--plegable"
            @click="desplegadoValidacionFicha = !desplegadoValidacionFicha"
          >
            <button
              type="button"
              class="panel__boton-toggle"
              :aria-expanded="desplegadoValidacionFicha"
              aria-label="Alternar visibilidad de Pendiente de Validación"
            >
              <component
                :is="desplegadoValidacionFicha ? ChevronUp : ChevronDown"
                aria-hidden="true"
              />
            </button>
            <h2 id="titulo-pendientes-pa" class="panel__titulo panel__titulo--urgente">
              PENDIENTE DE VALIDACIÓN
            </h2>
            <span class="panel__contador panel__contador--urgente">
              {{ pendientes.length }} solicitudes requieren atención
            </span>
            <div class="panel__filtros-cabecera" @click.stop>
              <CampoSeleccion
                v-model="gradoPendientes"
                class="panel__filtro"
                aria-label="Filtrar pendientes por grado"
                :opciones="[{ valor: '', texto: 'Todos los grados' }, ...grados]"
              />
            </div>
          </header>
          <div v-show="desplegadoValidacionFicha" class="tabla">
            <table>
              <thead>
                <tr>
                  <th scope="col">Estudiante</th>
                  <th scope="col">DNI</th>
                  <th scope="col">Grado destino</th>
                  <th scope="col">Fecha y hora de envío</th>
                  <th scope="col" class="tabla__acciones">Acciones</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="fila in pendientesVisibles" :key="fila.estudianteId">
                  <td>
                    <span class="tabla__persona">
                      <BaseAvatar
                        :nombre="nombreCompleto(fila)"
                        :iniciales="iniciales(fila)"
                        tamano="md"
                      />
                      {{ nombreCompleto(fila) }}
                    </span>
                  </td>
                  <td class="tabla__dni">{{ fila.dni }}</td>
                  <td>
                    {{ fila.gradoDestino?.nombre ?? '—' }}
                    <span class="tabla__secundario">{{ ETIQUETA_TIPO_SOLICITUD[fila.tipo] }}</span>
                  </td>
                  <td>
                    {{ formatearFechaHora(fila.fechaEnvio) }}
                    <span class="tabla__secundario">{{ tiempoRelativo(fila.fechaEnvio) }}</span>
                  </td>
                  <td class="tabla__acciones">
                    <button
                      type="button"
                      class="boton-tabla boton-tabla--urgente"
                      @click="revisar(fila)"
                    >
                      Revisar ficha <ArrowRight aria-hidden="true" />
                    </button>
                  </td>
                </tr>
                <tr v-if="pendientes.length === 0">
                  <td colspan="5" class="tabla__vacio">No hay fichas pendientes de validación.</td>
                </tr>
              </tbody>
            </table>
          </div>
          <footer
            v-show="desplegadoValidacionFicha && pendientes.length > PENDIENTES_VISIBLES"
            class="panel__pie"
          >
            <span
              >Mostrando {{ pendientesVisibles.length }} de
              {{ pendientes.length }} solicitudes</span
            >
            <button
              type="button"
              class="panel__enlace"
              @click="verTodosPendientes = !verTodosPendientes"
            >
              {{ verTodosPendientes ? 'Ver menos' : `Ver todos (${pendientes.length})` }}
              <ArrowRight aria-hidden="true" />
            </button>
          </footer>
        </section>

        <!-- Bloque 2: Validación de Descuentos (Azul/Índigo) -->
        <section class="panel panel--descuento" aria-labelledby="titulo-descuentos-pa">
          <header
            class="panel__encabezado panel__encabezado--plegable"
            @click="desplegadoValidacionDescuento = !desplegadoValidacionDescuento"
          >
            <button
              type="button"
              class="panel__boton-toggle"
              :aria-expanded="desplegadoValidacionDescuento"
              aria-label="Alternar visibilidad de Validación de Descuentos"
            >
              <component
                :is="desplegadoValidacionDescuento ? ChevronUp : ChevronDown"
                aria-hidden="true"
              />
            </button>
            <h2 id="titulo-descuentos-pa" class="panel__titulo panel__titulo--descuento">
              VALIDACIÓN DE DESCUENTOS
            </h2>
            <span class="panel__contador panel__contador--descuento">
              {{ alumnosDescuentos.length }} estudiantes listos
            </span>
            <div class="panel__acciones-linea-descuentos" @click.stop>
              <BaseBoton
                variante="secundario"
                :deshabilitado="seleccionadosDescuentos.length === 0"
                @click="abrirModalModificarDescuentos"
              >
                Modificar descuento ({{ seleccionadosDescuentos.length }} seleccionados)
              </BaseBoton>
              <BaseBoton
                :deshabilitado="alumnosDescuentos.length === 0 || sinSeccionEnBandeja > 0"
                :title="
                  sinSeccionEnBandeja > 0
                    ? `Falta asignar la sección de ${sinSeccionEnBandeja} estudiante(s)`
                    : undefined
                "
                @click="mostrarConfirmarAprobarDescuentos = true"
              >
                Generar órdenes de pago para todos ({{ alumnosDescuentos.length }})
              </BaseBoton>
              <CampoSeleccion
                v-model="gradoFiltroDescuentos"
                class="panel__filtro"
                aria-label="Filtrar descuentos por grado"
                :opciones="[{ valor: '', texto: 'Todos los grados' }, ...grados]"
              />
            </div>
          </header>
          <template v-if="desplegadoValidacionDescuento">
            <div class="panel__buscador-descuentos">
              <label class="buscador">
                <Search aria-hidden="true" />
                <span class="visualmente-oculto">Buscar estudiante</span>
                <input
                  v-model="busquedaDescuentos"
                  type="search"
                  placeholder="Buscar por estudiante o DNI..."
                />
              </label>
            </div>
            <BaseLoader v-if="cargandoDescuentos" texto="Cargando..." />
            <div v-else class="tabla tabla--descuentos">
              <table>
                <thead>
                  <tr>
                    <th scope="col" style="width: 44px">
                      <input
                        type="checkbox"
                        :checked="todosSeleccionados"
                        aria-label="Seleccionar todos"
                        @change="toggleSeleccionarTodos"
                      />
                    </th>
                    <th scope="col">Estudiante</th>
                    <th scope="col">DNI</th>
                    <th scope="col">Grado</th>
                    <th scope="col">Sección</th>
                    <th scope="col">Descuento (%)</th>
                  </tr>
                </thead>
                <tbody>
                  <tr
                    v-for="alumno in alumnosDescuentosFiltrados"
                    :key="alumno.estudianteId"
                    :class="{
                      'fila-seleccionada':
                        alumno.matriculaId && seleccionadosDescuentos.includes(alumno.matriculaId),
                    }"
                  >
                    <td>
                      <input
                        type="checkbox"
                        :checked="
                          alumno.matriculaId
                            ? seleccionadosDescuentos.includes(alumno.matriculaId)
                            : false
                        "
                        :disabled="!alumno.matriculaId"
                        @change="toggleSeleccionAlumno(alumno.matriculaId)"
                      />
                    </td>
                    <td>
                      <span class="tabla__persona">
                        <BaseAvatar
                          :nombre="nombreCompleto(alumno)"
                          :iniciales="iniciales(alumno)"
                          tamano="md"
                        />
                        {{ nombreCompleto(alumno) }}
                      </span>
                    </td>
                    <td class="tabla__dni">{{ alumno.dni }}</td>
                    <td>{{ alumno.gradoDestino?.nombre ?? '—' }}</td>
                    <td class="tabla__seccion">
                      <CampoSeleccion
                        :model-value="alumno.seccionConfirmada ? (alumno.seccion?.id ?? '') : ''"
                        :aria-label="`Sección de ${nombreCompleto(alumno)}`"
                        :opciones="opcionesSeccionAlumno(alumno)"
                        :deshabilitado="asignandoSeccion === alumno.matriculaId"
                        :error="alumno.seccionConfirmada ? undefined : 'Elija la sección'"
                        @update:model-value="handleAsignarSeccion(alumno, $event)"
                      />
                    </td>
                    <td>
                      <strong>{{ alumno.porcentajeDescuento ?? 0 }} %</strong>
                      <span v-if="alumno.motivoDescuento" class="tabla__secundario">
                        {{ alumno.motivoDescuento }}
                      </span>
                    </td>
                  </tr>
                  <tr v-if="alumnosDescuentosFiltrados.length === 0">
                    <td colspan="6" class="tabla__vacio">
                      No hay alumnos en validación de descuento.
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </template>
        </section>
      </div>

      <!-- Listado completo del proceso -->
      <section class="panel" aria-labelledby="titulo-listado">
        <header class="panel__encabezado">
          <h2 id="titulo-listado" class="panel__titulo">LISTADO COMPLETO</h2>
          <span class="panel__contador">{{ listado?.total ?? 0 }} registros</span>
        </header>
        <div class="panel__filtros panel__filtros--cuatro">
          <label class="buscador">
            <Search aria-hidden="true" />
            <span class="visualmente-oculto">Buscar estudiante</span>
            <input v-model="buscar" type="search" placeholder="Buscar por estudiante o DNI..." />
          </label>
          <CampoSeleccion
            v-model="gradoListado"
            aria-label="Filtrar por grado"
            :opciones="[{ valor: '', texto: 'Todos los grados' }, ...grados]"
          />
          <CampoSeleccion
            v-model="seccionListado"
            aria-label="Filtrar por sección"
            :opciones="opcionesSeccionListado"
          />
          <CampoSeleccion
            v-model="estadoListado"
            aria-label="Filtrar por estado"
            :opciones="opcionesEstadoListado"
          />
        </div>

        <!-- Monitor visual de aforos y vacantes por sección -->
        <div v-if="seccionesMonitorAforo.length > 0" class="monitor-aforo" aria-live="polite">
          <div class="monitor-aforo__cabecera">
            <Users aria-hidden="true" />
            <strong>Control de aforo y vacantes libres</strong>
          </div>
          <div class="monitor-aforo__tarjetas">
            <article
              v-for="sec in seccionesMonitorAforo"
              :key="sec.id"
              class="monitor-aforo__tarjeta"
              :class="{
                'monitor-aforo__tarjeta--llena': sec.vacantes === 0,
                'monitor-aforo__tarjeta--alerta': sec.vacantes > 0 && sec.vacantes <= 3,
              }"
            >
              <div class="monitor-aforo__fila">
                <span class="monitor-aforo__nombre">
                  {{ sec.gradoNombre }} · Sección {{ sec.nombre }}
                </span>
                <span class="monitor-aforo__cifra">
                  <strong>{{ sec.matriculados }}</strong> / {{ sec.aforo }}
                  <small>({{ sec.vacantes }} libre{{ sec.vacantes === 1 ? '' : 's' }})</small>
                </span>
              </div>
              <div class="monitor-aforo__barra">
                <div
                  class="monitor-aforo__progreso"
                  :style="{ width: `${porcentajeOcupacion(sec)}%` }"
                ></div>
              </div>
            </article>
          </div>
        </div>

        <div class="tabla">
          <table>
            <thead>
              <tr>
                <th scope="col">Estudiante</th>
                <th scope="col">DNI</th>
                <th scope="col">Grado y sección</th>
                <th scope="col">Estado matrícula</th>
                <th scope="col" class="tabla__acciones">Acciones</th>
              </tr>
            </thead>
            <tbody>
              <tr v-if="cargandoListado">
                <td colspan="5" class="tabla__cargando" aria-live="polite">
                  <BaseLoader tamano="pequeno" texto="Cargando nómina…" />
                </td>
              </tr>
              <template v-else>
                <tr v-for="fila in listado?.elementos ?? []" :key="fila.estudianteId">
                  <td>
                    <span class="tabla__persona">
                      <BaseAvatar
                        :nombre="nombreCompleto(fila)"
                        :iniciales="iniciales(fila)"
                        tamano="md"
                      />
                      {{ nombreCompleto(fila) }}
                    </span>
                  </td>
                  <td class="tabla__dni">{{ fila.dni }}</td>
                  <td>
                    {{ gradoYSeccion(fila) }}
                    <span class="tabla__secundario">
                      {{
                        esPorAbrir
                          ? 'Continuidad'
                          : fila.tipo === 'CONTINUIDAD'
                            ? 'Continuidad'
                            : ETIQUETA_TIPO_SOLICITUD[fila.tipo]
                      }}
                    </span>
                    <span
                      v-if="textoResultadoPromocion(fila)"
                      class="tabla__secundario"
                      :class="{ tabla__bloqueo: fila.bloqueoAcademico }"
                      :title="fila.bloqueoAcademico ?? undefined"
                    >
                      {{ textoResultadoPromocion(fila) }}
                    </span>
                  </td>
                  <td>
                    <EtiquetaEstado
                      :estado="
                        esPorAbrir
                          ? (fila.etapaContinuidad ??
                            fila.etapa_continuidad ??
                            (fila.estado === 'MATRICULADO'
                              ? 'CONFIRMADA'
                              : fila.estado === 'SIN_INICIAR'
                                ? 'PENDIENTE_CONFIRMACION_FICHA'
                                : fila.estado))
                          : fila.estado
                      "
                    />
                    <span v-if="fila.estado === 'RETIRADO'" class="tabla__secundario">
                      {{ formatearFecha(fila.fechaRetiro) }} · {{ fila.motivoRetiro }}
                    </span>
                  </td>
                  <td class="tabla__acciones">
                    <template v-if="fila.estado === 'SIN_INICIAR'">
                      <span
                        v-if="fila.bloqueoAcademico"
                        class="tabla__secundario tabla__bloqueo"
                        :title="fila.bloqueoAcademico"
                      >
                        Bloqueado por situación académica
                      </span>
                      <span v-else class="tabla__secundario">Esperando a la familia</span>
                    </template>
                    <button
                      v-else-if="fila.estado === 'MATRICULADO' || fila.estado === 'CONFIRMADA'"
                      type="button"
                      class="boton-tabla"
                      @click="verConstancia(fila)"
                    >
                      <Receipt aria-hidden="true" /> Ver constancia
                    </button>
                    <span v-else-if="fila.estado === 'RETIRADO'" class="tabla__secundario">
                      —
                    </span>
                    <button
                      v-else-if="fila.estado === 'PENDIENTE_PAGO'"
                      type="button"
                      class="boton-tabla"
                      @click="revisar(fila)"
                    >
                      <CreditCard aria-hidden="true" /> Ver orden
                    </button>
                    <button
                      v-else-if="fila.estado === 'PENDIENTE_VALIDACION'"
                      type="button"
                      class="boton-tabla boton-tabla--urgente"
                      @click="revisar(fila)"
                    >
                      Revisar ficha <ArrowRight aria-hidden="true" />
                    </button>
                    <button v-else type="button" class="boton-tabla" @click="revisar(fila)">
                      <Eye aria-hidden="true" /> Ver ficha
                    </button>
                    <button
                      v-if="puedeRetirar(fila)"
                      type="button"
                      class="boton-tabla boton-tabla--peligro"
                      title="Registrar el retiro del estudiante del colegio"
                      @click="handleRetirar(fila)"
                    >
                      <UserMinus aria-hidden="true" /> Retirar
                    </button>
                  </td>
                </tr>
                <tr v-if="listado && listado.elementos.length === 0">
                  <td colspan="5" class="tabla__vacio">
                    No hay estudiantes que coincidan con los filtros.
                  </td>
                </tr>
              </template>
            </tbody>
          </table>
        </div>
        <footer v-if="listado" class="panel__pie-paginacion">
          <BasePaginacion
            :pagina="pagina"
            :total="listado.total"
            :tamano-pagina="listado.tamanoPagina"
            nombre="estudiantes"
            etiqueta="Paginación del listado"
            @update:pagina="irAPagina"
          />
        </footer>
      </section>
    </template>

    <BaseModalConfirmacion
      v-model="mostrarConfirmarContinuidad"
      titulo="Iniciar matrícula por continuidad"
      :mensaje="mensajeContinuidad"
      texto-confirmar="Iniciar continuidad"
      @confirmar="handleConfirmarContinuidad"
    />

    <BaseModal
      v-model="mostrarRetiro"
      titulo="Registrar retiro del estudiante"
      :persistente="procesandoAccion"
    >
      <div class="retiro">
        <p v-if="filaRetiro" class="retiro__texto">
          <strong>{{ nombreCompleto(filaRetiro) }}</strong> · {{ gradoYSeccion(filaRetiro) }}
        </p>
        <BaseAlerta tipo="info">
          El estudiante no continuará automáticamente el próximo año (se eliminará su matrícula
          pendiente del año siguiente). Las pensiones y actividades que vencen después de la fecha
          de retiro dejan de cobrarse; las anteriores quedan como deuda por liquidar.
        </BaseAlerta>
        <BaseAlerta v-if="errorRetiro.mensaje.value" :tipo="errorRetiro.tipoAlerta.value">
          {{ errorRetiro.mensaje.value }}
        </BaseAlerta>
        <BaseInput
          v-model="fechaRetiro"
          tipo="date"
          etiqueta="Fecha de retiro"
          obligatorio
          :error="errorFechaRetiro"
        />
        <BaseCampo
          :id-control="idMotivoRetiro"
          etiqueta="Motivo del retiro"
          obligatorio
          :error="errorMotivoRetiro"
          ayuda="Por ejemplo: traslado a otra institución, cambio de domicilio"
        >
          <textarea
            :id="idMotivoRetiro"
            v-model="motivoRetiro"
            rows="3"
            :maxlength="MOTIVO_RETIRO_MAXIMO"
            class="retiro__motivo"
          ></textarea>
        </BaseCampo>
        <div class="retiro__botones">
          <BaseBoton
            variante="cancelar"
            :deshabilitado="procesandoAccion"
            @click="mostrarRetiro = false"
          >
            Cancelar
          </BaseBoton>
          <BaseBoton
            variante="eliminar"
            :cargando="procesandoAccion"
            @click="handleConfirmarRetiro"
          >
            Registrar retiro
          </BaseBoton>
        </div>
      </div>
    </BaseModal>

    <!-- Modal Editar Descuentos Individualmente con comparativa Antes / Después y animación de carga -->
    <BaseModal
      v-model="mostrarModalEdicionDescuento"
      titulo="Modificar porcentaje de descuento"
      :persistente="procesandoDescuentos"
    >
      <div class="edicion-descuentos">
        <div v-if="procesandoDescuentos" class="edicion-descuentos__overlay-carga">
          <Loader2 class="edicion-descuentos__spinner" aria-hidden="true" />
          <p>Aplicando descuentos y actualizando registros...</p>
        </div>

        <p class="edicion-descuentos__intro">
          Ajuste el porcentaje de descuento sobre las pensiones (0% - 100%) para cada alumno
          seleccionado. El derecho de matrícula es igual para todos:
        </p>

        <div class="edicion-descuentos__lista">
          <div
            v-for="item in itemsEdicionDescuento"
            :key="item.matriculaId"
            class="edicion-descuentos__item"
          >
            <div class="edicion-descuentos__info">
              <strong>{{ item.nombre }}</strong>
              <span>DNI: {{ item.dni }} · Grado: {{ item.grado }}</span>
              <div class="edicion-descuentos__comparativa">
                <span class="edicion-descuentos__badge-antes">
                  Antes: <strong>{{ item.porcentajeAnterior }}%</strong>
                </span>
                <ArrowRight class="edicion-descuentos__flecha" aria-hidden="true" />
                <span
                  class="edicion-descuentos__badge-despues"
                  :class="{
                    'edicion-descuentos__badge-despues--modificado':
                      (Number(item.porcentaje) || 0) !== item.porcentajeAnterior,
                  }"
                >
                  Después: <strong>{{ Number(item.porcentaje) || 0 }}%</strong>
                </span>
              </div>
            </div>
            <div class="edicion-descuentos__campo">
              <label :for="`desc-${item.matriculaId}`" class="visualmente-oculto">
                Descuento para {{ item.nombre }}
              </label>
              <div class="edicion-descuentos__input-grupo">
                <input
                  :id="`desc-${item.matriculaId}`"
                  v-model.number="item.porcentaje"
                  type="number"
                  min="0"
                  max="100"
                  step="0.5"
                  :disabled="procesandoDescuentos"
                  class="edicion-descuentos__input"
                />
                <span class="edicion-descuentos__sufijo">%</span>
              </div>
              <BaseInput
                v-if="(Number(item.porcentaje) || 0) > 0"
                v-model="item.motivo"
                etiqueta="Motivo del descuento"
                obligatorio
                placeholder="Ej.: Hermano en el colegio"
                :maxlength="MOTIVO_DESCUENTO_MAXIMO"
                :deshabilitado="procesandoDescuentos"
                :error="errorMotivoItem(item)"
              />
            </div>
          </div>
        </div>

        <div class="edicion-descuentos__botones">
          <BaseBoton
            variante="cancelar"
            :deshabilitado="procesandoDescuentos"
            @click="mostrarModalEdicionDescuento = false"
          >
            Cancelar
          </BaseBoton>
          <BaseBoton :cargando="procesandoDescuentos" @click="handleGuardarDescuentosMasivos">
            Guardar descuentos
          </BaseBoton>
        </div>
      </div>
    </BaseModal>

    <!-- Modal Confirmación para Aprobar Descuentos y Habilitar Pagos -->
    <BaseModal
      v-model="mostrarConfirmarAprobarDescuentos"
      :titulo="procesandoDescuentos ? '' : 'Confirmar descuentos y habilitar pagos'"
      :persistente="procesandoDescuentos"
      rol="alertdialog"
    >
      <div v-if="procesandoDescuentos" class="edicion-descuentos__carga-modal">
        <BaseLoader tamano="grande" texto="Confirmando descuentos y generando órdenes de pago..." />
      </div>
      <p v-else class="modal-confirmacion-texto">
        ¿Está seguro de confirmar los descuentos de todos los alumnos en esta etapa? Cada estudiante
        quedará en la sección elegida y se generarán las órdenes de pago correspondientes. El
        descuento se aplica a las pensiones; el derecho de matrícula es igual para todos.
      </p>

      <template v-if="!procesandoDescuentos" #pie>
        <BaseBoton variante="cancelar" @click="mostrarConfirmarAprobarDescuentos = false">
          Cancelar
        </BaseBoton>
        <BaseBoton @click="handleConfirmarAprobarDescuentos">
          Sí, confirmar y habilitar pagos
        </BaseBoton>
      </template>
    </BaseModal>

    <!-- Pop-up modal centrado de éxito (descuentos / órdenes de pago) -->
    <BaseModal
      v-model="mostrarPopupExito"
      :titulo="tituloPopupExito"
      :persistente="true"
      rol="alertdialog"
    >
      <div class="popup-exito">
        <div class="popup-exito__icono">
          <CheckCircle aria-hidden="true" />
        </div>
        <p class="popup-exito__texto">{{ mensajePopupExito }}</p>
      </div>
    </BaseModal>
  </section>
</template>

<style scoped>
.gestion {
  display: flex;
  flex-direction: column;
  gap: var(--espaciado-2xl);
}

.gestion__encabezado {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espaciado-lg);
  align-items: flex-end;
  justify-content: space-between;
}

.gestion__periodo {
  font-size: var(--fuente-pequeno);
  font-weight: var(--peso-fuerte);
  color: var(--color-primario);
}

.gestion__periodo span {
  font-weight: var(--peso-normal);
  color: var(--color-texto-secundario);
}

.gestion__titulo {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espaciado-sm);
  align-items: center;
  font-size: var(--fuente-titulo-1);
  font-weight: var(--peso-fuerte);
  line-height: var(--interlineado-base);
  color: var(--color-texto);
}

.gestion__etiqueta-anio {
  display: inline-flex;
  align-items: center;
  padding: var(--espaciado-xs) var(--espaciado-sm);
  font-size: var(--fuente-pequeno);
  font-weight: var(--peso-normal);
  border-radius: var(--radio-pill);
}

.gestion__etiqueta-anio--activo {
  color: var(--color-exito);
  background-color: var(--color-exito-15);
}

.gestion__etiqueta-anio--por-abrir {
  color: var(--color-advertencia-texto);
  background-color: var(--color-advertencia-15);
}

.gestion__cabecera-derecha {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espaciado-md);
  align-items: flex-end;
}

.gestion__total {
  display: flex;
  gap: var(--espaciado-sm);
  align-items: center;
  height: var(--alto-control);
  padding: 0 var(--espaciado-lg);
  font-size: var(--fuente-secundario);
  background-color: var(--color-primario-10);
  border: 1px solid var(--color-primario-35);
  border-radius: var(--radio-sm);
}

.gestion__total svg {
  width: var(--icono-md);
  height: var(--icono-md);
  color: var(--color-primario);
}

.gestion__total strong {
  margin-left: var(--espaciado-sm);
  font-size: var(--fuente-titulo-3);
  color: var(--color-primario);
}

/* 5.3.3 Tarjetas KPI */
.gestion__indicadores {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: var(--espaciado-lg);
}

.indicador {
  --indicador-color: var(--color-primario);
  display: flex;
  flex-direction: column;
  gap: var(--espaciado-sm);
  padding: var(--espaciado-xl);
  background-color: var(--color-superficie);
  border: 1px solid var(--color-borde);
  border-bottom: 3px solid var(--indicador-color);
  border-radius: var(--radio-md);
  box-shadow: var(--sombra-sm);
}

.indicador--urgente {
  --indicador-color: var(--color-error);
}

.indicador--final {
  --indicador-color: var(--color-texto-secundario);
}

.indicador--descuento {
  --indicador-color: var(--color-info);
}

.indicador header {
  display: flex;
  gap: var(--espaciado-sm);
  align-items: flex-start;
  justify-content: space-between;
}

.indicador h2 {
  font-size: var(--fuente-secundario);
  font-weight: var(--peso-enfasis);
  color: var(--color-texto-secundario);
}

.indicador header svg {
  flex-shrink: 0;
  width: var(--icono-md);
  height: var(--icono-md);
  color: var(--indicador-color);
}

.indicador__valor {
  font-size: var(--fuente-titulo-1);
  font-weight: var(--peso-fuerte);
  color: var(--color-texto);
}

.indicador__valor span {
  font-size: var(--fuente-secundario);
  font-weight: var(--peso-normal);
  color: var(--color-texto-secundario);
}

.indicador footer {
  display: flex;
  gap: var(--espaciado-sm);
  justify-content: space-between;
  padding-top: var(--espaciado-sm);
  font-size: var(--fuente-pequeno);
  color: var(--color-texto-secundario);
  border-top: 1px solid var(--color-borde);
}

.indicador footer strong {
  font-weight: var(--peso-medio);
  color: var(--indicador-color);
}

.panel {
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background-color: var(--color-superficie);
  border: none;
  border-radius: var(--radio-md);
  box-shadow: var(--sombra-sm);
}

.panel--urgente {
  border-color: var(--color-error-35);
}

.panel__encabezado {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espaciado-md);
  align-items: center;
  padding: var(--espaciado-lg) var(--espaciado-2xl);
  border-bottom: 1px solid var(--color-borde-suave);
}

.panel__titulo {
  font-size: var(--fuente-titulo-3);
  font-weight: var(--peso-enfasis);
  color: var(--color-texto);
}

.panel__titulo--urgente {
  display: flex;
  gap: var(--espaciado-sm);
  align-items: center;
  color: var(--color-error);
}

.panel__titulo--urgente::before {
  width: var(--espaciado-sm);
  height: var(--espaciado-sm);
  content: '';
  background-color: var(--color-error);
  border-radius: var(--radio-circulo);
}

.panel__contador {
  padding: var(--espaciado-xs) var(--espaciado-sm);
  font-size: var(--fuente-pequeno);
  color: var(--color-primario);
  background-color: var(--color-primario-15);
  border-radius: var(--radio-pill);
}

.panel__contador--urgente {
  color: var(--color-error);
  background-color: var(--color-error-15);
}

.panel__orden {
  margin-left: auto;
  font-size: var(--fuente-pequeno);
  color: var(--color-texto-secundario);
}

.panel__filtro {
  min-width: 200px;
}

.panel__filtros {
  display: grid;
  grid-template-columns: minmax(220px, 2fr) minmax(160px, 1fr) minmax(160px, 1fr) auto;
  gap: var(--espaciado-md);
  align-items: center;
  padding: var(--espaciado-lg) var(--espaciado-2xl);
}

.panel__filtros--cuatro {
  grid-template-columns: minmax(220px, 2fr) minmax(160px, 1fr) minmax(170px, 1fr) minmax(
      160px,
      1fr
    );
}

.monitor-aforo {
  display: flex;
  flex-direction: column;
  gap: var(--espaciado-sm);
  padding: var(--espaciado-md) var(--espaciado-2xl);
  background-color: var(--color-fondo);
  border-top: 1px solid var(--color-borde);
  border-bottom: 1px solid var(--color-borde);
}

.monitor-aforo__cabecera {
  display: flex;
  gap: var(--espaciado-xs);
  align-items: center;
  font-size: var(--fuente-pequeno);
  color: var(--color-texto-secundario);
}

.monitor-aforo__cabecera svg {
  width: var(--icono-sm);
  height: var(--icono-sm);
  color: var(--color-primario);
}

.monitor-aforo__tarjetas {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: var(--espaciado-sm);
}

.monitor-aforo__tarjeta {
  display: flex;
  flex-direction: column;
  gap: var(--espaciado-xs);
  padding: var(--espaciado-sm) var(--espaciado-md);
  background-color: var(--color-superficie);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio-sm);
}

.monitor-aforo__tarjeta--alerta {
  background-color: var(--color-advertencia-8);
  border-color: var(--color-advertencia-35);
}

.monitor-aforo__tarjeta--llena {
  background-color: var(--color-error-8);
  border-color: var(--color-error-35);
}

.monitor-aforo__fila {
  display: flex;
  gap: var(--espaciado-sm);
  align-items: center;
  justify-content: space-between;
  font-size: var(--fuente-pequeno);
}

.monitor-aforo__nombre {
  font-weight: var(--peso-enfasis);
  color: var(--color-texto);
}

.monitor-aforo__cifra {
  color: var(--color-texto-secundario);
}

.monitor-aforo__cifra strong {
  color: var(--color-primario);
}

.monitor-aforo__tarjeta--llena .monitor-aforo__cifra strong {
  color: var(--color-error);
}

.monitor-aforo__barra {
  height: 4px;
  overflow: hidden;
  background-color: var(--color-borde);
  border-radius: var(--radio-xs);
}

.monitor-aforo__progreso {
  height: 100%;
  background-color: var(--color-primario);
  transition: width var(--transicion-foco) ease-out;
}

.monitor-aforo__tarjeta--alerta .monitor-aforo__progreso {
  background-color: var(--color-advertencia);
}

.monitor-aforo__tarjeta--llena .monitor-aforo__progreso {
  background-color: var(--color-error);
}

.buscador {
  display: flex;
  gap: var(--espaciado-sm);
  align-items: center;
  height: var(--alto-control);
  padding: 0 var(--espaciado-md);
  background-color: var(--color-fondo);
  border: 1px solid var(--color-borde-campo);
  border-radius: var(--radio-sm);
  transition:
    background-color var(--transicion-foco) ease-out,
    border-color var(--transicion-foco) ease-out,
    box-shadow var(--transicion-foco) ease-out;
}

.buscador:hover {
  border-color: var(--color-primario-35);
}

.buscador:focus-within {
  background-color: var(--color-superficie);
  border-color: var(--color-primario);
  box-shadow: var(--anillo-foco);
}

.buscador svg {
  flex-shrink: 0;
  width: var(--icono-md);
  height: var(--icono-md);
  color: var(--color-icono-utilitario);
}

.buscador input {
  flex: 1;
  min-width: 0;
  font-family: var(--fuente-base);
  font-size: var(--fuente-cuerpo);
  color: var(--color-texto);
  background: transparent;
  border: none;
  outline: none;
}

.buscador input::placeholder {
  color: var(--color-placeholder);
}

.visualmente-oculto {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
}

/* 5.1 Estándar de tabla de datos */
.tabla {
  overflow-x: auto;
  padding-bottom: var(--espaciado-xs);
}

.tabla table {
  width: 100%;
  border-collapse: collapse;
}

.tabla th {
  height: 48px;
  padding: 0 var(--espaciado-lg);
  font-size: var(--fuente-secundario);
  font-weight: var(--peso-enfasis);
  color: var(--color-texto-secundario);
  text-align: left;
  text-transform: none;
  white-space: nowrap;
  background-color: transparent;
  border-bottom: 1px solid var(--color-borde);
}

.tabla tbody tr {
  background-color: var(--color-superficie);
  transition: background-color var(--transicion-hover) ease-out;
}

.tabla tbody tr:nth-child(even) {
  background-color: var(--color-superficie);
}

.tabla tbody tr:hover {
  background-color: var(--color-primario-8);
}

.tabla td {
  height: var(--alto-fila-persona, 64px);
  padding: 0 var(--espaciado-lg);
  font-size: var(--fuente-cuerpo);
  color: var(--color-texto);
  border-bottom: 1px solid var(--color-borde-suave);
}

.tabla tbody tr:last-child td {
  border-bottom: none;
}

.tabla__persona {
  display: inline-flex;
  gap: var(--espaciado-sm);
  align-items: center;
  font-weight: var(--peso-medio);
}

.tabla__avatar {
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: var(--alto-control-sm);
  height: var(--alto-control-sm);
  font-size: var(--fuente-pequeno);
  font-weight: var(--peso-enfasis);
  color: var(--color-primario);
  background-color: var(--color-primario-10);
  border-radius: var(--radio-circulo);
}

.tabla__dni {
  font-size: var(--fuente-secundario);
  color: var(--color-texto-secundario);
}

.tabla__secundario {
  display: block;
  font-size: var(--fuente-pequeno);
  color: var(--color-texto-secundario);
}

.tabla__acciones {
  text-align: right;
  white-space: nowrap;
}

.tabla__vacio {
  padding: var(--espaciado-2xl) !important;
  font-size: var(--fuente-secundario);
  color: var(--color-texto-secundario);
  text-align: center;
}

/* 5.1.4 Enlaces de acción en tabla */
.boton-tabla {
  display: inline-flex;
  gap: var(--espaciado-xs);
  align-items: center;
  padding: 0;
  font-family: var(--fuente-base);
  font-size: var(--fuente-secundario);
  font-weight: var(--peso-normal);
  color: var(--color-primario);
  text-decoration: none;
  cursor: pointer;
  background: none;
  border: none;
  border-radius: var(--radio-xs);
}

.boton-tabla:hover {
  text-decoration: underline;
}

.boton-tabla:focus-visible {
  outline: var(--contorno-foco);
  outline-offset: 2px;
}

.boton-tabla--urgente {
  font-weight: var(--peso-enfasis);
  color: var(--color-primario);
}

.boton-tabla svg {
  width: var(--icono-sm);
  height: var(--icono-sm);
}

.boton-tabla--peligro {
  margin-left: var(--espaciado-sm);
  color: var(--color-error);
}

.tabla__bloqueo {
  color: var(--color-advertencia-texto);
}

.gestion__retirados {
  font-size: var(--fuente-pequeno);
  color: var(--color-texto-secundario);
}

.retiro {
  display: flex;
  flex-direction: column;
  gap: var(--espaciado-md);
}

.retiro__texto {
  color: var(--color-texto-secundario);
}

.retiro__motivo {
  width: 100%;
  min-height: 96px;
  padding: var(--espaciado-md);
  font-family: var(--fuente-base);
  font-size: var(--fuente-cuerpo);
  color: var(--color-texto);
  resize: vertical;
  background-color: var(--color-superficie);
  border: 1px solid var(--color-borde-campo);
  border-radius: var(--radio-sm);
}

.retiro__motivo:focus {
  outline: none;
  border-color: var(--color-primario);
  box-shadow: var(--anillo-foco);
}

.retiro__botones {
  display: flex;
  gap: var(--espaciado-sm);
  justify-content: flex-end;
}

.panel__pie {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espaciado-md);
  align-items: center;
  justify-content: space-between;
  padding: var(--espaciado-md) var(--espaciado-2xl);
  font-size: var(--fuente-pequeno);
  color: var(--color-texto-secundario);
  background-color: var(--color-fondo);
  border-top: 1px solid var(--color-borde);
}

.panel__pie-paginacion {
  padding: var(--espaciado-lg) var(--espaciado-lg);
  border-top: 1px solid var(--color-borde);
}

.panel__enlace {
  display: inline-flex;
  gap: var(--espaciado-xs);
  align-items: center;
  font-size: var(--fuente-secundario);
  font-weight: var(--peso-medio);
  color: var(--color-primario);
  cursor: pointer;
  background: none;
  border: none;
}

.panel__enlace:hover {
  text-decoration: underline;
}

.tabla--descuentos th,
.tabla--descuentos td {
  padding: 0 var(--espaciado-lg);
}

.fila-seleccionada {
  background-color: var(--color-primario-10) !important;
}

.edicion-descuentos {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: var(--espaciado-lg);
  max-height: 65vh;
}

.edicion-descuentos__overlay-carga {
  position: absolute;
  inset: 0;
  z-index: var(--capa-sticky);
  display: flex;
  flex-direction: column;
  gap: var(--espaciado-sm);
  align-items: center;
  justify-content: center;
  font-size: var(--fuente-secundario);
  font-weight: var(--peso-enfasis);
  color: var(--color-primario);
  background-color: var(--color-superficie);
  border-radius: var(--radio-sm);
}

.edicion-descuentos__spinner {
  width: var(--alto-control-sm);
  height: var(--alto-control-sm);
  animation: spin 800ms linear infinite;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

.edicion-descuentos__intro {
  font-size: var(--fuente-secundario);
  color: var(--color-texto-secundario);
}

.edicion-descuentos__lista {
  display: flex;
  flex-direction: column;
  gap: var(--espaciado-sm);
  max-height: 45vh;
  padding-right: var(--espaciado-xs);
  overflow-y: auto;
}

.edicion-descuentos__item {
  display: flex;
  gap: var(--espaciado-md);
  align-items: center;
  justify-content: space-between;
  padding: var(--espaciado-sm) var(--espaciado-md);
  background-color: var(--color-fondo);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio-sm);
}

.edicion-descuentos__info {
  display: flex;
  flex-direction: column;
  gap: var(--espaciado-xs);
}

.edicion-descuentos__info > span {
  font-size: var(--fuente-pequeno);
  color: var(--color-texto-secundario);
}

.edicion-descuentos__comparativa {
  display: inline-flex;
  gap: var(--espaciado-xs);
  align-items: center;
  margin-top: var(--espaciado-xs);
  font-size: var(--fuente-pequeno);
}

.edicion-descuentos__badge-antes {
  padding: 0 var(--espaciado-sm);
  color: var(--color-texto-secundario);
  background-color: var(--color-superficie);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio-xs);
}

.edicion-descuentos__flecha {
  width: var(--icono-sm);
  height: var(--icono-sm);
  color: var(--color-texto-secundario);
}

.edicion-descuentos__badge-despues {
  padding: 0 var(--espaciado-sm);
  color: var(--color-texto-secundario);
  background-color: var(--color-superficie);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio-xs);
}

.edicion-descuentos__badge-despues--modificado {
  color: var(--color-primario);
  background-color: var(--color-primario-10);
  border-color: var(--color-primario-35);
}

.edicion-descuentos__input-grupo {
  display: inline-flex;
  align-items: center;
  padding-right: var(--espaciado-sm);
  background-color: var(--color-superficie);
  border: 1px solid var(--color-borde-campo);
  border-radius: var(--radio-sm);
}

.edicion-descuentos__input {
  width: 72px;
  height: var(--alto-control);
  padding: 0 var(--espaciado-sm);
  font-size: var(--fuente-cuerpo);
  text-align: right;
  background: transparent;
  border: none;
  outline: none;
}

.edicion-descuentos__sufijo {
  font-weight: var(--peso-enfasis);
  color: var(--color-texto-secundario);
}

.edicion-descuentos__botones {
  display: flex;
  gap: var(--espaciado-sm);
  justify-content: flex-end;
}

.gestion__indicadores--cinco {
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
}

.gestion__bloques-accion {
  display: grid;
  grid-template-columns: 1fr;
  gap: var(--espaciado-lg);
  align-items: start;
}

.panel__encabezado--plegable {
  cursor: pointer;
  user-select: none;
}

.panel__boton-toggle {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: var(--alto-control-sm);
  height: var(--alto-control-sm);
  padding: 0;
  color: var(--color-texto-secundario);
  cursor: pointer;
  background: transparent;
  border: 1px solid var(--color-borde);
  border-radius: var(--radio-sm);
}

.panel__filtros-cabecera,
.panel__acciones-linea-descuentos {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espaciado-sm);
  align-items: center;
  margin-left: auto;
}

.indicador--neutro {
  --indicador-color: var(--color-texto-secundario);
}

.indicador--final-verde {
  --indicador-color: var(--color-exito);
}

.panel--descuento {
  border-color: var(--color-info-35);
}

.panel__titulo--descuento {
  display: flex;
  gap: var(--espaciado-sm);
  align-items: center;
  color: var(--color-info);
}

.panel__titulo--descuento::before {
  width: var(--espaciado-sm);
  height: var(--espaciado-sm);
  content: '';
  background-color: var(--color-info);
  border-radius: var(--radio-circulo);
}

.panel__contador--descuento {
  color: var(--color-info);
  background-color: var(--color-info-15);
}

.panel__buscador-descuentos {
  padding: var(--espaciado-md) var(--espaciado-2xl);
  border-bottom: 1px solid var(--color-borde);
}

.anio-selector--activo {
  color: var(--color-exito);
  background-color: var(--color-exito-8);
  border-color: var(--color-exito-35);
}

.anio-selector--por-abrir {
  color: var(--color-advertencia-texto);
  background-color: var(--color-advertencia-8);
  border-color: var(--color-advertencia-35);
}

.tabla__cargando {
  padding: var(--espaciado-2xl) !important;
  color: var(--color-texto-secundario);
  text-align: center;
}

.tabla__dots {
  display: inline-flex;
  gap: var(--espaciado-xs);
  font-size: var(--fuente-titulo-1);
  line-height: 1;
  color: var(--color-primario);
}

.tabla__dots span {
  display: inline-block;
  opacity: 0.3;
  animation: dots-bounce 1.2s infinite ease-in-out;
}

.tabla__dots span:nth-child(1) {
  animation-delay: 0s;
}
.tabla__dots span:nth-child(2) {
  animation-delay: 0.2s;
}
.tabla__dots span:nth-child(3) {
  animation-delay: 0.4s;
}
.tabla__dots span:nth-child(4) {
  animation-delay: 0.6s;
}
.tabla__dots span:nth-child(5) {
  animation-delay: 0.8s;
}

@keyframes dots-bounce {
  0%,
  80%,
  100% {
    opacity: 0.3;
    transform: translateY(0);
  }
  40% {
    opacity: 1;
    transform: translateY(-6px);
  }
}

.popup-exito {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: var(--espaciado-lg) 0;
  text-align: center;
}

.popup-exito__icono {
  display: flex;
  align-items: center;
  justify-content: center;
  width: var(--espaciado-5xl);
  height: var(--espaciado-5xl);
  margin-bottom: var(--espaciado-md);
  color: var(--color-exito);
  background-color: var(--color-exito-15);
  border-radius: var(--radio-circulo);
}

.popup-exito__icono svg {
  width: var(--icono-lg);
  height: var(--icono-lg);
}

.popup-exito__texto {
  font-size: var(--fuente-cuerpo);
  line-height: var(--interlineado-base);
  color: var(--color-texto);
}

.edicion-descuentos__carga-modal {
  padding: var(--espaciado-lg) 0;
}

.modal-confirmacion-texto {
  line-height: var(--interlineado-base);
  color: var(--color-texto-secundario);
}
</style>
