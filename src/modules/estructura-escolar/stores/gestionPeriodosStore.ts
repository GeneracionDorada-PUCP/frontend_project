import { computed, ref } from 'vue';
import { defineStore } from 'pinia';

import { estructuraEscolarService } from '../services/estructuraEscolarService';
import { periodoAcademicoService } from '@/modules/academico/services/periodoAcademicoService';
import type {
  AnioEscolar,
  EstadoPeriodoAcademico,
  PeriodoAcademico,
} from '../types/EstructuraEscolar';

export type ModoGestionPeriodos = 'simulacion' | 'api';
export type EscenarioSimulacion = 'historico' | 'flujo-2026';

const FIXTURES: AnioEscolar[] = [
  { id: 'demo-2026', anio: 2026, activo: 'ACTIVO', fechaInicio: '2026-03-02', fechaFin: '2026-12-18', numPeriodos: 'BIMESTRE' },
  { id: 'demo-2027', anio: 2027, activo: 'POR_ABRIR', fechaInicio: '2027-03-01', fechaFin: '2027-12-17', numPeriodos: 'BIMESTRE' },
];

const FIXTURE_PERIODOS_HISTORICO: Record<string, PeriodoAcademico[]> = {
  'demo-2026': [1, 2, 3, 4].map((orden) => ({
    id: `demo-2026-p${orden}`, anioEscolarId: 'demo-2026', orden,
    fechaInicio: `2026-${String(3 + (orden - 1) * 2).padStart(2, '0')}-02`,
    fechaFin: `2026-${String(4 + (orden - 1) * 2).padStart(2, '0')}-30`,
    estado: orden === 1 ? 'ABIERTO' : 'CERRADO',
    fechaCierre: orden === 1 ? null : `2026-${String(5 + (orden - 1) * 2).padStart(2, '0')}-02T00:00:00.000Z`,
  })),
  'demo-2027': [1, 2, 3, 4].map((orden) => ({
    id: `demo-2027-p${orden}`, anioEscolarId: 'demo-2027', orden,
    fechaInicio: `2027-${String(3 + (orden - 1) * 2).padStart(2, '0')}-01`,
    fechaFin: `2027-${String(4 + (orden - 1) * 2).padStart(2, '0')}-30`,
    estado: 'POR_ABRIR', fechaCierre: null,
  })),
};

const FIXTURE_PERIODOS_FLUJO_2026: Record<string, PeriodoAcademico[]> = {
  'demo-2026': [1, 2, 3, 4].map((orden) => ({
    id: `flujo-2026-p${orden}`, anioEscolarId: 'demo-2026', orden,
    fechaInicio: `2026-${String(3 + (orden - 1) * 2).padStart(2, '0')}-02`,
    fechaFin: `2026-${String(4 + (orden - 1) * 2).padStart(2, '0')}-30`,
    estado: orden === 1 ? 'ABIERTO' : 'POR_ABRIR', fechaCierre: null,
  })),
  'demo-2027': structuredClone(FIXTURE_PERIODOS_HISTORICO['demo-2027']),
};

export const useGestionPeriodosStore = defineStore('gestion-periodos', () => {
  const modo = ref<ModoGestionPeriodos>('simulacion');
  const anios = ref<AnioEscolar[]>([]);
  const periodos = ref<PeriodoAcademico[]>([]);
  const anioSeleccionadoId = ref<string | null>(null);
  const cargando = ref(false);
  const error = ref<string | null>(null);
  const exito = ref<string | null>(null);
  const guardando = ref(false);
  const escenario = ref<EscenarioSimulacion>('historico');
  const periodosSimulados = ref<PeriodoAcademico[]>([]);
  const permitirEscrituras = import.meta.env.VITE_HABILITAR_ESCRITURAS_PERIODOS === 'true';
  let consulta = 0;

  const anioSeleccionado = computed(() => anios.value.find((item) => item.id === anioSeleccionadoId.value) ?? null);
  const periodosDelAnio = computed(() => periodos.value.filter((item) => item.anioEscolarId === anioSeleccionadoId.value).sort((a, b) => a.orden - b.orden));

  async function inicializar(modoInicial: ModoGestionPeriodos, escenarioInicial: EscenarioSimulacion = 'historico'): Promise<void> {
    modo.value = modoInicial;
    escenario.value = escenarioInicial;
    cargando.value = true;
    error.value = null;
    exito.value = null;
    try {
      anios.value = modoInicial === 'simulacion' ? structuredClone(FIXTURES) : await estructuraEscolarService.listarAniosEscolares();
      if (modoInicial === 'simulacion') {
        const fixtures = escenarioInicial === 'flujo-2026' ? FIXTURE_PERIODOS_FLUJO_2026 : FIXTURE_PERIODOS_HISTORICO;
        periodosSimulados.value = structuredClone(Object.values(fixtures).flat());
      } else {
        periodosSimulados.value = [];
      }
      anios.value.sort((a, b) => b.anio - a.anio);
      await seleccionarAnio(anios.value[0]?.id ?? null);
    } catch (e) {
      error.value = e instanceof Error ? e.message : 'No fue posible consultar la información.';
    } finally {
      cargando.value = false;
    }
  }

  async function seleccionarAnio(id: string | null): Promise<void> {
    const consultaActual = ++consulta;
    anioSeleccionadoId.value = id;
    if (!id) { periodos.value = []; return; }
    const resultado = modo.value === 'simulacion'
      ? periodosSimulados.value.filter((item) => item.anioEscolarId === id)
      : await periodoAcademicoService.listar(id);
    if (consultaActual === consulta && anioSeleccionadoId.value === id) periodos.value = resultado.filter((item) => item.anioEscolarId === id);
  }

  async function reiniciarSimulacion(): Promise<void> {
    if (modo.value !== 'simulacion') return;
    const id = anioSeleccionadoId.value;
    anios.value = structuredClone(FIXTURES);
    const fixtures = escenario.value === 'flujo-2026' ? FIXTURE_PERIODOS_FLUJO_2026 : FIXTURE_PERIODOS_HISTORICO;
    periodosSimulados.value = structuredClone(Object.values(fixtures).flat());
    anioSeleccionadoId.value = id && anios.value.some((item) => item.id === id) ? id : anios.value[0]?.id ?? null;
    await seleccionarAnio(anioSeleccionadoId.value);
    error.value = null;
    exito.value = null;
  }

  function verificarEscritura(): void {
    if (modo.value !== 'api' || !permitirEscrituras) throw new Error('Las escrituras reales están deshabilitadas. Habilita VITE_HABILITAR_ESCRITURAS_PERIODOS solo en un entorno aislado autorizado.');
  }

  async function refrescarSeleccion(): Promise<void> {
    if (anioSeleccionadoId.value) await seleccionarAnio(anioSeleccionadoId.value);
  }

  async function actualizarAnio(estado: AnioEscolar['activo']): Promise<void> {
    const seleccionado = anioSeleccionado.value;
    if (!seleccionado) return;
    if (modo.value === 'simulacion') { simularAnio(estado); return; }
    verificarEscritura(); guardando.value = true; error.value = null; exito.value = null;
    try {
      const actualizado = await estructuraEscolarService.actualizarAnio(seleccionado.id, { activo: estado });
      const indice = anios.value.findIndex((item) => item.id === actualizado.id);
      if (indice >= 0) anios.value[indice] = actualizado;
      exito.value = 'Año escolar actualizado correctamente.';
    } catch (e) { throw e; } finally { guardando.value = false; }
  }

  async function actualizarPeriodo(id: string, datos: Parameters<typeof periodoAcademicoService.actualizar>[1]): Promise<void> {
    if (modo.value === 'simulacion') { if (datos.estado) simularPeriodo(id, datos.estado); return; }
    verificarEscritura(); guardando.value = true; error.value = null; exito.value = null;
    try { await periodoAcademicoService.actualizar(id, datos); await refrescarSeleccion(); exito.value = 'Periodo actualizado correctamente.'; } finally { guardando.value = false; }
  }

  async function crearPeriodo(datos: Parameters<typeof periodoAcademicoService.crear>[0]): Promise<void> {
    verificarEscritura(); guardando.value = true; error.value = null; exito.value = null;
    try { await periodoAcademicoService.crear(datos); await refrescarSeleccion(); exito.value = 'Periodo creado correctamente.'; } finally { guardando.value = false; }
  }

  function simularAnio(estado: AnioEscolar['activo']): void {
    if (modo.value !== 'simulacion' || !anioSeleccionado.value) return;
    const actual = anioSeleccionado.value.activo;
    const permitida = (actual === 'POR_ABRIR' && estado === 'ACTIVO') || (actual === 'ACTIVO' && estado === 'CERRADO');
    if (!permitida) throw new Error(`Transición de año no permitida: ${actual} → ${estado}`);
    if (estado === 'CERRADO' && periodos.value.some((item) => item.estado === 'ABIERTO')) throw new Error('No se puede cerrar el año mientras exista un período ABIERTO.');
    anioSeleccionado.value.activo = estado;
  }

  function simularPeriodo(id: string, estado: EstadoPeriodoAcademico): void {
    if (modo.value !== 'simulacion') return;
    const periodo = periodos.value.find((item) => item.id === id);
    if (!periodo) return;
    const permitida = (periodo.estado === 'POR_ABRIR' && estado === 'ABIERTO') || (periodo.estado === 'ABIERTO' && estado === 'CERRADO');
    if (!permitida) throw new Error(`Transición de período no permitida: ${periodo.estado} → ${estado}`);
    if (estado === 'ABIERTO' && anioSeleccionado.value?.activo !== 'ACTIVO') throw new Error('Solo se puede abrir un período cuando el año está ACTIVO.');
    if (estado === 'ABIERTO' && periodos.value.some((item) => item.id !== id && item.estado === 'ABIERTO')) throw new Error('Solo puede existir un período ABIERTO por año.');
    periodo.estado = estado;
    periodo.fechaCierre = estado === 'CERRADO' ? new Date().toISOString() : null;
  }

  function editarFechasSimuladas(id: string, fechaInicio: string, fechaFin: string): string | null {
    if (modo.value !== 'simulacion') return 'Las escrituras están deshabilitadas en modo API.';
    const anio = anioSeleccionado.value;
    const periodo = periodos.value.find((item) => item.id === id);
    if (!anio || !periodo || fechaInicio >= fechaFin) return 'La fecha de fin debe ser posterior a la fecha de inicio.';
    if (fechaInicio < (anio.fechaInicio ?? '') || fechaFin > (anio.fechaFin ?? '')) return 'Las fechas deben estar dentro del año escolar.';
    const seCruza = periodos.value.some((item) => item.id !== id && fechaInicio <= item.fechaFin && fechaFin >= item.fechaInicio);
    if (seCruza) return 'Las fechas se solapan con otro período registrado.';
    periodo.fechaInicio = fechaInicio; periodo.fechaFin = fechaFin; return null;
  }

  return { modo, escenario, anios, periodos, anioSeleccionadoId, anioSeleccionado, periodosDelAnio, cargando, guardando, error, exito, permitirEscrituras, inicializar, reiniciarSimulacion, seleccionarAnio, actualizarAnio, actualizarPeriodo, crearPeriodo, simularAnio, simularPeriodo, editarFechasSimuladas };
});
