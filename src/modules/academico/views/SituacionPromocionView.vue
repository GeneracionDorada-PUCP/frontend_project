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
  Printer,
  Search,
  Users,
  X,
  XCircle,
} from '@lucide/vue';
import PageHeader from '@/shared/components/layout/PageHeader.vue';
import BaseBoton from '@/shared/components/forms/BaseBoton.vue';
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

// Paginación
const paginaActual = ref(1);
const elementosPorPagina = 5;

const etiquetas: Record<SituacionPromocion, string> = {
  PROMOVIDO: 'Promovido',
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
  if (!gradoFiltro.value) {return store.secciones;}
  return store.secciones.filter((s) => s.grado.nombre === gradoFiltro.value);
});

// Estadísticas para las tarjetas superiores (KPI)
const totalEstudiantes = computed(() => store.nomina.length);

const kpis = computed(() => {
  const total = totalEstudiantes.value || 1;
  const promovidos = store.nomina.filter((f) => f.situacion === 'PROMOVIDO').length;
  const recuperacion = store.nomina.filter((f) => f.situacion === 'REQUIERE_RECUPERACION').length;
  const permanece = store.nomina.filter((f) => f.situacion === 'PERMANECE').length;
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
    if (gradoFiltro.value && fila.grado !== gradoFiltro.value) {return false;}
    if (filtroRapido.value === 'RECUPERACION' && fila.situacion !== 'REQUIERE_RECUPERACION') {return false;}
    if (filtroRapido.value === 'PERMANENCIA' && fila.situacion !== 'PERMANECE') {return false;}
    if (filtroRapido.value === 'PENDIENTES' && fila.situacion !== 'PENDIENTE_VALIDACION') {return false;}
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
  if (!anioId.value) {return;}
  await store.cargarNomina(anioId.value, seccionId.value || undefined, busqueda.value || undefined);
  paginaActual.value = 1;
  // Mantener el seleccionado si sigue existiendo en la nueva lista, o seleccionar el primero
  const sigueExiste = store.nomina.find((f) => f.matriculaId === seleccion.value?.matriculaId);
  seleccion.value = sigueExiste ?? store.nomina[0] ?? null;
  inicializarAcordeones();
}

function inicializarAcordeones() {
  // Los droppers inician colapsados/reducidos para no expandir excesivamente el panel
  areasAbiertas.value = {};
}

function toggleArea(areaId: string) {
  areasAbiertas.value[areaId] = !areasAbiertas.value[areaId];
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

watch(seleccion, () => {
  inicializarAcordeones();
});

onMounted(async () => {
  await store.cargarAnios();
  anioId.value = store.anios[0]?.id ?? '';
});

// Iconos temáticos según el área curricular
function iconoArea(nombre: string) {
  const norm = nombre.toLowerCase();
  if (norm.includes('matem')) {return Calculator;}
  if (norm.includes('ciencia') || norm.includes('tecnolog')) {return Atom;}
  if (norm.includes('social') || norm.includes('historia')) {return Globe;}
  if (norm.includes('personal') || norm.includes('ciudadan') || norm.includes('cívic')) {return Users;}
  if (norm.includes('arte') || norm.includes('cultura')) {return Palette;}
  if (norm.includes('física') || norm.includes('deporte')) {return Activity;}
  return BookOpen;
}

// Resumen textual de competencias para el header de cada curso
function resumenCompetencias(area: AreaPromocion): string {
  const total = area.competencias.length;
  const faltas = area.competencias.filter((c) => c.nivel === 'FALTA').length;
  if (faltas > 0) {
    return `${total} competencias (${faltas} falta${faltas > 1 ? 's' : ''})`;
  }
  const conteo: Record<string, number> = {};
  for (const comp of area.competencias) {
    if (comp.nivel && comp.nivel !== 'FALTA') {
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
    return 'El estudiante cumple satisfactoriamente las condiciones de promoción para el grado correspondiente.';
  }
  if (situacion === 'REQUIERE_RECUPERACION') {
    const areasAtencion = estudiante.detalle.areas
      .filter((a) => a.requiereAtencion)
      .map((a) => a.area);
    if (areasAtencion.length > 0) {
      return `El estudiante no cumple todavía las condiciones de promoción. Presenta resultados que requieren atención en ${areasAtencion.join(' y ')}.`;
    }
    return 'El estudiante no cumple todavía las condiciones de promoción y requiere participar en el programa de recuperación pedagógica.';
  }
  if (situacion === 'PERMANECE') {
    return 'El estudiante no alcanza los requerimientos mínimos de aprobación y permanece en el mismo grado escolar.';
  }
  return 'Faltan resultados anuales por consolidar para determinar la situación académica del estudiante.';
}

// Cantidad de áreas que requieren atención
const areasRequierenAtencion = computed(() => {
  if (!seleccion.value?.detalle?.areas) {return 0;}
  return seleccion.value.detalle.areas.filter((a) => a.requiereAtencion).length;
});

// Formateo de fecha para el pie de ficha
const fechaCalculoFormateada = computed(() => {
  if (!seleccion.value?.fechaCalculo) {return '15/12/2026';}
  try {
    const d = new Date(seleccion.value.fechaCalculo);
    return d.toLocaleDateString('es-PE', { day: '2-digit', month: '2-digit', year: 'numeric' });
  } catch {
    return '15/12/2026';
  }
});

async function imprimir() {
  if (!seleccion.value) {return;}
  const ficha = document.getElementById('ficha-promocion');
  if (!ficha) {return;}
  const { default: html2pdf } = await import('html2pdf.js');
  await html2pdf()
    .set({
      margin: 10,
      filename: `situacion-academica-${seleccion.value.estudiante.codigo}.pdf`,
      html2canvas: { scale: 2, useCORS: true },
      jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
    })
    .from(ficha)
    .save();
}
</script>

<template>
  <section class="academico-pagina promocion">
    <!-- Header de la página -->
    <PageHeader
      titulo="Situación académica y promoción"
      subtitulo="Consulta los resultados anuales y la situación académica de los estudiantes"
      :migas="[{ etiqueta: 'Académico' }, { etiqueta: 'Situación académica y promoción' }]"
    />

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
          <input
            v-model="busqueda"
            aria-label="Buscar estudiante"
            placeholder="Buscar por estudiante, apellido o código"
            @keyup.enter="consultar"
          />
        </div>
      </div>

      <!-- Fila inferior de contador -->
      <div class="promocion__subfiltros-fila">
        <div class="promocion__total-label">
          {{ totalEstudiantes }} estudiantes en nómina activa
        </div>
      </div>
    </div>

    <!-- Tarjetas de Resumen KPI -->
    <div class="promocion__kpi-grid">
      <!-- Promovidos -->
      <article
        class="promocion__kpi-card"
        :class="{ 'promocion__kpi-card--seleccionado': filtroRapido === 'TODOS' }"
        @click="cambiarFiltroRapido('TODOS')"
      >
        <div class="promocion__kpi-icono promocion__kpi-icono--promovido">
          <Check :size="18" :stroke-width="3" />
        </div>
        <div class="promocion__kpi-info">
          <span class="promocion__kpi-label">PROMOVIDOS</span>
          <strong class="promocion__kpi-valor">
            {{ kpis.promovidos.cantidad }}
            <span class="promocion__kpi-porcentaje">({{ kpis.promovidos.porcentaje }}%)</span>
          </strong>
        </div>
        <ChevronRight :size="18" class="promocion__kpi-flecha" />
      </article>

      <!-- Requieren recuperación -->
      <article
        class="promocion__kpi-card promocion__kpi-card--alerta"
        :class="{ 'promocion__kpi-card--seleccionado': filtroRapido === 'RECUPERACION' }"
        @click="cambiarFiltroRapido('RECUPERACION')"
      >
        <div class="promocion__kpi-icono promocion__kpi-icono--recuperacion">
          <AlertCircle :size="18" />
        </div>
        <div class="promocion__kpi-info">
          <span class="promocion__kpi-label">REQUIEREN RECUPERACIÓN</span>
          <strong class="promocion__kpi-valor">
            {{ kpis.recuperacion.cantidad }}
            <span class="promocion__kpi-porcentaje">({{ kpis.recuperacion.porcentaje }}%)</span>
          </strong>
        </div>
        <ChevronRight :size="18" class="promocion__kpi-flecha" />
      </article>

      <!-- Permanecen en el grado -->
      <article
        class="promocion__kpi-card"
        :class="{ 'promocion__kpi-card--seleccionado': filtroRapido === 'PERMANENCIA' }"
        @click="cambiarFiltroRapido('PERMANENCIA')"
      >
        <div class="promocion__kpi-icono promocion__kpi-icono--permanece">
          <XCircle :size="18" />
        </div>
        <div class="promocion__kpi-info">
          <span class="promocion__kpi-label">PERMANECEN EN EL GRADO</span>
          <strong class="promocion__kpi-valor">
            {{ kpis.permanece.cantidad }}
            <span class="promocion__kpi-porcentaje">({{ kpis.permanece.porcentaje }}%)</span>
          </strong>
        </div>
        <ChevronRight :size="18" class="promocion__kpi-flecha" />
      </article>

      <!-- Pendientes de validación -->
      <article
        class="promocion__kpi-card"
        :class="{ 'promocion__kpi-card--seleccionado': filtroRapido === 'PENDIENTES' }"
        @click="cambiarFiltroRapido('PENDIENTES')"
      >
        <div class="promocion__kpi-icono promocion__kpi-icono--pendiente">
          <FileText :size="18" />
        </div>
        <div class="promocion__kpi-info">
          <span class="promocion__kpi-label">PENDIENTES DE VALIDACIÓN</span>
          <strong class="promocion__kpi-valor">
            {{ kpis.pendientes.cantidad }}
            <span class="promocion__kpi-porcentaje">({{ kpis.pendientes.porcentaje }}%)</span>
          </strong>
        </div>
        <ChevronRight :size="18" class="promocion__kpi-flecha" />
      </article>
    </div>

    <!-- Contenido Principal: Nómina a la izquierda, Detalle a la derecha -->
    <div class="promocion__cuerpo-grid">
      <!-- PANEL IZQUIERDO: Nómina de Matrícula -->
      <div class="academico-panel promocion__panel-nomina">
        <div class="promocion__nomina-header">
          <div class="promocion__nomina-titulo-grupo">
            <h2>Nómina de matricula</h2>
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

        <p v-if="store.cargando" class="promocion__cargando-texto">
          Determinando situaciones académicas…
        </p>

        <div v-else class="promocion__tabla-wrapper">
          <table class="promocion__tabla">
            <thead>
              <tr>
                <th>ESTUDIANTE</th>
                <th>CÓDIGO MATRÍCULA</th>
                <th>SITUACIÓN ACADÉMICA</th>
                <th>ESTADO CÁLCULO</th>
                <th class="promocion__th-accion">ACCIÓN</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="fila in nominaPaginada"
                :key="fila.matriculaId"
                :class="{ 'promocion__fila--seleccionada': fila.matriculaId === seleccion?.matriculaId }"
                @click="seleccion = fila"
              >
                <!-- Estudiante -->
                <td>
                  <strong class="promocion__estudiante-nombre">{{ fila.estudiante.nombre }}</strong>
                  <small class="promocion__estudiante-grado">{{ fila.grado }} - {{ fila.seccion }}</small>
                </td>

                <!-- Código -->
                <td class="promocion__codigo-celda">{{ fila.estudiante.codigo }}</td>

                <!-- Situación -->
                <td>
                  <span :class="['promocion__badge-situacion', `promocion__badge-situacion--${fila.situacion}`]">
                    <span class="promocion__badge-dot"></span>
                    {{ etiquetas[fila.situacion] }}
                  </span>
                </td>

                <!-- Estado Cálculo -->
                <td>
                  <span v-if="fila.situacion !== 'PENDIENTE_VALIDACION'" class="promocion__estado-calculo promocion__estado-calculo--completo">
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
                    v-if="fila.matriculaId === seleccion?.matriculaId"
                    type="button"
                    class="promocion__btn-seleccionado"
                  >
                    Seleccionado →
                  </button>
                  <button
                    v-else
                    type="button"
                    class="promocion__btn-ver-detalle"
                    @click.stop="seleccion = fila"
                  >
                    Ver detalle >
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <!-- Paginación -->
        <div class="promocion__paginacion">
          <span class="promocion__paginacion-resumen">
            Mostrando {{ nominaPaginada.length }} de {{ nominaFiltrada.length }} estudiantes
          </span>
          <div class="promocion__paginacion-controles">
            <button
              type="button"
              class="promocion__pag-btn"
              :disabled="paginaActual <= 1"
              @click="paginaActual--"
            >
              Anterior
            </button>
            <button
              v-for="pag in totalPaginas"
              :key="pag"
              type="button"
              :class="['promocion__pag-btn', 'promocion__pag-num', { 'promocion__pag-btn--activo': pag === paginaActual }]"
              @click="paginaActual = pag"
            >
              {{ pag }}
            </button>
            <button
              type="button"
              class="promocion__pag-btn"
              :disabled="paginaActual >= totalPaginas"
              @click="paginaActual++"
            >
              Siguiente
            </button>
          </div>
        </div>
      </div>

      <!-- PANEL DERECHO: Detalle de Situación Académica -->
      <aside v-if="seleccion" id="ficha-promocion" class="academico-panel promocion__panel-detalle">
        <!-- Barra superior del detalle -->
        <div class="promocion__detalle-topbar">
          <div class="promocion__detalle-topbar-titulo">
            <span class="promocion__icono-detalle">
              <FileText :size="16" />
            </span>
            <h3>Detalle de situación académica</h3>
          </div>
          <div class="promocion__detalle-topbar-acciones" data-html2canvas-ignore>
            <BaseBoton
              variante="secundario"
              tamano="sm"
              class="promocion__btn-imprimir"
              :icono="Printer"
              @click="imprimir"
            >
              Imprimir ficha
            </BaseBoton>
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
          <RouterLink
            v-if="seleccion.situacion === 'PROMOVIDO' || seleccion.situacion === 'PERMANECE'"
            class="promocion__enlace-continuidad"
            data-html2canvas-ignore
            :to="{
              name: 'admin-matricula',
              query: { buscar: seleccion.estudiante.codigo, anio: String(seleccion.anio + 1) },
            }"
          >
            Gestionar matrícula por continuidad →
          </RouterLink>
        </div>

        <!-- Sección de Resultados Anuales por Área -->
        <div class="promocion__seccion-areas">
          <div class="promocion__areas-header">
            <span class="promocion__areas-titulo">RESULTADOS ANUALES POR ÁREA</span>
            <span
              v-if="areasRequierenAtencion > 0"
              class="promocion__badge-atencion promocion__badge-atencion--alerta"
            >
              {{ areasRequierenAtencion }} requieren atención
            </span>
            <span v-else class="promocion__badge-atencion promocion__badge-atencion--ok">
              Sin observaciones
            </span>
          </div>

          <!-- Acordeones/Droppers de cada Curso / Área Curricular -->
          <div class="promocion__lista-areas">
            <div
              v-for="area in seleccion.detalle.areas"
              :key="area.areaId"
              class="promocion__acordeon-curso"
            >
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
                    v-if="area.requiereAtencion"
                    class="promocion__badge-curso promocion__badge-curso--atencion"
                  >
                    Requiere atención
                  </span>
                  <span
                    v-else
                    class="promocion__badge-curso promocion__badge-curso--ok"
                  >
                    Sin observaciones
                  </span>
                  <component
                    :is="areasAbiertas[area.areaId] ? ChevronUp : ChevronDown"
                    :size="16"
                    class="promocion__curso-chevron"
                  />
                </div>
              </div>

              <!-- Lista de Competencias del Curso (cuando está desplegado) -->
              <div v-if="areasAbiertas[area.areaId]" class="promocion__curso-cuerpo">
                <div
                  v-for="competencia in area.competencias"
                  :key="competencia.competenciaId"
                  class="promocion__competencia-fila"
                >
                  <span class="promocion__competencia-nombre">
                    {{ competencia.competencia }}
                  </span>

                  <!-- BADGE / PILL de Nivel (o FALTA si no tiene nota) -->
                  <div class="promocion__competencia-pill-wrapper">
                    <span
                      v-if="!competencia.nivel || competencia.nivel === 'FALTA'"
                      class="promocion__pill-nivel promocion__pill-nivel--falta"
                    >
                      FALTA
                    </span>
                    <span
                      v-else-if="competencia.nivel === 'A'"
                      class="promocion__pill-nivel promocion__pill-nivel--a"
                    >
                      Nivel A
                    </span>
                    <span
                      v-else-if="competencia.nivel === 'B'"
                      class="promocion__pill-nivel promocion__pill-nivel--b"
                    >
                      Nivel B
                    </span>
                    <span
                      v-else-if="competencia.nivel === 'C'"
                      class="promocion__pill-nivel promocion__pill-nivel--c"
                    >
                      Nivel C
                    </span>
                    <span
                      v-else-if="competencia.nivel === 'AD'"
                      class="promocion__pill-nivel promocion__pill-nivel--ad"
                    >
                      Nivel AD
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- Pie de página de la Ficha -->
        <div class="promocion__ficha-pie">
          <span class="promocion__ficha-pie-datos">
            Fecha de cálculo: {{ fechaCalculoFormateada }} · Estado cálculo:
            <strong :class="['promocion__pie-estado', seleccion.situacion !== 'PENDIENTE_VALIDACION' ? 'promocion__pie-estado--completo' : 'promocion__pie-estado--pendiente']">
              {{ seleccion.situacion !== 'PENDIENTE_VALIDACION' ? 'Completo' : 'Pendiente' }}
            </strong>
          </span>
        </div>
      </aside>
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
  background: var(--color-superficie);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio-sm);
  font-size: var(--fuente-secundario);
  color: var(--color-texto);
  cursor: pointer;
}

.promocion__select:focus {
  outline: none;
  border-color: var(--color-primario);
}

.promocion__buscador {
  display: flex;
  align-items: center;
  gap: 8px;
  height: 40px;
  padding: 0 12px;
  background: var(--color-superficie);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio-sm);
}

.promocion__buscador:focus-within {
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
  gap: 14px;
}

.promocion__kpi-card {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 14px 18px;
  background: var(--color-superficie);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio-md);
  cursor: pointer;
  transition: transform 0.15s ease, box-shadow 0.15s ease, border-color 0.15s ease;
}

.promocion__kpi-card:hover {
  transform: translateY(-1px);
  box-shadow: var(--sombra-sm);
}

.promocion__kpi-card--alerta {
  border-color: var(--color-advertencia-35);
}

.promocion__kpi-card--seleccionado {
  box-shadow: 0 0 0 2px var(--color-primario);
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
  padding: 20px;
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
  padding: 20px;
  display: flex;
  flex-direction: column;
  gap: 14px;
  border: 1px solid var(--color-borde);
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
