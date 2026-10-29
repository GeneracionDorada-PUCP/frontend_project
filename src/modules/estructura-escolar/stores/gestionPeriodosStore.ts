import { computed, ref } from 'vue';
import { defineStore } from 'pinia';

import { estructuraEscolarService } from '../services/estructuraEscolarService';
import type {
  AnioEscolar,
  EstadoPeriodoAcademico,
  PeriodoAcademico,
} from '../types/EstructuraEscolar';

export type ModoGestionPeriodos = 'simulacion' | 'api';

const FIXTURES: AnioEscolar[] = [
  { id: 'demo-2026', anio: 2026, activo: 'ACTIVO', fechaInicio: '2026-03-02', fechaFin: '2026-12-18', numPeriodos: 'BIMESTRE' },
  { id: 'demo-2027', anio: 2027, activo: 'POR_ABRIR', fechaInicio: '2027-03-01', fechaFin: '2027-12-17', numPeriodos: 'BIMESTRE' },
];

const FIXTURE_PERIODOS: Record<string, PeriodoAcademico[]> = {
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
    estado: orden === 1 ? 'ABIERTO' : 'CERRADO', fechaCierre: orden === 1 ? null : `2027-05-01T00:00:00.000Z`,
  })),
};

export const useGestionPeriodosStore = defineStore('gestion-periodos', () => {
  const modo = ref<ModoGestionPeriodos>('simulacion');
  const anios = ref<AnioEscolar[]>([]);
  const periodos = ref<PeriodoAcademico[]>([]);
  const anioSeleccionadoId = ref<string | null>(null);
  const cargando = ref(false);
  const error = ref<string | null>(null);

  const anioSeleccionado = computed(() => anios.value.find((item) => item.id === anioSeleccionadoId.value) ?? null);
  const periodosDelAnio = computed(() => periodos.value.filter((item) => item.anioEscolarId === anioSeleccionadoId.value).sort((a, b) => a.orden - b.orden));

  async function inicializar(modoInicial: ModoGestionPeriodos): Promise<void> {
    modo.value = modoInicial;
    cargando.value = true;
    error.value = null;
    try {
      anios.value = modoInicial === 'simulacion' ? structuredClone(FIXTURES) : await estructuraEscolarService.listarAniosEscolares();
      anios.value.sort((a, b) => b.anio - a.anio);
      await seleccionarAnio(anios.value[0]?.id ?? null);
    } catch (e) {
      error.value = e instanceof Error ? e.message : 'No fue posible consultar la información.';
    } finally {
      cargando.value = false;
    }
  }

  async function seleccionarAnio(id: string | null): Promise<void> {
    anioSeleccionadoId.value = id;
    if (!id) { periodos.value = []; return; }
    periodos.value = modo.value === 'simulacion'
      ? structuredClone(FIXTURE_PERIODOS[id] ?? [])
      : await estructuraEscolarService.listarPeriodos(id);
  }

  function simularAnio(estado: AnioEscolar['activo']): void {
    if (modo.value !== 'simulacion' || !anioSeleccionado.value) return;
    anioSeleccionado.value.activo = estado;
  }

  function simularPeriodo(id: string, estado: EstadoPeriodoAcademico): void {
    if (modo.value !== 'simulacion') return;
    const periodo = periodos.value.find((item) => item.id === id);
    if (!periodo) return;
    if (estado === 'ABIERTO' && periodos.value.some((item) => item.id !== id && item.estado === 'ABIERTO')) return;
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

  return { modo, anios, periodos, anioSeleccionadoId, anioSeleccionado, periodosDelAnio, cargando, error, inicializar, seleccionarAnio, simularAnio, simularPeriodo, editarFechasSimuladas };
});
