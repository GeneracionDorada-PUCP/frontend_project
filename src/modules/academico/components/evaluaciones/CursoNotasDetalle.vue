<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import BaseLoader from '@/shared/components/feedback/BaseLoader.vue';
import {
  ArrowLeft,
  BookOpen,
  BookOpenCheck,
  Calculator,
  Calendar,
  ClipboardList,
  FileText,
  Info,
  ShieldCheck,
  Users,
} from '@lucide/vue';

import BaseAlerta from '@/shared/components/feedback/BaseAlerta.vue';
import BaseBoton from '@/shared/components/forms/BaseBoton.vue';
import { useErrorApi } from '@/shared/composables/useErrorApi';
import { evaluacionesNotasService } from '../../services/evaluacionesNotasService';
import { finalizacionCursoService } from '../../services/finalizacionCursoService';
import type { PeriodoAcademicoApiDto } from '../../types/EntregablesApi';
import type {
  CoberturaCurso,
  HojaCursoNotas,
  ResumenCursoNotas,
} from '../../types/EvaluacionesNotas';
import type { ValidacionFinalizacion } from '../../types/FinalizacionCurso';
import { conteo, etiquetaPeriodo, porcentajePeso } from '../../utils/periodosEtiquetas';
import LibretaConsulta from '../libreta/LibretaConsulta.vue';
import ArbolEntregablesNotas from './ArbolEntregablesNotas.vue';
import CoberturaCompetenciasPanel from './CoberturaCompetenciasPanel.vue';
import ConfirmarCierreCursoModal from './ConfirmarCierreCursoModal.vue';
import ConsolidacionCompetenciasColegiada from './ConsolidacionCompetenciasColegiada.vue';
import ModalCalculoPadre from './ModalCalculoPadre.vue';
import ModalCalculoCurso from './ModalCalculoCurso.vue';
import ModalRevisionContenidos from './ModalRevisionContenidos.vue';
import RegistroNotasEntregable from './RegistroNotasEntregable.vue';
import type { ItemArbolEntregable } from '../../types/CalculoPadre';
import { competenciasDeHoja, etiquetaCompetencias } from '../../utils/competenciasEntregable';

interface Props {
  /** Curso con el que se entra; el bimestre puede cambiarse dentro de la pantalla. */
  cursoInicial: ResumenCursoNotas;
  periodos: PeriodoAcademicoApiDto[];
  anioActivo: boolean;
  pestanaInicial?: 'registro' | 'competencias' | 'libreta';
}

const props = defineProps<Props>();
const emit = defineEmits<{ volver: [] }>();

const { mensaje, tipoAlerta, manejarError, limpiarError } = useErrorApi();
const periodoId = ref(props.cursoInicial.periodoAcademicoId);
const curso = ref<ResumenCursoNotas>(props.cursoInicial);
const hojas = ref<HojaCursoNotas[]>([]);
const cobertura = ref<CoberturaCurso | null>(null);
const pestana = ref<'registro' | 'competencias' | 'libreta'>(props.pestanaInicial ?? 'registro');
const hojaAbierta = ref('');
const cargando = ref(false);
let version = 0;

// Estado de modales AC-H16
const modalCalculoAbierto = ref(false);
const modalCalculoCursoAbierto = ref(false);
const padreSeleccionado = ref<{
  id: string;
  titulo: string;
  descripcion?: string | null;
  peso: number;
  competenciaNombre?: string | null;
  nivel: number;
} | null>(null);
const hijosDelPadreSeleccionado = ref<HojaCursoNotas[]>([]);

const modalRevisionAbierto = ref(false);
const modalConfirmarCierreAbierto = ref(false);
const finalizandoCierre = ref(false);
const validacionCierre = ref<ValidacionFinalizacion | null>(null);

function handleAbrirCalculoPadre(
  padre: {
    id: string;
    titulo: string;
    peso: number;
    competenciaNombre?: string | null;
    nivel: number;
  },
  hijosHijas: HojaCursoNotas[],
): void {
  padreSeleccionado.value = padre;
  hijosDelPadreSeleccionado.value = hijosHijas;
  modalCalculoAbierto.value = true;
}

async function handleAbrirConfirmacionCierre(): Promise<void> {
  modalRevisionAbierto.value = false;
  try {
    const res = await finalizacionCursoService.verificar(
      curso.value.asignacionCursoId,
      periodoId.value,
    );
    validacionCierre.value = res.validacion;
  } catch {
    validacionCierre.value = null;
  }
  modalConfirmarCierreAbierto.value = true;
}

async function handleConfirmarFinalizacion(): Promise<void> {
  if (finalizandoCierre.value) {
    return;
  }
  finalizandoCierre.value = true;
  limpiarError();
  try {
    await finalizacionCursoService.finalizar(curso.value.asignacionCursoId, periodoId.value);
    modalConfirmarCierreAbierto.value = false;
    await cargar();
  } catch (err) {
    manejarError(err);
  } finally {
    finalizandoCierre.value = false;
  }
}

const periodo = computed(() => props.periodos.find((item) => item.id === periodoId.value));
const nombrePeriodo = computed(() =>
  etiquetaPeriodo(periodo.value?.orden ?? 1, props.periodos.length),
);
const cursoEditable = computed(
  () =>
    props.anioActivo &&
    curso.value.periodoEstado === 'ABIERTO' &&
    curso.value.estadoFinalizacion !== 'FINALIZADO',
);
const estadoTexto = computed(() => {
  if (curso.value.estadoFinalizacion === 'FINALIZADO') {
    return 'Curso cerrado';
  }
  if (curso.value.periodoEstado === 'ABIERTO') {
    return 'En curso (actual)';
  }
  if (curso.value.periodoEstado === 'CERRADO') {
    return 'Periodo cerrado';
  }
  return 'Por abrir';
});
const estadoClase = computed(() => {
  if (curso.value.estadoFinalizacion === 'FINALIZADO' || curso.value.periodoEstado === 'CERRADO') {
    return 'cerrado';
  }
  if (curso.value.periodoEstado === 'ABIERTO') {
    return 'en-curso';
  }
  return 'por-abrir';
});
const aviso = computed(() => {
  if (curso.value.periodoEstado === 'POR_ABRIR') {
    return 'Este periodo académico está por abrir. Puedes revisar sus entregables; el registro de notas se habilitará cuando esté abierto.';
  }
  if (!props.anioActivo) {
    return 'El año escolar no está activo. Solo se permite consultar.';
  }
  return null;
});

/**
 * Árbol jerárquico de entregables del bimestre.
 * Los padres de Nivel 1 y las hojas raíz independientes se estructuran directamente en la raíz del curso,
 * calculando su ponderación normalizada respecto al total del curso (sin agrupadores ficticios).
 */
const itemsArbol = computed<ItemArbolEntregable[]>(() => {
  const mapaPadres = new Map<string, ItemArbolEntregable>();
  const lista: ItemArbolEntregable[] = [];

  for (const hoja of hojas.value) {
    if (hoja.unidad) {
      const padreId = hoja.unidad.id;
      let padre = mapaPadres.get(padreId);
      if (!padre) {
        padre = {
          tipo: 'PADRE',
          id: padreId,
          titulo: hoja.unidad.titulo,
          peso: hoja.unidad.pesoComponente,
          pesoCursoPorcentaje: 0,
          // Si la competencia es de cada hoja, el padre (por ejemplo «Prácticas») no tiene una propia
          competenciaNombre:
            hoja.competenciaPropia === true ? null : (etiquetaCompetencias(hoja)?.nombre ?? null),
          competencias: hoja.competenciaPropia === true ? [] : competenciasDeHoja(hoja),
          hijos: [],
          total: 0,
          calificados: 0,
          porcentaje: 0,
        };
        mapaPadres.set(padreId, padre);
        lista.push(padre);
      }
      padre.hijos!.push(hoja);
      padre.total += hoja.total;
      padre.calificados += hoja.calificados;
      padre.porcentaje = padre.total ? Math.floor((padre.calificados * 100) / padre.total) : 0;
      if (!padre.competenciaNombre && hoja.competencia && hoja.competenciaPropia !== true) {
        padre.competenciaNombre = etiquetaCompetencias(hoja)?.nombre ?? null;
        padre.competencias = competenciasDeHoja(hoja);
      }
    } else {
      lista.push({
        tipo: 'HOJA_RAIZ',
        id: hoja.id,
        titulo: hoja.titulo,
        descripcion: hoja.descripcion,
        peso: hoja.pesoComponente,
        pesoCursoPorcentaje: 0,
        competenciaNombre: etiquetaCompetencias(hoja)?.nombre ?? null,
        competencias: competenciasDeHoja(hoja),
        total: hoja.total,
        calificados: hoja.calificados,
        porcentaje: hoja.total ? Math.floor((hoja.calificados * 100) / hoja.total) : 0,
        hoja,
      });
    }
  }

  // Normalizar ponderaciones de todos los elementos de Nivel 1 respecto a la suma del curso
  const pesosRaiz = lista.map((item) => item.peso);
  for (const item of lista) {
    item.pesoCursoPorcentaje = porcentajePeso(item.peso, pesosRaiz);
  }

  return lista;
});

async function cargar(): Promise<void> {
  const actual = ++version;
  cargando.value = true;
  limpiarError();
  try {
    const [resumenes, listaHojas, reporte] = await Promise.all([
      evaluacionesNotasService.resumirCursos(curso.value.anioEscolarId, periodoId.value),
      evaluacionesNotasService.listarHojas(curso.value.asignacionCursoId, periodoId.value),
      evaluacionesNotasService
        .consultarCobertura(curso.value.asignacionCursoId, periodoId.value)
        .catch(() => null),
    ]);
    if (actual !== version) {
      return;
    }
    curso.value =
      resumenes.find((item) => item.asignacionCursoId === curso.value.asignacionCursoId) ??
      curso.value;
    hojas.value = listaHojas;
    cobertura.value = reporte;
  } catch (error) {
    if (actual === version) {
      manejarError(error);
    }
  } finally {
    if (actual === version) {
      cargando.value = false;
    }
  }
}

watch(
  periodoId,
  () => {
    hojaAbierta.value = '';
    void cargar();
  },
  { immediate: true },
);
</script>

<template>
  <div class="curso">
    <RegistroNotasEntregable
      v-if="hojaAbierta"
      v-model:hoja-id="hojaAbierta"
      :hojas="hojas"
      :curso-editable="cursoEditable"
      @volver="hojaAbierta = ''"
      @guardado="cargar"
    />

    <template v-else>
      <div class="curso__barra">
        <BaseBoton
          variante="texto"
          :icono="ArrowLeft"
          @click="emit('volver')"
        >
          Volver a mis cursos
        </BaseBoton>
      </div>

      <header class="curso__banner academico-panel">
        <div class="curso__banner-info">
          <h2>{{ curso.curso }} — {{ curso.grado }} {{ curso.seccion }}</h2>
          <p class="curso__banner-meta">
            <span
              >Docente a cargo: <strong>{{ curso.docente }}</strong></span
            >
            <span v-if="curso.areaCurricular">
              Área curricular: <strong>{{ curso.areaCurricular }}</strong>
            </span>
          </p>
        </div>

        <div
          class="curso__contexto curso__periodo-indicador"
          :class="`curso__periodo-indicador--${estadoClase}`"
          role="status"
        >
          <span class="curso__periodo-subtitulo">Estás viendo el</span>
          <strong class="curso__periodo-nombre">{{ nombrePeriodo }} · {{ curso.anio }}</strong>
          <span class="curso__periodo-insignia">
            <span class="curso__periodo-punto" aria-hidden="true" />
            {{ estadoTexto }}
          </span>
        </div>
      </header>

      <nav class="curso__pestanas" role="tablist" aria-label="Secciones del curso">
        <button
          type="button"
          role="tab"
          :aria-selected="pestana === 'registro'"
          :class="['curso__pestana', { 'curso__pestana--activa': pestana === 'registro' }]"
          @click="pestana = 'registro'"
        >
          <ClipboardList :size="18" aria-hidden="true" />
          Registrar notas ({{ hojas.length }})
        </button>
        <button
          type="button"
          role="tab"
          :aria-selected="pestana === 'competencias'"
          :class="['curso__pestana', { 'curso__pestana--activa': pestana === 'competencias' }]"
          @click="pestana = 'competencias'"
        >
          <BookOpenCheck :size="18" aria-hidden="true" />
          Competencias
        </button>
        <button
          type="button"
          role="tab"
          :aria-selected="pestana === 'libreta'"
          :class="['curso__pestana', { 'curso__pestana--activa': pestana === 'libreta' }]"
          @click="pestana = 'libreta'"
        >
          <BookOpen :size="18" aria-hidden="true" />
          Libreta
        </button>
      </nav>

      <BaseAlerta v-if="mensaje" :tipo="tipoAlerta">{{ mensaje }}</BaseAlerta>

      <template v-if="pestana === 'registro'">
        <BaseAlerta v-if="aviso" tipo="info">{{ aviso }}</BaseAlerta>

        <dl class="curso__indicadores">
          <div>
            <dt>Curso y sección</dt>
            <dd>
              <BookOpen :size="18" aria-hidden="true" />
              {{ curso.curso }} ({{ curso.grado }} {{ curso.seccion }})
            </dd>
          </div>
          <div>
            <dt>Periodo</dt>
            <dd>
              <Calendar :size="18" aria-hidden="true" />
              {{ nombrePeriodo }} · {{ curso.anio }}
            </dd>
          </div>
          <div>
            <dt>Entregables para calificar</dt>
            <dd>
              <FileText :size="18" aria-hidden="true" />
              {{ conteo(curso.entregablesHoja, 'entregable') }}
            </dd>
          </div>
          <div>
            <dt>Estudiantes matriculados</dt>
            <dd>
              <Users :size="18" aria-hidden="true" />
              {{ conteo(curso.estudiantes, 'estudiante') }}
            </dd>
          </div>
        </dl>

        <CoberturaCompetenciasPanel v-if="cobertura" :cobertura="cobertura" />

        <section class="curso__entregables" aria-labelledby="titulo-entregables">
          <header class="curso__entregables-cabecera">
            <div class="curso__entregables-titulos">
              <h3 id="titulo-entregables">Árbol de Entregables del Bimestre</h3>
              <p>Estructura jerárquica de instrumentos, ponderaciones y avance de calificaciones.</p>
            </div>
            <div class="curso__entregables-acciones">
              <BaseBoton
                variante="secundario"
                :icono="Calculator"
                @click="modalCalculoCursoAbierto = true"
              >
                Ver cálculo del curso
              </BaseBoton>
              <BaseBoton
                variante="secundario"
                :icono="ShieldCheck"
                @click="modalRevisionAbierto = true"
              >
                Revisar y finalizar contenidos
              </BaseBoton>
            </div>
          </header>

          <BaseLoader
            v-if="cargando && !hojas.length"
            texto="Cargando entregables…"
            tamano="seccion"
          />
          <div v-else-if="!hojas.length" class="curso__vacio">
            Este curso aún no tiene entregables hoja habilitados en este periodo.
          </div>

          <ArbolEntregablesNotas
            v-else
            :items="itemsArbol"
            :hojas="hojas"
            :curso-editable="cursoEditable"
            :total-estudiantes="curso.estudiantes"
            @abrir-hoja="hojaAbierta = $event"
            @ver-calculo-padre="handleAbrirCalculoPadre"
          />
        </section>

        <p class="curso__nota">
          <Info :size="16" aria-hidden="true" />
          <span>
            Los entregables padre organizan los instrumentos del periodo. La nota oficial por
            competencia se consolida en la pestaña de Competencias a partir de las hojas terminales vigentes.
          </span>
        </p>
      </template>

      <div v-else-if="pestana === 'competencias'" class="curso__tab-competencias">
        <ConsolidacionCompetenciasColegiada
          :curso="curso"
          :periodo-id="periodoId"
          :periodo-nombre="nombrePeriodo"
          :cobertura="cobertura"
          :items-arbol="itemsArbol"
          :hojas="hojas"
        />
      </div>

      <LibretaConsulta
        v-else-if="pestana === 'libreta'"
        :anio-escolar-id="curso.anioEscolarId"
        :asignacion-curso-id="curso.asignacionCursoId"
        :periodo-academico-id="periodoId"
      />

      <!-- Modales AC-H16 -->
      <ModalCalculoPadre
        v-model:abierto="modalCalculoAbierto"
        :padre="padreSeleccionado"
        :hijos="hijosDelPadreSeleccionado"
        :asignacion-curso-id="curso.asignacionCursoId"
        :periodo-academico-id="periodoId"
      />

      <ModalCalculoCurso
        v-model:abierto="modalCalculoCursoAbierto"
        :curso="curso"
        :items="itemsArbol"
        :hojas="hojas"
        :periodo-nombre="nombrePeriodo"
      />

      <ModalRevisionContenidos
        v-model:abierto="modalRevisionAbierto"
        :curso="curso"
        :hojas="hojas"
        :periodo-nombre="nombrePeriodo"
        :curso-editable="cursoEditable"
        @ir-a-hoja="hojaAbierta = $event"
        @confirmar-cierre="handleAbrirConfirmacionCierre"
      />

      <ConfirmarCierreCursoModal
        v-model="modalConfirmarCierreAbierto"
        :curso="curso"
        :validacion="validacionCierre"
        :periodo-nombre="nombrePeriodo"
        :finalizando="finalizandoCierre"
        @confirmar="handleConfirmarFinalizacion"
      />
    </template>
  </div>
</template>

<style scoped>
.curso {
  display: grid;
  gap: var(--espaciado-xl);
  min-width: 0;
}
.curso__barra {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espaciado-md);
  align-items: center;
  justify-content: space-between;
}
.curso__volver {
  display: inline-flex;
  gap: var(--espaciado-xs);
  align-items: center;
  padding: 0;
  border: 0;
  background: none;
  color: var(--color-primario);
  font-weight: var(--peso-medio);
  cursor: pointer;
}
.curso__banner {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--espaciado-lg);
}
.curso__banner-info {
  flex: 1 1 320px;
  min-width: 0;
}
.curso__banner h2 {
  margin: 0;
  font-size: var(--fuente-titulo-1);
  font-weight: var(--peso-fuerte);
}
.curso__banner-meta {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espaciado-lg);
  margin: var(--espaciado-xs) 0 0;
  color: var(--color-texto-secundario);
  font-size: var(--fuente-secundario);
}
.curso__banner-meta strong {
  color: var(--color-texto);
}
.curso__periodo-indicador {
  flex: 0 0 auto;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  gap: var(--espaciado-xs);
  padding: var(--espaciado-md) var(--espaciado-xl);
  border-radius: var(--radio-md);
  border: 1px solid var(--color-borde);
  background: var(--color-superficie);
  min-width: 190px;
}
.curso__periodo-subtitulo {
  color: var(--color-texto-secundario);
  font-size: var(--fuente-pequeno);
  font-weight: var(--peso-medio);
}
.curso__periodo-nombre {
  color: var(--color-texto);
  font-size: var(--fuente-titulo-3);
  font-weight: var(--peso-fuerte);
  line-height: 1.2;
}
.curso__periodo-insignia {
  display: inline-flex;
  align-items: center;
  padding: var(--espaciado-xs) var(--espaciado-sm);
  border-radius: var(--radio-pill);
  font-size: var(--fuente-pequeno);
  font-weight: var(--peso-enfasis);
  text-transform: uppercase;
}
.curso__periodo-punto {
  display: none;
}
.curso__periodo-indicador--en-curso {
  border-color: var(--color-primario-35);
  background: var(--color-primario-10);
}
.curso__periodo-indicador--en-curso .curso__periodo-nombre {
  color: var(--color-primario);
}
.curso__periodo-indicador--en-curso .curso__periodo-insignia {
  background: var(--color-primario);
  color: var(--color-texto-inverso);
}
.curso__periodo-indicador--cerrado {
  border-color: var(--color-borde);
  background: var(--color-fondo);
}
.curso__periodo-indicador--cerrado .curso__periodo-nombre {
  color: var(--color-texto);
}
.curso__periodo-indicador--cerrado .curso__periodo-insignia {
  background: var(--estado-inactivo-fondo);
  color: var(--estado-inactivo-texto);
}
.curso__periodo-indicador--por-abrir {
  border-color: var(--color-advertencia-35);
  background: var(--color-advertencia-10);
}
.curso__periodo-indicador--por-abrir .curso__periodo-nombre {
  color: var(--color-advertencia-texto);
}
.curso__periodo-indicador--por-abrir .curso__periodo-insignia {
  background: var(--estado-pendiente-fondo);
  color: var(--estado-pendiente-texto);
}
.curso__pestanas {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espaciado-xl);
  border-bottom: 1px solid var(--color-borde);
}
.curso__pestana {
  display: inline-flex;
  gap: var(--espaciado-sm);
  align-items: center;
  min-height: var(--alto-control);
  padding: var(--espaciado-sm) var(--espaciado-xs);
  border: 0;
  border-bottom: 2px solid transparent;
  background: none;
  color: var(--color-texto-secundario);
  font-size: var(--fuente-secundario);
  font-weight: var(--peso-medio);
  cursor: pointer;
}
.curso__pestana--activa {
  border-bottom-color: var(--color-primario);
  color: var(--color-primario);
  font-weight: var(--peso-enfasis);
}
.curso__indicadores {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
  gap: var(--espaciado-md);
  margin: 0;
}
.curso__indicadores > div {
  padding: var(--espaciado-lg);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio-md);
  background: var(--color-superficie);
}
.curso__indicadores dt {
  color: var(--color-texto-secundario);
  font-size: var(--fuente-pequeno);
  font-weight: var(--peso-enfasis);
}
.curso__indicadores dd {
  display: flex;
  gap: var(--espaciado-sm);
  align-items: center;
  margin: var(--espaciado-xs) 0 0;
  font-weight: var(--peso-enfasis);
}
.curso__indicadores svg {
  flex: none;
  color: var(--color-primario);
}
.curso__entregables {
  display: grid;
  gap: var(--espaciado-lg);
}
.curso__entregables-cabecera {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--espaciado-md);
}
.curso__entregables-titulos h3 {
  margin: 0;
  font-size: var(--fuente-titulo-3);
  font-weight: var(--peso-enfasis);
}
.curso__entregables-titulos p {
  margin: 2px 0 0;
  color: var(--color-texto-secundario);
  font-size: var(--fuente-secundario);
}
.curso__entregables-acciones {
  display: flex;
  align-items: center;
  gap: var(--espaciado-sm);
}
.curso__tab-competencias {
  display: grid;
  gap: var(--espaciado-lg);
}
.curso__vacio {
  padding: var(--espaciado-2xl);
  border: 1px dashed var(--color-borde);
  border-radius: var(--radio-md);
  color: var(--color-texto-secundario);
  text-align: center;
}
.grupo {
  overflow: hidden;
  border: 1px solid var(--color-borde);
  border-radius: var(--radio-md);
  background: var(--color-superficie);
}
.grupo__cabecera {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espaciado-md);
  align-items: center;
  padding: var(--espaciado-lg);
  border-bottom: 1px solid var(--color-borde);
  background: var(--color-fondo);
}
.grupo__icono {
  display: grid;
  place-items: center;
  width: var(--icono-xl);
  height: var(--icono-xl);
  border-radius: var(--radio-sm);
  background: var(--color-primario);
  color: var(--color-texto-inverso);
}
.grupo__titulos {
  flex: 1 1 260px;
  min-width: 0;
}
.grupo__etiquetas {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espaciado-xs);
}
.grupo__etiquetas span {
  padding: 0 var(--espaciado-sm);
  border-radius: var(--radio-xs);
  background: var(--color-superficie-neutra);
  color: var(--color-texto-secundario);
  font-size: var(--fuente-pequeno);
}
.grupo__titulos h4 {
  margin: 2px 0 0;
  font-size: var(--fuente-titulo-3);
  font-weight: var(--peso-fuerte);
}
.grupo__avance {
  flex: 0 1 280px;
  display: grid;
  gap: 2px;
  font-size: var(--fuente-pequeno);
}
.grupo__avance > div:first-child {
  display: flex;
  justify-content: space-between;
  gap: var(--espaciado-sm);
}
.grupo__avance strong {
  color: var(--color-primario);
}
.grupo__avance small {
  color: var(--color-texto-secundario);
  text-align: right;
}
.grupo__barra {
  overflow: hidden;
  height: 6px;
  border-radius: var(--radio-pill);
  background: var(--color-borde);
}
.grupo__barra span {
  display: block;
  height: 100%;
  background: var(--color-primario);
}
.grupo__hojas {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(290px, 1fr));
  gap: var(--espaciado-md);
  padding: var(--espaciado-lg);
}
.curso__resultados {
  border: 1px solid var(--color-borde);
  border-radius: var(--radio-md);
  background: var(--color-superficie);
}
.curso__resultados summary {
  display: flex;
  gap: var(--espaciado-sm);
  align-items: center;
  padding: var(--espaciado-md) var(--espaciado-lg);
  color: var(--color-primario);
  font-weight: var(--peso-enfasis);
  cursor: pointer;
}
.curso__nota {
  display: flex;
  gap: var(--espaciado-sm);
  margin: 0;
  padding: var(--espaciado-md) var(--espaciado-lg);
  border-radius: var(--radio-sm);
  background: var(--color-primario-10);
  color: var(--color-texto-secundario);
  font-size: var(--fuente-secundario);
}
.curso__nota svg {
  flex: none;
  margin-top: 2px;
}
</style>
