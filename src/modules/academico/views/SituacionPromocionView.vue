<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import {
  Activity,
  AlertCircle,
  Atom,
  BookOpen,
  Calculator,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  FileText,
  Globe,
  Palette,
  RefreshCw,
  Search,
  Sparkles,
  Users,
  X,
  XCircle,
} from '@lucide/vue';
import PageHeader from '@/shared/components/layout/PageHeader.vue';
import BaseBoton from '@/shared/components/forms/BaseBoton.vue';
import BaseCard from '@/shared/components/data/BaseCard.vue';
import BaseCardKPI from '@/shared/components/data/BaseCardKPI.vue';
import BaseTabla from '@/shared/components/data/BaseTabla.vue';
import BaseAvatar from '@/shared/components/data/BaseAvatar.vue';
import { usePromocionStore } from '../stores/promocionStore';
import type { AreaPromocion, SituacionAcademica, SituacionPromocion } from '../types/Promocion';

const store = usePromocionStore();

const anioId = ref('');
const gradoFiltro = ref('');
const seccionId = ref('');
const busqueda = ref('');
const seleccion = ref<SituacionAcademica | null>(null);
const filtroRapido = ref<'TODOS' | 'RECUPERACION' | 'PERMANENCIA' | 'PENDIENTES'>('TODOS');
const areasAbiertas = ref<Record<string, boolean>>({});
const procesandoDecision = ref(false);
const actualizandoEstudiante = ref(false);

// Paginación
const paginaActual = ref(1);
const elementosPorPagina = 5;

const etiquetas: Record<SituacionPromocion, string> = {
  PROMOVIDO: 'Promovido',
  NO_PROMOVIDO: 'No promovido',
  REQUIERE_RECUPERACION: 'Requiere recuperación',
  PERMANECE: 'Permanece en el grado',
  PENDIENTE_VALIDACION: 'Pendiente de validación',
};

// Grados únicos extraídos de las secciones disponibles
const gradosDisponibles = computed(() => {
  const lista = store.secciones.map((s) => s.grado.nombre);
  return [...new Set(lista)];
});

// Secciones filtradas por el grado seleccionado (si hay filtro de grado)
const seccionesFiltradas = computed(() => {
  if (!gradoFiltro.value) { return store.secciones; }
  return store.secciones.filter((s) => s.grado.nombre === gradoFiltro.value);
});

// Estadísticas para las tarjetas superiores (KPI)
const totalEstudiantes = computed(() => store.nomina.length);

const kpis = computed(() => {
  const total = totalEstudiantes.value || 1;
  const promovidos = store.nomina.filter((f) => f.situacion === 'PROMOVIDO').length;
  const recuperacion = store.nomina.filter((f) => f.situacion === 'REQUIERE_RECUPERACION').length;
  const permanece = store.nomina.filter((f) => f.situacion === 'PERMANECE' || f.situacion === 'NO_PROMOVIDO').length;
  const pendientes = store.nomina.filter((f) => f.situacion === 'PENDIENTE_VALIDACION').length;

  return {
    promovidos: {
      cantidad: promovidos,
      porcentaje: ((promovidos / total) * 100).toFixed(1),
    },
    recuperacion: {
      cantidad: recuperacion,
      porcentaje: ((recuperacion / total) * 100).toFixed(1),
    },
    permanece: {
      cantidad: permanece,
      porcentaje: ((permanece / total) * 100).toFixed(1),
    },
    pendientes: {
      cantidad: pendientes,
      porcentaje: ((pendientes / total) * 100).toFixed(1),
    },
  };
});

// Filtrado de la nómina según filtro rápido y grado
const nominaFiltrada = computed(() => {
  return store.nomina.filter((fila) => {
    if (gradoFiltro.value && fila.grado !== gradoFiltro.value) {
      return false;
    }
    if (filtroRapido.value === 'RECUPERACION' && fila.situacion !== 'REQUIERE_RECUPERACION') {
      return false;
    }
    if (filtroRapido.value === 'PERMANENCIA' && fila.situacion !== 'PERMANECE' && fila.situacion !== 'NO_PROMOVIDO') {
      return false;
    }
    if (filtroRapido.value === 'PENDIENTES' && fila.situacion !== 'PENDIENTE_VALIDACION') {
      return false;
    }
    return true;
  });
});

// Paginación sobre la nómina filtrada
const totalPaginas = computed(() => Math.max(1, Math.ceil(nominaFiltrada.value.length / elementosPorPagina)));
const nominaPaginada = computed(() => {
  const inicio = (paginaActual.value - 1) * elementosPorPagina;
  return nominaFiltrada.value.slice(inicio, inicio + elementosPorPagina);
});

async function consultar() {
  if (!anioId.value) { return; }
  await store.cargarNomina(anioId.value, seccionId.value || undefined, busqueda.value || undefined);
  paginaActual.value = 1;
  // Mantener el seleccionado si sigue existiendo en la nueva lista, o seleccionar el primero
  const sigueExiste = store.nomina.find((f) => f.matriculaId === seleccion.value?.matriculaId);
  const candidato = sigueExiste ?? store.nomina[0] ?? null;
  if (candidato) {
    seleccionarEstudiante(candidato);
  } else {
    seleccion.value = null;
    inicializarAcordeones();
  }
}

function seleccionarEstudiante(fila: SituacionAcademica) {
  seleccion.value = fila;
  inicializarAcordeones();
}

async function handleActualizarEstudiante() {
  if (!seleccion.value) {
    return;
  }
  actualizandoEstudiante.value = true;
  try {
    const actualizada = await store.recalcularEstudiante(seleccion.value.matriculaId);
    seleccion.value = actualizada;
    if (areasRequierenAtencion.value === 0) {
      abrirTodasLasAreas();
    }
  } catch {
    // Si falla la actualización se conserva el estado actual
  } finally {
    actualizandoEstudiante.value = false;
  }
}

function inicializarAcordeones() {
  areasAbiertas.value = {};
}

function toggleArea(areaId: string) {
  areasAbiertas.value[areaId] = !areasAbiertas.value[areaId];
}

function abrirTodasLasAreas() {
  if (!seleccion.value?.detalle?.areas) {
    return;
  }
  const nuevas: Record<string, boolean> = {};
  for (const a of seleccion.value.detalle.areas) {
    nuevas[a.areaId] = true;
  }
  areasAbiertas.value = nuevas;
}

function colapsarTodasLasAreas() {
  areasAbiertas.value = {};
}

async function ejecutarDecision(decision: 'PROMOVIDO' | 'NO_PROMOVIDO' | 'AUTOMATICO') {
  if (!seleccion.value) {
    return;
  }
  procesandoDecision.value = true;
  try {
    const actualizada = await store.decidirPromocion(seleccion.value.matriculaId, decision);
    seleccion.value = actualizada;
    // Tras determinar la situación, abrir todas las áreas para ver todas las competencias
    abrirTodasLasAreas();
  } catch {
    // Si falla el registro de decisión se conserva el estado actual
  } finally {
    procesandoDecision.value = false;
  }
}

function cambiarFiltroRapido(nuevo: 'TODOS' | 'RECUPERACION' | 'PERMANENCIA' | 'PENDIENTES') {
  filtroRapido.value = nuevo;
  paginaActual.value = 1;
}

watch(anioId, async (valor) => {
  seccionId.value = '';
  gradoFiltro.value = '';
  if (valor) {
    await store.cargarSecciones(valor);
    await consultar();
  }
});

watch([seccionId, gradoFiltro], () => {
  consultar();
});


onMounted(async () => {
  await store.cargarAnios();
  anioId.value = store.anios[0]?.id ?? '';
});

// Iconos temáticos según el área curricular
function iconoArea(nombre: string) {
  const norm = nombre.toLowerCase();
  if (norm.includes('matem')) {
    return Calculator;
  }
  if (norm.includes('ciencia') || norm.includes('tecnolog')) {
    return Atom;
  }
  if (norm.includes('social') || norm.includes('historia')) {
    return Globe;
  }
  if (norm.includes('personal') || norm.includes('ciudadan') || norm.includes('cívic')) {
    return Users;
  }
  if (norm.includes('arte') || norm.includes('cultura')) {
    return Palette;
  }
  if (norm.includes('física') || norm.includes('fisica') || norm.includes('deporte')) {
    return Activity;
  }
  return BookOpen;
}

// Resumen textual de competencias para el header de cada curso
function resumenCompetencias(area: AreaPromocion): string {
  const esExonerada =
    Boolean(area.exonerada) ||
    (area.competencias.length > 0 && area.competencias.every((c) => c.nivel === 'EXONERADO'));
  if (esExonerada) {
    return 'Área exonerada según matrícula';
  }

  const total = area.competencias.length;
  const faltas = area.competencias.filter((c) => c.nivel === 'FALTA').length;
  if (faltas > 0) {
    return `${total} competencias (${faltas} falta${faltas > 1 ? 's' : ''})`;
  }
  const conteo: Record<string, number> = {};
  for (const comp of area.competencias) {
    if (comp.nivel && comp.nivel !== 'FALTA' && comp.nivel !== 'EXONERADO') {
      conteo[comp.nivel] = (conteo[comp.nivel] || 0) + 1;
    }
  }
  const orden = ['AD', 'A', 'B', 'C'];
  const partes = orden.filter((n) => conteo[n]).map((n) => `${conteo[n]} ${n}`);
  return partes.length > 0 ? `${total} competencias (${partes.join(', ')})` : `${total} competencias evaluadas`;
}

// Descripción del estado de promoción
function descripcionSituacion(estudiante: SituacionAcademica): string {
  const situacion = estudiante.situacion;
  if (situacion === 'PROMOVIDO') {
    return (
      estudiante.detalle.motivos?.[0] ??
      'El estudiante cumple satisfactoriamente las condiciones de promoción para el grado correspondiente.'
    );
  }
  if (situacion === 'NO_PROMOVIDO') {
    return (
      estudiante.detalle.motivos?.[0] ??
      'El estudiante no ha sido promovido al siguiente grado escolar por decisión o por no alcanzar las condiciones de promoción.'
    );
  }
  if (situacion === 'REQUIERE_RECUPERACION') {
    const areasAtencion = estudiante.detalle.areas
      .filter((a) => !a.exonerada && a.requiereAtencion)
      .map((a) => a.area);
    if (areasAtencion.length > 0) {
      return `El estudiante no cumple todavía las condiciones de promoción. Presenta resultados que requieren atención en ${areasAtencion.join(' y ')}.`;
    }
    return 'El estudiante no cumple todavía las condiciones de promoción y requiere participar en el programa de recuperación pedagógica.';
  }
  if (situacion === 'PERMANECE') {
    return 'El estudiante no alcanza los requerimientos mínimos de aprobación y permanece en el mismo grado escolar.';
  }
  if (areasRequierenAtencion.value === 0) {
    return 'El estudiante cuenta con todos los resultados anuales completos y no tiene requerimientos de atención pendientes. Pendiente de que la dirección determine su promoción.';
  }
  return 'Faltan resultados anuales por consolidar para determinar la situación académica del estudiante.';
}

// Cantidad de áreas que requieren atención (excluyendo áreas exoneradas)
const areasRequierenAtencion = computed(() => {
  if (!seleccion.value?.detalle?.areas) {
    return 0;
  }
  return seleccion.value.detalle.areas.filter((a) => !a.exonerada && a.requiereAtencion).length;
});

// Formateo de fecha para el pie de ficha
const fechaCalculoFormateada = computed(() => {
  if (!seleccion.value?.fechaCalculo) { return '15/12/2026'; }
  try {
    const d = new Date(seleccion.value.fechaCalculo);
    return d.toLocaleDateString('es-PE', { day: '2-digit', month: '2-digit', year: 'numeric' });
  } catch {
    return '15/12/2026';
  }
});

// async function imprimir() {
//   if (!seleccion.value) { return; }
//   const ficha = document.getElementById('ficha-promocion');
//   if (!ficha) { return; }
//   const { default: html2pdf } = await import('html2pdf.js');
//   await html2pdf()
//     .set({
//       margin: 10,
//       filename: `situacion-academica-${seleccion.value.estudiante.codigo}.pdf`,
//       html2canvas: { scale: 2, useCORS: true },
//       jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
//     })
//     .from(ficha)
//     .save();
// }
</script>

<template>
  <section class="academico-pagina promocion">
    <!-- Header de la página -->
    <PageHeader titulo="Situación académica y promoción"
      subtitulo="Consulta los resultados anuales y la situación académica de los estudiantes"
      :migas="[{ etiqueta: 'Académico' }, { etiqueta: 'Situación académica y promoción' }]" />

    <!-- Barra de Filtros -->
    <div class="academico-panel promocion__filtros-card">
      <div class="promocion__filtros-fila">
        <!-- Año -->
        <select v-model="anioId" aria-label="Año escolar" class="promocion__select">
          <option value="">Año escolar</option>
          <option v-for="anio in store.anios" :key="anio.id" :value="anio.id">
            {{ anio.anio }}
          </option>
        </select>

        <!-- Grado -->
        <select v-model="gradoFiltro" aria-label="Grado" class="promocion__select">
          <option value="">Todos los grados</option>
          <option v-for="grado in gradosDisponibles" :key="grado" :value="grado">
            {{ grado }}
          </option>
        </select>

        <!-- Sección -->
        <select v-model="seccionId" aria-label="Sección" class="promocion__select">
          <option value="">Todas las secciones</option>
          <option v-for="seccion in seccionesFiltradas" :key="seccion.id" :value="seccion.id">
            {{ seccion.nombre }}
          </option>
        </select>

        <!-- Buscador -->
        <div class="promocion__buscador">
          <Search :size="17" class="promocion__buscador-icono" />
          <input v-model="busqueda" aria-label="Buscar estudiante"
            placeholder="Buscar por estudiante, apellido o código" @keyup.enter="consultar" />
        </div>
      </div>

      <!-- Fila inferior de contador -->
      <div class="promocion__subfiltros-fila">
        <div class="promocion__total-label">
          {{ totalEstudiantes }} estudiantes en nómina activa
        </div>
      </div>
    </div>

    <!-- Tarjetas de Resumen KPI con BaseCardKPI -->
    <div class="promocion__kpi-grid">
      <!-- Promovidos -->
      <BaseCardKPI
        etiqueta="Promovidos"
        :valor="kpis.promovidos.cantidad"
        :pie="`(${kpis.promovidos.porcentaje}%)`"
        :icono="Check"
        clicable
        class="promocion__kpi-card"
        :class="{ 'promocion__kpi-card--seleccionado': filtroRapido === 'TODOS' }"
        @click="cambiarFiltroRapido('TODOS')"
      />

      <!-- Requieren recuperación (Semántica: advertencia) -->
      <BaseCardKPI
        etiqueta="Requieren recuperación"
        :valor="kpis.recuperacion.cantidad"
        :pie="`(${kpis.recuperacion.porcentaje}%)`"
        :icono="AlertCircle"
        tono-icono="advertencia"
        clicable
        class="promocion__kpi-card promocion__kpi-card--alerta"
        :class="{ 'promocion__kpi-card--seleccionado': filtroRapido === 'RECUPERACION' }"
        @click="cambiarFiltroRapido('RECUPERACION')"
      />

      <!-- Permanecen en el grado (Semántica: error) -->
      <BaseCardKPI
        etiqueta="Permanecen en el grado"
        :valor="kpis.permanece.cantidad"
        :pie="`(${kpis.permanece.porcentaje}%)`"
        :icono="XCircle"
        tono-icono="error"
        clicable
        class="promocion__kpi-card"
        :class="{ 'promocion__kpi-card--seleccionado': filtroRapido === 'PERMANENCIA' }"
        @click="cambiarFiltroRapido('PERMANENCIA')"
      />

      <!-- Pendientes de validación (Estándar: primario) -->
      <BaseCardKPI
        etiqueta="Pendientes de validación"
        :valor="kpis.pendientes.cantidad"
        :pie="`(${kpis.pendientes.porcentaje}%)`"
        :icono="FileText"
        tono-icono="primario"
        clicable
        class="promocion__kpi-card"
        :class="{ 'promocion__kpi-card--seleccionado': filtroRapido === 'PENDIENTES' }"
        @click="cambiarFiltroRapido('PENDIENTES')"
      />
    </div>

    <!-- Contenido Principal: Nómina a la izquierda, Detalle a la derecha -->
    <div class="promocion__cuerpo-grid">
      <!-- PANEL IZQUIERDO: Nómina de Matrícula con BaseTabla -->
      <BaseTabla
        class="promocion__panel-nomina"
        :columnas="[
          { clave: 'estudiante', titulo: 'ESTUDIANTE' },
          { clave: 'codigo', titulo: 'CÓDIGO MATRÍCULA' },
          { clave: 'situacion', titulo: 'SITUACIÓN ACADÉMICA' },
          { clave: 'estadoCalculo', titulo: 'ESTADO CÁLCULO' },
          { clave: 'accion', titulo: 'ACCIÓN', alineacion: 'derecha' },
        ]"
        :datos="nominaPaginada"
        :cargando="store.cargando"
        clave-fila="matriculaId"
        :pagina="paginaActual"
        :total="nominaFiltrada.length"
        :tamano-pagina="elementosPorPagina"
        @update:pagina="(p) => (paginaActual = p)"
      >
        <template #toolbar>
          <div class="promocion__nomina-header">
            <div class="promocion__nomina-titulo-grupo">
              <h2>Nómina de matrícula</h2>
              <span class="promocion__badge-contador">{{ totalEstudiantes }} estudiantes</span>
            </div>

            <!-- Filtros rápidos de nómina -->
            <div class="promocion__filtros-rapidos">
              <span class="promocion__filtros-rapidos-label">Filtro:</span>
              <button
                type="button"
                :class="['promocion__pill-filtro', { 'promocion__pill-filtro--activo': filtroRapido === 'TODOS' }]"
                @click="cambiarFiltroRapido('TODOS')"
              >
                Todos ({{ totalEstudiantes }})
              </button>
              <button
                type="button"
                :class="['promocion__pill-filtro', { 'promocion__pill-filtro--activo': filtroRapido === 'RECUPERACION' }]"
                @click="cambiarFiltroRapido('RECUPERACION')"
              >
                Recuperación ({{ kpis.recuperacion.cantidad }})
              </button>
              <button
                type="button"
                :class="['promocion__pill-filtro', { 'promocion__pill-filtro--activo': filtroRapido === 'PERMANENCIA' }]"
                @click="cambiarFiltroRapido('PERMANENCIA')"
              >
                Permanencia ({{ kpis.permanece.cantidad }})
              </button>
            </div>
          </div>
        </template>

        <template #row="{ fila }">
          <tr
            :class="{ 'promocion__fila--seleccionada': (fila as any).matriculaId === seleccion?.matriculaId }"
            @click="seleccionarEstudiante(fila as any)"
          >
            <!-- Estudiante: Avatar 40px + Nombre + Grado/Sección -->
            <td>
              <div class="promocion__estudiante-celda">
                <BaseAvatar :nombre="(fila as any).estudiante.nombre" tamano="md" />
                <div class="promocion__estudiante-datos">
                  <strong class="promocion__estudiante-nombre">{{ (fila as any).estudiante.nombre }}</strong>
                  <small class="promocion__estudiante-grado">{{ (fila as any).grado }} - {{ (fila as any).seccion }}</small>
                </div>
              </div>
            </td>

            <!-- Código -->
            <td class="promocion__codigo-celda">{{ (fila as any).estudiante.codigo }}</td>

            <!-- Situación -->
            <td>
              <span :class="['promocion__badge-situacion', `promocion__badge-situacion--${(fila as any).situacion}`]">
                <span class="promocion__badge-dot"></span>
                {{ etiquetas[(fila as any).situacion as SituacionPromocion] }}
              </span>
            </td>

            <!-- Estado Cálculo -->
            <td>
              <span v-if="(fila as any).situacion !== 'PENDIENTE_VALIDACION'" class="promocion__estado-calculo promocion__estado-calculo--completo">
                <CheckCircle2 :size="15" />
                <span>Completo</span>
              </span>
              <span v-else class="promocion__estado-calculo promocion__estado-calculo--pendiente">
                <AlertCircle :size="15" />
                <span>Pendiente</span>
              </span>
            </td>

            <!-- Acción -->
            <td class="promocion__td-accion">
              <button
                v-if="(fila as any).matriculaId === seleccion?.matriculaId"
                type="button"
                class="promocion__btn-seleccionado"
              >
                Seleccionado →
              </button>
              <button
                v-else
                type="button"
                class="promocion__btn-ver-detalle"
                @click.stop="seleccionarEstudiante(fila as any)"
              >
                Ver detalle >
              </button>
            </td>
          </tr>
        </template>
      </BaseTabla>

      <!-- PANEL DERECHO: Detalle de Situación Académica -->
      <BaseCard v-if="seleccion" id="ficha-promocion" class="promocion__panel-detalle promocion__panel-detalle--tintado">
        <!-- Barra superior del detalle -->
        <div class="promocion__detalle-topbar">
          <div class="promocion__detalle-topbar-titulo">
            <span class="promocion__icono-detalle">
              <FileText :size="16" />
            </span>
            <h3>Detalle de situación académica</h3>
          </div>
          <div class="promocion__detalle-topbar-acciones" data-html2canvas-ignore>
            <button
              type="button"
              class="promocion__btn-actualizar"
              :disabled="actualizandoEstudiante || procesandoDecision"
              title="Actualizar notas y situación del estudiante"
              @click="handleActualizarEstudiante"
            >
              <RefreshCw :size="14" :class="{ 'promocion__icono--girando': actualizandoEstudiante }" />
              <span>{{ actualizandoEstudiante ? 'Actualizando…' : 'Actualizar datos' }}</span>
            </button>
            <button type="button" class="promocion__btn-cerrar" aria-label="Cerrar detalle" @click="seleccion = null">
              <X :size="16" />
            </button>
          </div>
        </div>

        <!-- Encabezado del Estudiante -->
        <div class="promocion__estudiante-ficha">
          <h2 class="promocion__ficha-nombre">{{ seleccion.estudiante.nombre }}</h2>
          <div class="promocion__ficha-meta">
            <span>{{ seleccion.estudiante.codigo }}</span>
            <span class="promocion__meta-sep">·</span>
            <span>DNI: {{ seleccion.estudiante.dni || 'No registrado' }}</span>
            <span class="promocion__meta-sep">·</span>
            <span>Grado: {{ seleccion.grado }} - {{ seleccion.seccion }}</span>
            <span class="promocion__meta-sep">·</span>
            <span>Año: {{ seleccion.anio }}</span>
          </div>
        </div>

        <!-- Banner de Situación del Estudiante -->
        <div :class="['promocion__banner-situacion', `promocion__banner-situacion--${seleccion.situacion}`]">
          <div class="promocion__banner-fila-estado">
            <div class="promocion__banner-estado-titulo">
              <span class="promocion__banner-dot"></span>
              <strong>{{ etiquetas[seleccion.situacion].toUpperCase() }}</strong>
            </div>
          </div>
          <p class="promocion__banner-descripcion">
            {{ descripcionSituacion(seleccion) }}
          </p>
          <!-- AD-H01: la matrícula por continuidad usa este resultado (siguiente grado o el mismo) -->
          <RouterLink v-if="seleccion.situacion === 'PROMOVIDO' || seleccion.situacion === 'PERMANECE'"
            class="promocion__enlace-continuidad" data-html2canvas-ignore :to="{
              name: 'admin-matricula',
              query: { buscar: seleccion.estudiante.codigo, anio: String(seleccion.anio + 1) },
            }">
            Gestionar matrícula por continuidad →
          </RouterLink>
        </div>

        <!-- Sección de Resultados Anuales por Área -->
        <div class="promocion__seccion-areas">
          <div class="promocion__areas-header">
            <div class="promocion__areas-header-izq">
              <span class="promocion__areas-titulo">RESULTADOS ANUALES POR ÁREA</span>
              <span v-if="areasRequierenAtencion > 0"
                class="promocion__badge-atencion promocion__badge-atencion--alerta">
                {{ areasRequierenAtencion }} requieren atención
              </span>
              <span v-else class="promocion__badge-atencion promocion__badge-atencion--ok">
                Sin observaciones
              </span>
            </div>
            <div class="promocion__areas-header-der">
              <button type="button" class="promocion__btn-toggle-areas"
                @click="Object.keys(areasAbiertas).length > 0 ? colapsarTodasLasAreas() : abrirTodasLasAreas()">
                {{ Object.keys(areasAbiertas).length > 0 ? 'Colapsar todas' : 'Ver todas las competencias' }}
              </button>
            </div>
          </div>

          <!-- Acordeones/Droppers de cada Curso / Área Curricular -->
          <div class="promocion__lista-areas">
            <div v-for="area in seleccion.detalle.areas" :key="area.areaId" class="promocion__acordeon-curso">
              <!-- Cabecera del Curso (Toggle compacto) -->
              <div class="promocion__curso-header" @click="toggleArea(area.areaId)">
                <div class="promocion__curso-info-grupo">
                  <div class="promocion__curso-icono">
                    <component :is="iconoArea(area.area)" :size="15" />
                  </div>
                  <div class="promocion__curso-titulos">
                    <strong class="promocion__curso-nombre">{{ area.area }}</strong>
                    <span class="promocion__curso-resumen">{{ resumenCompetencias(area) }}</span>
                  </div>
                </div>

                <div class="promocion__curso-estado-grupo">
                  <span
                    v-if="area.exonerada || (area.competencias.length > 0 && area.competencias.every((c) => c.nivel === 'EXONERADO'))"
                    class="promocion__badge-curso promocion__badge-curso--exonerado">
                    Exonerada
                  </span>
                  <span v-else-if="area.requiereAtencion"
                    class="promocion__badge-curso promocion__badge-curso--atencion">
                    Requiere atención
                  </span>
                  <span v-else class="promocion__badge-curso promocion__badge-curso--ok">
                    Sin observaciones
                  </span>
                  <component :is="areasAbiertas[area.areaId] ? ChevronUp : ChevronDown" :size="16"
                    class="promocion__curso-chevron" />
                </div>
              </div>

              <!-- Lista de Competencias del Curso (cuando está desplegado) -->
              <div v-if="areasAbiertas[area.areaId]" class="promocion__curso-cuerpo">
                <div v-for="competencia in area.competencias" :key="competencia.competenciaId"
                  class="promocion__competencia-fila">
                  <span class="promocion__competencia-nombre">
                    {{ competencia.competencia }}
                  </span>

                  <!-- BADGE / PILL de Nivel (o FALTA si no tiene nota) -->
                  <div class="promocion__competencia-pill-wrapper">
                    <span v-if="competencia.nivel === 'EXONERADO'"
                      class="promocion__pill-nivel promocion__pill-nivel--exonerado">
                      EXONERADO
                    </span>
                    <span v-else-if="!competencia.nivel || competencia.nivel === 'FALTA'"
                      class="promocion__pill-nivel promocion__pill-nivel--falta">
                      FALTA
                    </span>
                    <span v-else-if="competencia.nivel === 'A'" class="promocion__pill-nivel promocion__pill-nivel--a">
                      Nivel A
                    </span>
                    <span v-else-if="competencia.nivel === 'B'" class="promocion__pill-nivel promocion__pill-nivel--b">
                      Nivel B
                    </span>
                    <span v-else-if="competencia.nivel === 'C'" class="promocion__pill-nivel promocion__pill-nivel--c">
                      Nivel C
                    </span>
                    <span v-else-if="competencia.nivel === 'AD'"
                      class="promocion__pill-nivel promocion__pill-nivel--ad">
                      Nivel AD
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <!-- Botón de Decisión para el Director (cuando ya no tienen más requerimientos de atención) -->
          <div v-if="areasRequierenAtencion === 0" class="promocion__seccion-decision">
            <div class="promocion__decision-card">
              <div class="promocion__decision-info">
                <div class="promocion__decision-titulo-fila">
                  <Sparkles :size="16" class="promocion__icono-sparkle" />
                  <h4 class="promocion__decision-titulo">Decisión de situación académica</h4>
                </div>
                <p v-if="seleccion.situacion === 'PENDIENTE_VALIDACION'" class="promocion__decision-subtitulo">
                  El estudiante no tiene requerimientos de atención pendientes. Como director, determine si el
                  estudiante pasa de año o no según sus competencias evaluadas:
                </p>
                <p v-else class="promocion__decision-subtitulo">
                  Situación académica determinada: <strong
                    :class="`promocion__decision-estado--${seleccion.situacion}`">{{
                      etiquetas[seleccion.situacion].toUpperCase() }}</strong>. Puede modificar su decisión:
                </p>
              </div>

              <div class="promocion__decision-botones">
                <button type="button" class="promocion__btn-decision promocion__btn-decision--promover"
                  :disabled="procesandoDecision" @click="ejecutarDecision('PROMOVIDO')">
                  <Check :size="15" />
                  <span>Promover estudiante (Pasa de año)</span>
                </button>

                <button type="button" class="promocion__btn-decision promocion__btn-decision--no-promover"
                  :disabled="procesandoDecision" @click="ejecutarDecision('NO_PROMOVIDO')">
                  <X :size="15" />
                  <span>No promover estudiante</span>
                </button>
              </div>
            </div>
          </div>

          <div v-else class="promocion__bloque-aviso-atencion">
            <AlertCircle :size="16" />
            <span>El estudiante presenta {{ areasRequierenAtencion }} área(s) con requerimientos de atención pendientes.
              La dirección podrá determinar su situación académica una vez completadas las calificaciones
              faltantes.</span>
          </div>
        </div>

        <!-- Pie de página de la Ficha -->
        <div class="promocion__ficha-pie">
          <span class="promocion__ficha-pie-datos">
            Fecha de cálculo: {{ fechaCalculoFormateada }} · Estado cálculo:
            <strong
              :class="['promocion__pie-estado', seleccion.situacion !== 'PENDIENTE_VALIDACION' ? 'promocion__pie-estado--completo' : 'promocion__pie-estado--pendiente']">
              {{ seleccion.situacion !== 'PENDIENTE_VALIDACION' ? 'Completo' : 'Pendiente' }}
            </strong>
          </span>
        </div>
      </BaseCard>
    </div>
  </section>
</template>

<style src="../styles/academico.css"></style>
<style scoped>
/* ==========================================================================
   Contenedor Principal y Header
   ========================================================================== */
.promocion {
  display: flex;
  flex-direction: column;
  gap: 18px;
}

/* ==========================================================================
   Filtros y Pestañas
   ========================================================================== */
.promocion__filtros-card {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 16px 20px;
}

.promocion__filtros-fila {
  display: grid;
  grid-template-columns: 160px 200px 180px minmax(260px, 1fr);
  gap: 12px;
  align-items: center;
}

.promocion__select {
  height: 40px;
  padding: 0 12px;
  background-color: var(--color-fondo);
  border: 1px solid var(--color-borde-campo);
  border-radius: var(--radio-sm);
  font-size: var(--fuente-secundario);
  color: var(--color-texto);
  cursor: pointer;
  transition:
    background-color var(--transicion-foco),
    border-color var(--transicion-foco);
}

.promocion__select:hover {
  border-color: var(--color-primario-35);
}

.promocion__select:focus {
  outline: none;
  background-color: var(--color-superficie);
  border-color: var(--color-primario);
  box-shadow: var(--anillo-foco);
}

.promocion__buscador {
  display: flex;
  align-items: center;
  gap: 8px;
  height: 40px;
  padding: 0 12px;
  background-color: var(--color-fondo);
  border: 1px solid var(--color-borde-campo);
  border-radius: var(--radio-sm);
  transition:
    background-color var(--transicion-foco),
    border-color var(--transicion-foco);
}

.promocion__buscador:hover {
  border-color: var(--color-primario-35);
}

.promocion__buscador:focus-within {
  background-color: var(--color-superficie);
  border-color: var(--color-primario);
  box-shadow: var(--anillo-foco);
}

.promocion__buscador-icono {
  color: var(--color-deshabilitado-texto);
  flex-shrink: 0;
}

.promocion__buscador input {
  width: 100%;
  border: none;
  outline: none;
  font-size: var(--fuente-secundario);
  color: var(--color-texto);
  background: transparent;
}

.promocion__buscador input::placeholder {
  color: var(--color-deshabilitado-texto);
}

.promocion__subfiltros-fila {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  border-top: 1px solid var(--color-superficie-neutra);
  padding-top: 10px;
}

.promocion__total-label {
  font-size: var(--fuente-pequeno);
  color: var(--color-texto-secundario);
}

/* ==========================================================================
   Tarjetas KPI Superiores
   ========================================================================== */
.promocion__kpi-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: var(--espaciado-xl);
}

.promocion__kpi-card--seleccionado {
  box-shadow: 0 0 0 2px var(--color-primario) !important;
}

.promocion__kpi-icono {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  border-radius: var(--radio-circulo);
  flex-shrink: 0;
}

.promocion__kpi-icono--promovido {
  background: var(--color-exito-15);
  color: var(--color-exito);
}

.promocion__kpi-icono--recuperacion {
  background: var(--color-advertencia-15);
  color: var(--color-advertencia-texto);
}

.promocion__kpi-icono--permanece {
  background: var(--color-error-15);
  color: var(--color-error);
}

.promocion__kpi-icono--pendiente {
  background: var(--color-info-15);
  color: var(--color-info);
}

.promocion__kpi-info {
  display: flex;
  flex-direction: column;
  flex: 1;
}

.promocion__kpi-label {
  font-size: var(--fuente-pequeno);
  font-weight: 700;
  color: var(--color-texto-secundario);
}

.promocion__kpi-valor {
  font-size: var(--fuente-titulo-2);
  font-weight: 700;
  color: var(--color-texto);
}

.promocion__kpi-porcentaje {
  font-size: var(--fuente-pequeno);
  font-weight: 500;
  color: var(--color-texto-secundario);
  margin-left: 4px;
}

.promocion__kpi-flecha {
  color: var(--color-borde-campo);
}

/* ==========================================================================
   Estructura Principal (Nómina y Detalle)
   ========================================================================== */
.promocion__cuerpo-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.35fr) minmax(420px, 1fr);
  gap: 20px;
  align-items: start;
}

/* ==========================================================================
   Panel Izquierdo: Nómina de Matrícula
   ========================================================================== */
.promocion__panel-nomina {
  /* Envoltorio provisto por BaseTabla */
}

.promocion__estudiante-celda {
  display: flex;
  align-items: center;
  gap: var(--espaciado-md);
}

.promocion__estudiante-datos {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.promocion__nomina-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
  margin-bottom: 16px;
}

.promocion__nomina-titulo-grupo {
  display: flex;
  align-items: center;
  gap: 10px;
}

.promocion__nomina-titulo-grupo h2 {
  font-size: var(--fuente-titulo-3);
  font-weight: 700;
  color: var(--color-texto);
  margin: 0;
}

.promocion__badge-contador {
  display: inline-flex;
  padding: 3px 8px;
  border-radius: var(--radio-pill);
  background: var(--color-info-15);
  color: var(--color-info);
  font-size: var(--fuente-pequeno);
  font-weight: 600;
}

.promocion__filtros-rapidos {
  display: flex;
  align-items: center;
  gap: 6px;
}

.promocion__filtros-rapidos-label {
  font-size: var(--fuente-pequeno);
  color: var(--color-texto-secundario);
  margin-right: 2px;
}

.promocion__pill-filtro {
  padding: 4px 10px;
  border-radius: var(--radio-sm);
  font-size: var(--fuente-pequeno);
  font-weight: 500;
  border: 1px solid var(--color-borde);
  background: var(--color-superficie);
  color: var(--color-icono-utilitario);
  cursor: pointer;
  transition: all 0.15s ease;
}

.promocion__pill-filtro:hover {
  background: var(--color-fondo);
}

.promocion__pill-filtro--activo {
  background: var(--color-secundario);
  color: var(--color-superficie);
  border-color: var(--color-secundario);
}

.promocion__cargando-texto {
  padding: 30px;
  text-align: center;
  color: var(--color-texto-secundario);
}

.promocion__tabla-wrapper {
  overflow-x: auto;
}

.promocion__tabla {
  width: 100%;
  border-collapse: collapse;
}

.promocion__tabla th {
  padding: 10px 8px;
  text-align: left;
  font-size: var(--fuente-pequeno);
  font-weight: 700;
  color: var(--color-texto-secundario);
  border-bottom: 1px solid var(--color-borde);
  background: transparent;
}

.promocion__th-accion {
  text-align: right !important;
}

.promocion__tabla td {
  padding: 13px 8px;
  font-size: var(--fuente-secundario);
  border-bottom: 1px solid var(--color-superficie-neutra);
  vertical-align: middle;
}

.promocion__fila--seleccionada {
  background: var(--color-primario-10);
}

.promocion__estudiante-nombre {
  display: block;
  font-size: var(--fuente-secundario);
  font-weight: 600;
  color: var(--color-texto);
}

.promocion__estudiante-grado {
  display: block;
  font-size: var(--fuente-pequeno);
  color: var(--color-texto-secundario);
  margin-top: 2px;
}

.promocion__codigo-celda {
  font-size: var(--fuente-pequeno);
  color: var(--color-texto-secundario);
  font-family: inherit;
}

/* Badges de Situación Académica en Tabla */
.promocion__badge-situacion {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 10px;
  border-radius: var(--radio-pill);
  font-size: var(--fuente-pequeno);
  font-weight: 600;
  white-space: nowrap;
}

.promocion__badge-dot {
  width: 6px;
  height: 6px;
  border-radius: var(--radio-circulo);
  background: currentColor;
}

.promocion__badge-situacion--PROMOVIDO {
  background: var(--color-exito-15);
  color: var(--color-exito);
}

.promocion__badge-situacion--REQUIERE_RECUPERACION {
  background: var(--color-advertencia-15);
  color: var(--color-advertencia-texto);
}

.promocion__badge-situacion--PERMANECE {
  background: var(--color-error-15);
  color: var(--color-error);
}

.promocion__badge-situacion--NO_PROMOVIDO {
  background: #fee2e2;
  color: #b91c1c;
}

.promocion__badge-situacion--PENDIENTE_VALIDACION {
  background: var(--color-info-15);
  color: var(--color-info);
}

/* Estado Cálculo */
.promocion__estado-calculo {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: var(--fuente-pequeno);
  font-weight: 500;
}

.promocion__estado-calculo--completo {
  color: var(--color-exito);
}

.promocion__estado-calculo--pendiente {
  color: var(--color-advertencia-texto);
}

/* Acciones en tabla */
.promocion__td-accion {
  text-align: right;
  white-space: nowrap;
}

.promocion__btn-seleccionado {
  display: inline-flex;
  align-items: center;
  padding: 6px 12px;
  border-radius: var(--radio-sm);
  background: var(--color-borde);
  color: var(--color-texto);
  font-size: var(--fuente-pequeno);
  font-weight: 600;
  border: none;
  cursor: default;
}

.promocion__btn-ver-detalle {
  display: inline-flex;
  align-items: center;
  padding: 6px 12px;
  border-radius: var(--radio-sm);
  background: transparent;
  color: var(--color-icono-utilitario);
  font-size: var(--fuente-pequeno);
  font-weight: 500;
  border: none;
  cursor: pointer;
  transition: color 0.15s ease;
}

.promocion__btn-ver-detalle:hover {
  color: var(--color-primario);
}

/* Paginación */
.promocion__paginacion {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 16px;
  padding-top: 12px;
  border-top: 1px solid var(--color-superficie-neutra);
}

.promocion__paginacion-resumen {
  font-size: var(--fuente-pequeno);
  color: var(--color-texto-secundario);
}

.promocion__paginacion-controles {
  display: flex;
  align-items: center;
  gap: 4px;
}

.promocion__pag-btn {
  padding: 5px 10px;
  border-radius: var(--radio-sm);
  font-size: var(--fuente-pequeno);
  font-weight: 500;
  border: 1px solid var(--color-borde);
  background: var(--color-superficie);
  color: var(--color-texto);
  cursor: pointer;
}

.promocion__pag-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.promocion__pag-num {
  min-width: 30px;
  text-align: center;
}

.promocion__pag-btn--activo {
  background: var(--color-secundario);
  border-color: var(--color-secundario);
  color: var(--color-superficie);
}

/* ==========================================================================
   Panel Derecho: Detalle de Situación Académica
   ========================================================================== */
.promocion__panel-detalle {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.promocion__panel-detalle--tintado {
  background-color: var(--color-primario-5) !important;
  border: none !important;
  box-shadow: var(--sombra-sm) !important;
  border-radius: var(--radio-md);
  padding: var(--espaciado-xl);
}

.promocion__detalle-topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.promocion__detalle-topbar-titulo {
  display: flex;
  align-items: center;
  gap: 8px;
}

.promocion__icono-detalle {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  border-radius: var(--radio-circulo);
  background: var(--color-info-15);
  color: var(--color-info);
}

.promocion__detalle-topbar-titulo h3 {
  font-size: var(--fuente-secundario);
  font-weight: 600;
  color: var(--color-texto);
  margin: 0;
}

.promocion__detalle-topbar-acciones {
  display: flex;
  align-items: center;
  gap: 8px;
}

.promocion__btn-actualizar {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 12px;
  background: #f8fafc;
  color: #1e3a8a;
  border: 1px solid #bfdbfe;
  border-radius: 6px;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.15s ease;
}

.promocion__btn-actualizar:hover:not(:disabled) {
  background: #eff6ff;
  border-color: #60a5fa;
  color: #1d4ed8;
}

.promocion__btn-actualizar:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.promocion__icono--girando {
  animation: girar-icono 1s linear infinite;
}

@keyframes girar-icono {
  from {
    transform: rotate(0deg);
  }

  to {
    transform: rotate(360deg);
  }
}

.promocion__enlace-continuidad {
  display: inline-block;
  margin-top: var(--espacio-sm);
  font-size: var(--fuente-pequeno);
  font-weight: 600;
  color: var(--color-primario);
  text-decoration: underline;
}

.promocion__btn-imprimir {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 12px;
  border-radius: var(--radio-sm);
  background: var(--color-superficie);
  border: 1px solid var(--color-borde-campo);
  font-size: var(--fuente-pequeno);
  font-weight: 600;
  color: var(--color-texto);
  cursor: pointer;
  transition: all 0.15s ease;
}

.promocion__btn-imprimir:hover {
  background: var(--color-fondo);
  border-color: var(--color-deshabilitado-texto);
}

.promocion__btn-cerrar {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border-radius: var(--radio-sm);
  background: transparent;
  border: none;
  color: var(--color-deshabilitado-texto);
  cursor: pointer;
}

.promocion__btn-cerrar:hover {
  background: var(--color-superficie-neutra);
  color: var(--color-texto);
}

/* Ficha del Estudiante */
.promocion__estudiante-ficha {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.promocion__ficha-nombre {
  font-size: var(--fuente-titulo-3);
  font-weight: 700;
  color: var(--color-texto);
  margin: 0;
}

.promocion__ficha-meta {
  font-size: var(--fuente-pequeno);
  color: var(--color-texto-secundario);
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
}

.promocion__meta-sep {
  color: var(--color-borde-campo);
}

/* Banner de Situación */
.promocion__banner-situacion {
  padding: 12px 14px;
  border-radius: var(--radio-md);
  border: 1px solid transparent;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.promocion__banner-situacion--PROMOVIDO {
  background: var(--color-exito-8);
  border-color: var(--color-exito-35);
  color: var(--color-exito);
}

.promocion__banner-situacion--REQUIERE_RECUPERACION {
  background: var(--color-advertencia-8);
  border-color: var(--color-advertencia-35);
  color: var(--color-advertencia-texto);
}

.promocion__banner-situacion--PERMANECE {
  background: var(--color-error-8);
  border-color: var(--color-error-35);
  color: var(--color-error);
}

.promocion__banner-situacion--NO_PROMOVIDO {
  background: #fef2f2;
  border-color: #fecaca;
  color: #991b1b;
}

.promocion__banner-situacion--PENDIENTE_VALIDACION {
  background: var(--color-primario-10);
  border-color: var(--color-primario-35);
  color: var(--color-primario);
}

.promocion__banner-fila-estado {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.promocion__banner-estado-titulo {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  font-size: var(--fuente-secundario);
  font-weight: 700;
}

.promocion__banner-dot {
  width: 7px;
  height: 7px;
  border-radius: var(--radio-circulo);
  background: currentColor;
}

.promocion__banner-descripcion {
  margin: 0;
  font-size: var(--fuente-pequeno);
  line-height: 1.45;
}

/* Sección Áreas */
.promocion__seccion-areas {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.promocion__areas-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.promocion__areas-header-izq {
  display: flex;
  align-items: center;
  gap: 10px;
}

.promocion__btn-toggle-areas {
  background: transparent;
  border: none;
  color: var(--color-primario, #1e40af);
  font-size: 11.5px;
  font-weight: 600;
  cursor: pointer;
  padding: 2px 4px;
  text-decoration: underline;
}

.promocion__btn-toggle-areas:hover {
  color: #1e3a8a;
}

.promocion__areas-titulo {
  font-size: var(--fuente-pequeno);
  font-weight: 700;
  color: var(--color-texto-secundario);
}

.promocion__badge-atencion {
  display: inline-flex;
  padding: 3px 8px;
  border-radius: var(--radio-pill);
  font-size: var(--fuente-pequeno);
  font-weight: 600;
}

.promocion__badge-atencion--alerta {
  background: var(--color-advertencia-15);
  color: var(--color-advertencia-texto);
}

.promocion__badge-atencion--ok {
  background: var(--color-exito-8);
  color: var(--color-exito);
}

/* Acordeones/Droppers de Cursos - Estilo Reducido y Compacto */
.promocion__lista-areas {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.promocion__acordeon-curso {
  border: 1px solid var(--color-borde);
  border-radius: var(--radio-md);
  background: var(--color-superficie);
  overflow: hidden;
  transition: border-color 0.15s ease;
}

.promocion__acordeon-curso:hover {
  border-color: var(--color-borde-campo);
}

.promocion__curso-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 9px 12px;
  cursor: pointer;
  background: var(--color-superficie);
  user-select: none;
}

.promocion__curso-info-grupo {
  display: flex;
  align-items: center;
  gap: 10px;
}

.promocion__curso-icono {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border-radius: var(--radio-sm);
  background: var(--color-superficie-neutra);
  color: var(--color-icono-utilitario);
  flex-shrink: 0;
}

.promocion__curso-titulos {
  display: flex;
  flex-direction: column;
}

.promocion__curso-nombre {
  display: block;
  font-size: var(--fuente-secundario);
  font-weight: 600;
  color: var(--color-texto);
}

.promocion__curso-resumen {
  display: block;
  font-size: var(--fuente-pequeno);
  color: var(--color-texto-secundario);
  margin-top: 1px;
}

.promocion__curso-estado-grupo {
  display: flex;
  align-items: center;
  gap: 8px;
}

.promocion__badge-curso {
  padding: 2px 7px;
  border-radius: var(--radio-pill);
  font-size: var(--fuente-pequeno);
  font-weight: 600;
}

.promocion__badge-curso--atencion {
  background: var(--color-advertencia-15);
  color: var(--color-advertencia-texto);
}

.promocion__badge-curso--ok {
  background: var(--color-exito-8);
  color: var(--color-exito);
}

.promocion__badge-curso--exonerado {
  background: #f1f5f9;
  color: #475569;
  border: 1px solid #e2e8f0;
}

.promocion__curso-chevron {
  color: var(--color-deshabilitado-texto);
}

/* Cuerpo de Competencias */
.promocion__curso-cuerpo {
  padding: 6px 12px 10px 12px;
  border-top: 1px solid var(--color-superficie-neutra);
  display: flex;
  flex-direction: column;
  gap: 6px;
  background: var(--color-fondo);
}

.promocion__competencia-fila {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  padding: 5px 0;
  border-bottom: 1px solid var(--color-superficie-neutra);
}

.promocion__competencia-fila:last-child {
  border-bottom: none;
}

.promocion__competencia-nombre {
  font-size: var(--fuente-pequeno);
  color: var(--color-texto);
  line-height: 1.35;
  flex: 1;
}

.promocion__competencia-pill-wrapper {
  flex-shrink: 0;
}

/* Pills de Nivel y FALTA */
.promocion__pill-nivel {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 2px 10px;
  border-radius: var(--radio-pill);
  font-size: var(--fuente-pequeno);
  font-weight: 700;
  white-space: nowrap;
}

.promocion__pill-nivel--falta {
  background: var(--color-error-15);
  color: var(--color-error);
  border: 1px solid var(--color-error-35);
}

.promocion__pill-nivel--a {
  background: var(--color-exito-15);
  color: var(--color-exito);
}

.promocion__pill-nivel--b {
  background: var(--color-primario-15);
  color: var(--color-primario);
}

.promocion__pill-nivel--c {
  background: var(--color-error-15);
  color: var(--color-error);
}

.promocion__pill-nivel--ad {
  background: var(--color-info-15);
  color: var(--color-info);
}

.promocion__pill-nivel--exonerado {
  background: #f1f5f9;
  color: #475569;
  border: 1px solid #cbd5e1;
}

/* ==========================================================================
   Sección de Decisión del Director
   ========================================================================== */
.promocion__seccion-decision {
  margin-top: 8px;
}

.promocion__decision-card {
  padding: 16px;
  border-radius: 8px;
  background: #f8fafc;
  border: 1.5px dashed #cbd5e1;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.promocion__decision-info {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.promocion__decision-titulo-fila {
  display: flex;
  align-items: center;
  gap: 6px;
}

.promocion__icono-sparkle {
  color: #1e40af;
}

.promocion__decision-titulo {
  font-size: 13.5px;
  font-weight: 700;
  color: #0f172a;
  margin: 0;
}

.promocion__decision-subtitulo {
  margin: 0;
  font-size: 12px;
  color: #475569;
  line-height: 1.45;
}

.promocion__decision-estado--PROMOVIDO {
  color: #15803d;
}

.promocion__decision-estado--NO_PROMOVIDO {
  color: #b91c1c;
}

.promocion__decision-estado--PERMANECE {
  color: #b91c1c;
}

.promocion__decision-estado--REQUIERE_RECUPERACION {
  color: #b45309;
}

.promocion__decision-botones {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.promocion__btn-decision {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 8px 14px;
  border-radius: 6px;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  border: 1px solid transparent;
  transition: all 0.15s ease;
}

.promocion__btn-decision:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.promocion__btn-decision--promover {
  background: #166534;
  color: white;
  border-color: #166534;
}

.promocion__btn-decision--promover:hover:not(:disabled) {
  background: #15803d;
}

.promocion__btn-decision--no-promover {
  background: #991b1b;
  color: white;
  border-color: #991b1b;
}

.promocion__btn-decision--no-promover:hover:not(:disabled) {
  background: #b91c1c;
}

.promocion__btn-decision--auto {
  background: white;
  color: #1e3a8a;
  border: 1px solid #93c5fd;
}

.promocion__btn-decision--auto:hover:not(:disabled) {
  background: #eff6ff;
  border-color: #3b82f6;
}

.promocion__bloque-aviso-atencion {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 10px 14px;
  border-radius: 6px;
  background: #fffbeb;
  border: 1px solid #fef08a;
  color: #92400e;
  font-size: 12px;
  line-height: 1.4;
}

.promocion__bloque-aviso-atencion svg {
  flex-shrink: 0;
  margin-top: 1px;
}

/* Pie de Ficha */
.promocion__ficha-pie {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-top: 12px;
  border-top: 1px solid var(--color-superficie-neutra);
  font-size: var(--fuente-pequeno);
  color: var(--color-deshabilitado-texto);
}

.promocion__pie-estado {
  font-weight: 600;
}

.promocion__pie-estado--completo {
  color: var(--color-exito);
}

.promocion__pie-estado--pendiente {
  color: var(--color-advertencia-texto);
}

/* ==========================================================================
   Responsive
   ========================================================================= */
@media (max-width: 1100px) {
  .promocion__cuerpo-grid {
    grid-template-columns: 1fr;
  }

  .promocion__filtros-fila {
    grid-template-columns: repeat(2, 1fr);
  }

  .promocion__kpi-grid {
    grid-template-columns: repeat(2, 1fr);
  }
}

@media (max-width: 650px) {
  .promocion__filtros-fila {
    grid-template-columns: 1fr;
  }

  .promocion__kpi-grid {
    grid-template-columns: 1fr;
  }
}
</style>
