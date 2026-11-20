<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import {
  ArrowLeft,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  GraduationCap,
  Lock,
  Save,
  Search,
  Users,
  X,
} from '@lucide/vue';

import BaseAlerta from '@/shared/components/feedback/BaseAlerta.vue';
import BaseBoton from '@/shared/components/forms/BaseBoton.vue';
import BaseSelect from '@/shared/components/forms/BaseSelect.vue';
import { useConfirmar } from '@/shared/composables/useConfirmar';
import { useErrorApi } from '@/shared/composables/useErrorApi';
import {
  evaluacionTutoriaService,
  type DetalleSeccionTutoria,
  type EstudianteTutoria,
} from '../../services/evaluacionTutoriaService';

interface Props {
  seccionId: string;
  secciones?: Array<{ id: string; nombre: string; grado: string }>;
}

type FiltroEstudiantes = 'TODOS' | 'CALIFICADOS' | 'PENDIENTES';

const props = withDefaults(defineProps<Props>(), {
  secciones: () => [],
});

const emit = defineEmits<{
  volver: [];
  guardado: [];
  cambiarSeccion: [seccionId: string];
}>();

const confirmar = useConfirmar();
const { mensaje, tipoAlerta, manejarError, limpiarError } = useErrorApi();

const seccionSeleccionada = ref(props.seccionId);
const periodoSeleccionado = ref('');
const detalle = ref<DetalleSeccionTutoria | null>(null);

const busqueda = ref('');
const filtro = ref<FiltroEstudiantes>('TODOS');
const cargando = ref(false);
const guardando = ref(false);
const guardadoMensaje = ref('');

// Estado local de edición indexado por matriculaId
const conductas = ref<Record<string, string>>({});
const apreciaciones = ref<Record<string, string>>({});

// Estado inicial para detectar cambios
const inicialConductas = ref<Record<string, string>>({});
const inicialApreciaciones = ref<Record<string, string>>({});

const FILTROS: { id: FiltroEstudiantes; etiqueta: string }[] = [
  { id: 'TODOS', etiqueta: 'Todos' },
  { id: 'PENDIENTES', etiqueta: 'Faltan calificar' },
  { id: 'CALIFICADOS', etiqueta: 'Calificados' },
];

const OPCIONES_CONDUCTA = [
  { valor: '', etiqueta: '-- Sin calificar --' },
  { valor: 'AD', etiqueta: 'AD · Muy Bueno' },
  { valor: 'A', etiqueta: 'A · Bueno' },
  { valor: 'B', etiqueta: 'B · Regular' },
  { valor: 'C', etiqueta: 'C · Deficiente' },
];

const opcionesSecciones = computed(() =>
  props.secciones.map((s) => ({
    valor: s.id,
    etiqueta: `${s.grado} · ${s.nombre}`,
  })),
);

function etiquetaEstadoPeriodo(estado: string): string {
  switch (estado) {
    case 'ABIERTO':
      return 'Abierto';
    case 'POR_ABRIR':
      return 'Por abrir';
    case 'CERRADO':
      return 'Cerrado';
    default:
      return estado;
  }
}

const opcionesPeriodos = computed(() => {
  if (!detalle.value) {
    return [];
  }
  return detalle.value.periodosDisponibles.map((p) => ({
    valor: p.id,
    etiqueta: `${p.orden}° Bimestre (${etiquetaEstadoPeriodo(p.estado)})`,
  }));
});

const periodoActualObj = computed(() => {
  if (!detalle.value) {
    return null;
  }
  if (detalle.value.periodo.id === periodoSeleccionado.value) {
    return detalle.value.periodo;
  }
  return (
    detalle.value.periodosDisponibles.find((p) => p.id === periodoSeleccionado.value) ??
    detalle.value.periodo
  );
});

const puedeEditar = computed(() => Boolean(detalle.value?.puedeEditar));

function iniciales(nombre: string): string {
  const [apellidos = '', nombres = ''] = nombre.split(',');
  return `${nombres.trim().charAt(0)}${apellidos.trim().charAt(0)}`.toUpperCase();
}

function estaCalificado(matriculaId: string): boolean {
  const c = conductas.value[matriculaId]?.trim();
  const a = apreciaciones.value[matriculaId]?.trim();
  return Boolean(c || a);
}

const conteos = computed(() => {
  const lista = detalle.value?.estudiantes ?? [];
  const calificados = lista.filter((e) => estaCalificado(e.matriculaId)).length;
  return {
    total: lista.length,
    calificados,
    pendientes: lista.length - calificados,
  };
});

function totalFiltro(tipo: FiltroEstudiantes): number {
  if (tipo === 'CALIFICADOS') {
    return conteos.value.calificados;
  }
  if (tipo === 'PENDIENTES') {
    return conteos.value.pendientes;
  }
  return conteos.value.total;
}

const estudiantesFiltrados = computed(() => {
  const lista = detalle.value?.estudiantes ?? [];
  const termino = busqueda.value.trim().toLowerCase();

  return lista.filter((est) => {
    const coincideBusqueda =
      !termino ||
      `${est.nombre} ${est.codigo} ${est.dni ?? ''}`.toLowerCase().includes(termino);
    if (!coincideBusqueda) {
      return false;
    }

    const calificado = estaCalificado(est.matriculaId);
    if (filtro.value === 'CALIFICADOS') {
      return calificado;
    }
    if (filtro.value === 'PENDIENTES') {
      return !calificado;
    }
    return true;
  });
});

const hayCambios = computed(() => {
  const lista = detalle.value?.estudiantes ?? [];
  return lista.some((est) => {
    const cActual = conductas.value[est.matriculaId] ?? '';
    const cIni = inicialConductas.value[est.matriculaId] ?? '';
    const aActual = apreciaciones.value[est.matriculaId] ?? '';
    const aIni = inicialApreciaciones.value[est.matriculaId] ?? '';
    return cActual !== cIni || aActual !== aIni;
  });
});

async function cargarDatos(seccionId: string, periodoId?: string): Promise<void> {
  if (!seccionId) {
    return;
  }
  limpiarError();
  guardadoMensaje.value = '';
  cargando.value = true;
  try {
    const data = await evaluacionTutoriaService.consultar(seccionId, periodoId);
    detalle.value = data;
    periodoSeleccionado.value = data.periodo.id;

    // Inicializar mapas
    const cMap: Record<string, string> = {};
    const aMap: Record<string, string> = {};
    for (const est of data.estudiantes) {
      cMap[est.matriculaId] = est.conducta ?? '';
      aMap[est.matriculaId] = est.apreciacion ?? '';
    }
    conductas.value = { ...cMap };
    apreciaciones.value = { ...aMap };
    inicialConductas.value = { ...cMap };
    inicialApreciaciones.value = { ...aMap };
  } catch (error) {
    manejarError(error);
  } finally {
    cargando.value = false;
  }
}

async function handleCambiarPeriodo(nuevoPeriodoId: string | number | null): Promise<void> {
  if (typeof nuevoPeriodoId !== 'string' || nuevoPeriodoId === periodoSeleccionado.value) {
    return;
  }
  if (hayCambios.value) {
    const continua = await confirmar({
      titulo: 'Cambios sin guardar',
      mensaje: 'Tienes modificaciones en este periodo. Si cambias de periodo se descartarán.',
      textoConfirmar: 'Descartar y cambiar',
      textoCancelar: 'Seguir editando',
    });
    if (!continua) {
      return;
    }
  }
  await cargarDatos(seccionSeleccionada.value, nuevoPeriodoId);
}

async function handleCambiarSeccion(nuevaSeccionId: string | number | null): Promise<void> {
  if (typeof nuevaSeccionId !== 'string' || nuevaSeccionId === seccionSeleccionada.value) {
    return;
  }
  if (hayCambios.value) {
    const continua = await confirmar({
      titulo: 'Cambios sin guardar',
      mensaje: 'Tienes modificaciones sin guardar en esta sección. ¿Deseas descartarlas?',
      textoConfirmar: 'Descartar y cambiar',
      textoCancelar: 'Seguir editando',
    });
    if (!continua) {
      return;
    }
  }
  seccionSeleccionada.value = nuevaSeccionId;
  emit('cambiarSeccion', nuevaSeccionId);
  await cargarDatos(nuevaSeccionId);
}

async function handleGuardar(): Promise<void> {
  if (!puedeEditar.value || guardando.value || !hayCambios.value || !detalle.value) {
    return;
  }
  limpiarError();
  guardadoMensaje.value = '';
  guardando.value = true;
  try {
    const lista = detalle.value.estudiantes;
    const items = lista.map((est) => ({
      matriculaId: est.matriculaId,
      conducta: conductas.value[est.matriculaId]?.trim() || null,
      apreciacion: apreciaciones.value[est.matriculaId]?.trim() || null,
    }));

    const res = await evaluacionTutoriaService.guardar(
      seccionSeleccionada.value,
      periodoSeleccionado.value,
      items,
    );

    // Actualizar estados iniciales para reflejar que ya está guardado
    inicialConductas.value = { ...conductas.value };
    inicialApreciaciones.value = { ...apreciaciones.value };
    guardadoMensaje.value = res.mensaje;
    emit('guardado');
  } catch (error) {
    manejarError(error);
  } finally {
    guardando.value = false;
  }
}

async function handleVolver(): Promise<void> {
  if (hayCambios.value) {
    const continua = await confirmar({
      titulo: 'Cambios sin guardar',
      mensaje: 'Tienes modificaciones sin guardar. ¿Seguro que deseas salir?',
      textoConfirmar: 'Salir sin guardar',
      textoCancelar: 'Continuar editando',
    });
    if (!continua) {
      return;
    }
  }
  emit('volver');
}

onMounted(() => {
  void cargarDatos(seccionSeleccionada.value);
});

watch(
  () => props.seccionId,
  (nueva) => {
    if (nueva && nueva !== seccionSeleccionada.value) {
      seccionSeleccionada.value = nueva;
      void cargarDatos(nueva);
    }
  },
);
</script>

<template>
  <div class="registro">
    <button type="button" class="registro__volver" @click="handleVolver">
      <ArrowLeft :size="16" aria-hidden="true" />
      Volver a la nómina de libretas
    </button>

    <BaseAlerta v-if="mensaje" :tipo="tipoAlerta">{{ mensaje }}</BaseAlerta>

    <div v-if="guardadoMensaje" class="registro__confirmacion" role="status">
      <Check :size="18" aria-hidden="true" />
      {{ guardadoMensaje }}
    </div>

    <!-- Panel Superior: Selector de Sección, Bimestre y Resumen de Avance -->
    <section v-if="detalle" class="selector academico-panel">
      <div class="selector__header">
        <!-- Bloque 1: Sección asignada -->
        <div class="selector__col selector__col--seccion">
          <BaseSelect
            v-if="secciones.length > 1"
            :model-value="seccionSeleccionada"
            etiqueta="Sección asignada"
            :opciones="opcionesSecciones"
            @update:model-value="handleCambiarSeccion"
          />
          <div v-else class="seccion-badge">
            <div class="seccion-badge__icono" aria-hidden="true">
              <GraduationCap :size="22" />
            </div>
            <div class="seccion-badge__info">
              <span class="seccion-badge__label">Sección a cargo</span>
              <span class="seccion-badge__valor">{{ detalle.seccion.grado }} · {{ detalle.seccion.nombre }}</span>
            </div>
          </div>
        </div>

        <!-- Bloque 2: Selector de Periodo -->
        <div class="selector__col selector__col--periodo">
          <BaseSelect
            :model-value="periodoSeleccionado"
            etiqueta="Periodo / Bimestre"
            :opciones="opcionesPeriodos"
            @update:model-value="handleCambiarPeriodo"
          />
        </div>

        <!-- Bloque 3: Resumen de Avance / Conteo -->
        <div class="selector__col selector__col--resumen">
          <span class="resumen-chips__label">Avance de registro</span>
          <div class="resumen-chips">
            <div class="chip chip--calificados" title="Estudiantes con conducta o apreciación registrada">
              <span class="chip__dot chip__dot--verde" aria-hidden="true" />
              <span class="chip__texto"><strong>{{ conteos.calificados }}</strong> calificados</span>
            </div>
            <div class="chip chip--pendientes" title="Estudiantes pendientes de calificar">
              <span class="chip__dot chip__dot--amarillo" aria-hidden="true" />
              <span class="chip__texto"><strong>{{ conteos.pendientes }}</strong> pendientes</span>
            </div>
          </div>
        </div>
      </div>

      <!-- Banner Informativo de Estado de Periodo Expandido -->
      <div
        v-if="!puedeEditar && periodoActualObj?.estado === 'POR_ABRIR'"
        class="registro__banner registro__banner--por-abrir"
        role="alert"
      >
        <div class="registro__banner-icono">
          <Calendar :size="20" aria-hidden="true" />
        </div>
        <div class="registro__banner-contenido">
          <strong class="registro__banner-titulo">Periodo no habilitado (Por abrir)</strong>
          <p class="registro__banner-descripcion">
            Este bimestre aún no ha iniciado o no ha sido habilitado por la dirección. Las calificaciones de
            comportamiento y apreciaciones podrán ingresarse una vez se realice la apertura de este periodo.
          </p>
        </div>
      </div>

      <div
        v-else-if="!puedeEditar"
        class="registro__banner registro__banner--cerrado"
        role="alert"
      >
        <div class="registro__banner-icono">
          <Lock :size="20" aria-hidden="true" />
        </div>
        <div class="registro__banner-contenido">
          <strong class="registro__banner-titulo">Periodo cerrado para edición</strong>
          <p class="registro__banner-descripcion">
            Este periodo académico se encuentra finalizado y cerrado oficialmente. Las calificaciones de
            comportamiento y apreciaciones del tutor están en modo de solo lectura y se reflejan directamente
            en la libreta oficial.
          </p>
        </div>
      </div>

      <div
        v-else
        class="registro__banner registro__banner--abierto"
        role="status"
      >
        <div class="registro__banner-icono">
          <CheckCircle2 :size="20" aria-hidden="true" />
        </div>
        <div class="registro__banner-contenido">
          <strong class="registro__banner-titulo">Periodo activo para registro y edición</strong>
          <p class="registro__banner-descripcion">
            Puedes registrar y modificar la calificación de comportamiento (AD, A, B, C) y la apreciación
            descriptiva del tutor para cada estudiante. Recuerda pulsar "Guardar cambios" antes de cambiar de periodo.
          </p>
        </div>
      </div>
    </section>

    <!-- Planilla de Estudiantes -->
    <section v-if="detalle" class="listado academico-panel">
      <header class="listado__cabecera">
        <div class="listado__cabecera-titulos">
          <h3>Conducta y Apreciaciones de la Sección</h3>
          <p>
            Registra el nivel de comportamiento (CNEB: AD, A, B, C) y la apreciación descriptiva del tutor.
            Los valores guardados se reflejarán directamente en la libreta oficial.
          </p>
        </div>

        <BaseBoton
          v-if="puedeEditar"
          :icono="Save"
          :cargando="guardando"
          :deshabilitado="!hayCambios || guardando || cargando"
          @click="handleGuardar"
        >
          Guardar cambios
        </BaseBoton>
      </header>

      <!-- Barra de Herramientas: Filtros Segmentados + Buscador Independiente -->
      <div class="listado__herramientas">
        <div class="listado__pestanas" role="tablist" aria-label="Filtrar estudiantes">
          <button
            v-for="opcion in FILTROS"
            :key="opcion.id"
            type="button"
            role="tab"
            :aria-selected="filtro === opcion.id"
            :class="['pestana', { 'pestana--activa': filtro === opcion.id }]"
            @click="filtro = opcion.id"
          >
            <span class="pestana__texto">{{ opcion.etiqueta }}</span>
            <span class="pestana__contador">{{ totalFiltro(opcion.id) }}</span>
          </button>
        </div>

        <div class="listado__buscador-wrapper">
          <label class="buscador-campo">
            <Search :size="16" class="buscador-campo__icono" aria-hidden="true" />
            <input
              v-model="busqueda"
              type="search"
              aria-label="Buscar estudiante"
              placeholder="Buscar por nombre, código o DNI…"
            />
            <button
              v-if="busqueda"
              type="button"
              class="buscador-campo__limpiar"
              title="Limpiar búsqueda"
              aria-label="Limpiar búsqueda"
              @click="busqueda = ''"
            >
              <X :size="14" aria-hidden="true" />
            </button>
          </label>
        </div>
      </div>

      <div v-if="cargando" class="listado__vacio" role="status">Cargando nómina…</div>
      <div v-else-if="!estudiantesFiltrados.length" class="listado__vacio">
        {{
          detalle.estudiantes.length
            ? 'Ningún estudiante coincide con el filtro o búsqueda.'
            : 'No hay estudiantes matriculados en esta sección.'
        }}
      </div>
      <div v-else class="listado__tabla">
        <table>
          <thead>
            <tr>
              <th class="col-num">N°</th>
              <th>Estudiante</th>
              <th class="col-conducta">Comportamiento (CNEB)</th>
              <th class="col-apreciacion">Apreciación del Tutor</th>
              <th class="col-estado">Estado</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="(estudiante, idx) in estudiantesFiltrados"
              :key="estudiante.matriculaId"
              :class="{
                'fila--modificada':
                  conductas[estudiante.matriculaId] !== (inicialConductas[estudiante.matriculaId] ?? '') ||
                  apreciaciones[estudiante.matriculaId] !== (inicialApreciaciones[estudiante.matriculaId] ?? ''),
              }"
            >
              <td class="col-num">{{ idx + 1 }}</td>
              <td>
                <div class="estudiante-info">
                  <span class="estudiante-avatar" aria-hidden="true">
                    {{ iniciales(estudiante.nombre) }}
                  </span>
                  <div>
                    <strong>{{ estudiante.nombre }}</strong>
                    <small>Cód: {{ estudiante.codigo }}<span v-if="estudiante.dni"> · DNI: {{ estudiante.dni }}</span></small>
                  </div>
                </div>
              </td>
              <td class="col-conducta">
                <select
                  v-model="conductas[estudiante.matriculaId]"
                  class="selector-conducta"
                  :disabled="!puedeEditar || guardando"
                  :aria-label="`Comportamiento de ${estudiante.nombre}`"
                >
                  <option
                    v-for="op in OPCIONES_CONDUCTA"
                    :key="op.valor"
                    :value="op.valor"
                  >
                    {{ op.etiqueta }}
                  </option>
                </select>
              </td>
              <td class="col-apreciacion">
                <textarea
                  v-model="apreciaciones[estudiante.matriculaId]"
                  class="campo-apreciacion"
                  rows="2"
                  :disabled="!puedeEditar || guardando"
                  :placeholder="
                    puedeEditar
                      ? 'Escribe la apreciación descriptiva bimestral…'
                      : 'Sin apreciación registrada'
                  "
                  :aria-label="`Apreciación para ${estudiante.nombre}`"
                />
              </td>
              <td class="col-estado">
                <span
                  :class="[
                    'badge-estado',
                    estaCalificado(estudiante.matriculaId)
                      ? 'badge-estado--calificado'
                      : 'badge-estado--pendiente',
                  ]"
                >
                  {{ estaCalificado(estudiante.matriculaId) ? 'Calificado' : 'Pendiente' }}
                </span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <footer class="listado__pie">
        <span>Los campos vacíos conservarán su estado pendiente en la libreta.</span>
        <BaseBoton
          v-if="puedeEditar"
          :icono="Save"
          :cargando="guardando"
          :deshabilitado="!hayCambios || guardando || cargando"
          @click="handleGuardar"
        >
          Guardar cambios
        </BaseBoton>
      </footer>
    </section>
  </div>
</template>

<style scoped>
.registro {
  display: grid;
  gap: var(--espacio-lg);
  min-width: 0;
}

.registro__volver {
  display: inline-flex;
  gap: var(--espacio-xs);
  align-items: center;
  justify-self: start;
  padding: 0;
  border: 0;
  background: none;
  color: var(--color-primario);
  font-weight: 500;
  cursor: pointer;
}

.registro__confirmacion {
  display: flex;
  gap: var(--espacio-sm);
  align-items: center;
  padding: var(--espacio-sm) var(--espacio-md);
  border-radius: var(--radio);
  background: #f0fdf4;
  color: var(--color-exito-texto);
}

/* Panel Selector */
.selector {
  display: grid;
  gap: var(--espacio-md);
  padding: var(--espacio-xl);
}

.selector__header {
  display: grid;
  grid-template-columns: minmax(220px, 1.2fr) minmax(220px, 1fr) minmax(240px, 1fr);
  gap: var(--espacio-lg);
  align-items: end;
}

@media (max-width: 900px) {
  .selector__header {
    grid-template-columns: 1fr;
    gap: var(--espacio-md);
  }
}

.selector__col {
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
}

.seccion-badge {
  display: flex;
  align-items: center;
  gap: var(--espacio-md);
  padding: 10px 14px;
  background: #f8fafc;
  border: 1px solid var(--color-borde);
  border-radius: var(--radio);
  height: 64px;
  box-sizing: border-box;
}

.seccion-badge__icono {
  display: grid;
  place-items: center;
  width: 40px;
  height: 40px;
  border-radius: var(--radio);
  background: #eff6ff;
  color: var(--color-primario);
  flex-shrink: 0;
}

.seccion-badge__info {
  display: flex;
  flex-direction: column;
  justify-content: center;
  min-width: 0;
}

.seccion-badge__label {
  font-size: 11px;
  color: var(--color-texto-secundario);
  text-transform: uppercase;
  font-weight: 600;
  letter-spacing: 0.04em;
}

.seccion-badge__valor {
  font-size: 15px;
  font-weight: 700;
  color: var(--color-texto);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.selector__col--resumen {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.resumen-chips__label {
  font-size: var(--texto-pequeno);
  color: var(--color-texto-secundario);
  font-weight: 500;
}

.resumen-chips {
  display: flex;
  gap: 8px;
  align-items: center;
  height: 42px;
}

.chip {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  border-radius: var(--radio);
  font-size: var(--texto-secundario);
  border: 1px solid;
  background: #ffffff;
}

.chip--calificados {
  background: #f0fdf4;
  border-color: #bbf7d0;
  color: #166534;
}

.chip--pendientes {
  background: #fffbeb;
  border-color: #fde68a;
  color: #92400e;
}

.chip__dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  flex-shrink: 0;
}

.chip__dot--verde {
  background: #22c55e;
}

.chip__dot--amarillo {
  background: #f59e0b;
}

/* Banner de Periodo Expandido */
.registro__banner {
  display: flex;
  gap: var(--espacio-md);
  align-items: flex-start;
  padding: 16px 20px;
  border-radius: var(--radio);
  border: 1px solid;
  margin-top: var(--espacio-xs);
}

.registro__banner-icono {
  display: grid;
  place-items: center;
  width: 38px;
  height: 38px;
  border-radius: 50%;
  flex-shrink: 0;
}

.registro__banner-contenido {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.registro__banner-titulo {
  font-size: 14px;
  font-weight: 700;
}

.registro__banner-descripcion {
  margin: 0;
  font-size: 13px;
  line-height: 1.5;
}

.registro__banner--cerrado {
  background: #fef2f2;
  border-color: #fecaca;
  color: #991b1b;
}

.registro__banner--cerrado .registro__banner-icono {
  background: #fee2e2;
  color: #dc2626;
}

.registro__banner--por-abrir {
  background: #f8fafc;
  border-color: #e2e8f0;
  color: #334155;
}

.registro__banner--por-abrir .registro__banner-icono {
  background: #e2e8f0;
  color: #64748b;
}

.registro__banner--abierto {
  background: #f0fdf4;
  border-color: #bbf7d0;
  color: #166534;
}

.registro__banner--abierto .registro__banner-icono {
  background: #dcfce7;
  color: #16a34a;
}

/* Planilla de Estudiantes */
.listado {
  display: grid;
  gap: var(--espacio-lg);
  padding: var(--espacio-xl);
}

.listado__cabecera {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espacio-md);
  align-items: flex-start;
  justify-content: space-between;
}

.listado__cabecera-titulos h3 {
  margin: 0;
  font-size: 18px;
}

.listado__cabecera-titulos p {
  max-width: 640px;
  margin: 4px 0 0;
  color: var(--color-texto-secundario);
  font-size: var(--texto-secundario);
}

/* Barra de Herramientas: Pestañas + Buscador */
.listado__herramientas {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espacio-md);
  align-items: center;
  justify-content: space-between;
}

.listado__pestanas {
  display: flex;
  gap: 4px;
  background: #f1f5f9;
  padding: 4px;
  border-radius: var(--radio);
}

.pestana {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 6px 14px;
  border: 0;
  border-radius: calc(var(--radio) - 2px);
  background: transparent;
  color: var(--color-texto-secundario);
  font-size: var(--texto-secundario);
  font-weight: 500;
  cursor: pointer;
  transition: all 0.15s ease;
}

.pestana:hover {
  color: var(--color-texto);
}

.pestana--activa {
  background: #ffffff;
  color: var(--color-primario);
  font-weight: 600;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08);
}

.pestana__contador {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 20px;
  height: 20px;
  padding: 0 6px;
  border-radius: var(--radio-pildora);
  background: #e2e8f0;
  font-size: 11px;
  font-weight: 600;
  color: #475569;
}

.pestana--activa .pestana__contador {
  background: #eff6ff;
  color: var(--color-primario);
}

.listado__buscador-wrapper {
  flex: 0 1 320px;
  min-width: 240px;
}

.buscador-campo {
  display: flex;
  align-items: center;
  gap: var(--espacio-xs);
  height: 38px;
  padding: 0 var(--espacio-md);
  border: 1px solid var(--color-campo-borde, #cbd5e1);
  border-radius: var(--radio);
  background: #ffffff;
  transition: border-color 0.15s ease, box-shadow 0.15s ease;
}

.buscador-campo:focus-within {
  border-color: var(--color-primario);
  box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.1);
}

.buscador-campo__icono {
  color: var(--color-texto-secundario);
  flex-shrink: 0;
}

.buscador-campo input {
  flex: 1;
  min-width: 0;
  border: 0;
  outline: none;
  font-size: var(--texto-secundario);
  color: var(--color-texto);
  background: transparent;
}

.buscador-campo__limpiar {
  display: grid;
  place-items: center;
  width: 20px;
  height: 20px;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: #e2e8f0;
  color: #64748b;
  cursor: pointer;
  transition: background 0.15s;
}

.buscador-campo__limpiar:hover {
  background: #cbd5e1;
  color: #1e293b;
}

/* Tabla */
.listado__tabla {
  overflow-x: auto;
}

table {
  width: 100%;
  border-collapse: collapse;
}

th,
td {
  padding: 10px 12px;
  border-bottom: 1px solid var(--color-borde);
  text-align: left;
  vertical-align: middle;
}

th {
  background: #f8fafc;
  color: var(--color-texto-secundario);
  font-size: var(--texto-pequeno);
  font-weight: 600;
}

.col-num {
  width: 44px;
  text-align: center;
  color: var(--color-texto-secundario);
}

.col-conducta {
  width: 170px;
}

.col-apreciacion {
  min-width: 260px;
}

.col-estado {
  width: 110px;
  text-align: center;
}

.estudiante-info {
  display: flex;
  gap: var(--espacio-sm);
  align-items: center;
}

.estudiante-avatar {
  display: flex;
  width: 32px;
  height: 32px;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  background: #e2e8f0;
  color: #334155;
  font-size: 11px;
  font-weight: 600;
}

.estudiante-info strong {
  display: block;
  font-size: var(--texto-secundario);
}

.estudiante-info small {
  color: var(--color-texto-secundario);
  font-size: 11px;
}

.selector-conducta {
  width: 100%;
  padding: 6px 8px;
  border: 1px solid var(--color-borde);
  border-radius: var(--radio);
  background: #ffffff;
  font-size: var(--texto-secundario);
}

.selector-conducta:focus {
  border-color: var(--color-primario);
  outline: none;
}

.campo-apreciacion {
  width: 100%;
  padding: 6px 8px;
  border: 1px solid var(--color-borde);
  border-radius: var(--radio);
  font-family: inherit;
  font-size: var(--texto-pequeno);
  resize: vertical;
}

.campo-apreciacion:focus {
  border-color: var(--color-primario);
  outline: none;
}

.badge-estado {
  display: inline-block;
  padding: 2px 8px;
  border-radius: var(--radio-pildora);
  font-size: 11px;
  font-weight: 600;
}

.badge-estado--calificado {
  background: #f0fdf4;
  color: var(--color-exito-texto);
}

.badge-estado--pendiente {
  background: #fffbeb;
  color: var(--color-advertencia-texto);
}

.fila--modificada {
  background: #f8fafc;
}

.listado__pie {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espacio-md);
  align-items: center;
  justify-content: space-between;
  padding-top: var(--espacio-md);
  border-top: 1px solid var(--color-borde);
  color: var(--color-texto-secundario);
  font-size: var(--texto-pequeno);
}

.listado__vacio {
  padding: var(--espacio-xl);
  color: var(--color-texto-secundario);
  text-align: center;
}
</style>
