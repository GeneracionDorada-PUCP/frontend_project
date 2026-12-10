<script setup lang="ts">
import { computed, ref } from 'vue';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Eye,

  Search,
} from '@lucide/vue';
import BaseBoton from '@/shared/components/forms/BaseBoton.vue';
import type {
  EstudianteConsolidacionCompetencia,
  NivelLogroCNEB,
} from '../../types/ConsolidacionCompetencias';
import {
  formatearCodigoEstudiante,
  formatearFechaDocente,
} from '../../utils/calculoModaCompetencia';
import { formatearNotaRedondeada } from '../../utils/redondeoNota';

interface Props {
  competenciaNombre: string;
  competenciaCodigo: string;
  periodoNombre: string;
  cursosAportantes: string[];
  estudiantes: EstudianteConsolidacionCompetencia[];
  finalizada?: boolean;
  guardando?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  finalizada: false,
  guardando: false,
});

const emit = defineEmits<{
  volver: [];
  abrirDetalle: [estudiante: EstudianteConsolidacionCompetencia];
  actualizarNivel: [
    payload: { matriculaId: string; nivel: NivelLogroCNEB; observacion?: string },
  ];
  guardarCompetencia: [];
}>();

const filtroEstado = ref<string>('TODOS');
const busqueda = ref('');

const nivelesOpciones: NivelLogroCNEB[] = ['AD', 'A', 'B', 'C'];

const resumen = computed(() => {
  const lista = props.estudiantes;
  const total = lista.length;
  const validados = lista.filter((e) => e.estadoValidacion === 'VALIDADO').length;
  const empates = lista.filter((e) => e.estadoValidacion === 'EMPATE_CRITICO').length;
  const pendientes = lista.filter((e) => e.estadoValidacion === 'PENDIENTE').length;
  const exonerados = lista.filter((e) => e.estadoValidacion === 'EXONERADO').length;

  const puedeFinalizar =
    total > 0 && empates === 0 && pendientes === 0 && !props.finalizada;

  return {
    total,
    validados,
    empates,
    pendientes,
    exonerados,
    puedeFinalizar,
  };
});

const estudiantesFiltrados = computed(() => {
  let lista = props.estudiantes;

  if (filtroEstado.value === 'PENDIENTES') {
    lista = lista.filter((e) => e.estadoValidacion === 'PENDIENTE');
  } else if (filtroEstado.value === 'VALIDADOS') {
    lista = lista.filter((e) => e.estadoValidacion === 'VALIDADO');
  } else if (filtroEstado.value === 'EMPATES') {
    lista = lista.filter((e) => e.estadoValidacion === 'EMPATE_CRITICO');
  } else if (filtroEstado.value === 'EXONERADOS') {
    lista = lista.filter((e) => e.estadoValidacion === 'EXONERADO');
  }

  if (busqueda.value.trim()) {
    const q = busqueda.value.toLowerCase().trim();
    lista = lista.filter(
      (e) =>
        e.estudiante.toLowerCase().includes(q) ||
        e.documento.toLowerCase().includes(q),
    );
  }

  return lista;
});

function obtenerIniciales(nombre: string): string {
  const partes = nombre.split(', ');
  if (partes.length === 2 && partes[0] && partes[1]) {
    const ape = partes[0].charAt(0);
    const nom = partes[1].charAt(0);
    return `${ape}${nom}`.toUpperCase();
  }
  return nombre.slice(0, 2).toUpperCase();
}

function handleCambioNivel(est: EstudianteConsolidacionCompetencia, nivel: NivelLogroCNEB): void {
  if (props.finalizada || est.bloqueadoPorPendiente) {
    return;
  }
  emit('actualizarNivel', {
    matriculaId: est.matriculaId,
    nivel,
    observacion: est.observacion,
  });
  emit('abrirDetalle', est);
}
</script>

<template>
  <div class="matriz-comp">
    <!-- Barra superior de navegación y título -->
    <header class="matriz-comp__header">
      <div class="matriz-comp__header-izq">
        <BaseBoton
          variante="texto"
          class="matriz-comp__btn-volver"
          :icono="ArrowLeft"
          @click="emit('volver')"
        >
          Volver a competencias del área
        </BaseBoton>

        <div class="matriz-comp__titulos">
          <div class="matriz-comp__etiqueta-fila">
            <span class="matriz-comp__badge-codigo">{{ competenciaCodigo }}</span>
            <span class="matriz-comp__tag-colegiada">Consolidación Colegiada · {{ periodoNombre }}</span>
          </div>
          <h2 class="matriz-comp__titulo">{{ competenciaNombre }}</h2>
          <p class="matriz-comp__subtexto">
            Matriz de estudiantes. Cursos proveedores de evidencias:
            <strong>{{ cursosAportantes.join(', ') || 'Cursos del área' }}</strong>
          </p>
        </div>
      </div>
    </header>

    <!-- Resumen de 4 indicadores -->
    <section class="matriz-comp__kpis" aria-label="Resumen de la competencia">
      <div class="kpi-card">
        <small class="kpi-card__label">Total Estudiantes</small>
        <strong class="kpi-card__value">{{ resumen.total }}</strong>
        <span class="kpi-card__sub">Matriculados en la sección</span>
      </div>

      <div class="kpi-card kpi-card--exito">
        <small class="kpi-card__label">Listos para cierre</small>
        <strong class="kpi-card__value">
          {{ resumen.validados + resumen.exonerados }} de {{ resumen.total }}
          <span class="kpi-card__pct">
            ({{ resumen.total ? Math.round(((resumen.validados + resumen.exonerados) * 100) / resumen.total) : 0 }}%)
          </span>
        </strong>
        <span class="kpi-card__sub">Con nivel final definido o exonerado</span>
      </div>

      <div
        class="kpi-card"
        :class="{ 'kpi-card--alerta': resumen.empates > 0 }"
      >
        <small class="kpi-card__label">Empates por Resolver</small>
        <strong class="kpi-card__value">{{ resumen.empates }}</strong>
        <span class="kpi-card__sub">
          {{ resumen.empates > 0 ? 'Casos críticos bimodales' : 'Sin conflictos' }}
        </span>
      </div>

      <div class="kpi-card">
        <small class="kpi-card__label">Pendientes / Exonerados</small>
        <strong class="kpi-card__value">
          {{ resumen.pendientes + resumen.exonerados }}
        </strong>
        <span class="kpi-card__sub">
          {{ resumen.pendientes }} pendientes · {{ resumen.exonerados }} exonerados
        </span>
      </div>
    </section>

    <!-- Barra de Filtros y Búsqueda -->
    <div class="matriz-comp__barra-herramientas">
      <div class="matriz-comp__filtros" role="tablist" aria-label="Filtro de estudiantes por estado">
        <button
          type="button"
          class="matriz-comp__filtro-btn"
          :class="{ 'matriz-comp__filtro-btn--activo': filtroEstado === 'TODOS' }"
          @click="filtroEstado = 'TODOS'"
        >
          Todos ({{ resumen.total }})
        </button>
        <button
          type="button"
          class="matriz-comp__filtro-btn"
          :class="{ 'matriz-comp__filtro-btn--activo': filtroEstado === 'PENDIENTES' }"
          @click="filtroEstado = 'PENDIENTES'"
        >
          Pendientes ({{ resumen.pendientes }})
        </button>
        <button
          type="button"
          class="matriz-comp__filtro-btn"
          :class="{ 'matriz-comp__filtro-btn--activo': filtroEstado === 'VALIDADOS' }"
          @click="filtroEstado = 'VALIDADOS'"
        >
          Listos ({{ resumen.validados }})
        </button>
        <button
          type="button"
          class="matriz-comp__filtro-btn matriz-comp__filtro-btn--empate"
          :class="{ 'matriz-comp__filtro-btn--activo': filtroEstado === 'EMPATES' }"
          @click="filtroEstado = 'EMPATES'"
        >
          <AlertTriangle :size="13" aria-hidden="true" />
          Empates por resolver ({{ resumen.empates }})
        </button>
        <button
          type="button"
          class="matriz-comp__filtro-btn"
          :class="{ 'matriz-comp__filtro-btn--activo': filtroEstado === 'EXONERADOS' }"
          @click="filtroEstado = 'EXONERADOS'"
        >
          Exonerados ({{ resumen.exonerados }})
        </button>
      </div>

      <div class="matriz-comp__buscador">
        <Search :size="15" class="matriz-comp__buscador-icono" aria-hidden="true" />
        <input
          v-model="busqueda"
          type="search"
          placeholder="Buscar estudiante o código…"
          class="matriz-comp__buscador-input"
          aria-label="Buscar estudiante"
        />
      </div>
    </div>

    <!-- Tabla Matriz de Consolidación -->
    <div class="matriz-comp__tabla-wrap">
      <table class="matriz-comp__tabla" aria-label="Matriz de estudiantes y notas de competencia">
        <thead>
          <tr>
            <th scope="col" class="matriz-comp__col-estudiante">Estudiante y Código</th>
            <th scope="col" class="matriz-comp__col-aportes">Aportes Disponibles por Curso</th>
            <th scope="col" class="matriz-comp__col-moda">Moda Sugerida</th>
            <th scope="col" class="matriz-comp__col-nivel">Nivel Final</th>
            <th scope="col" class="matriz-comp__col-obs">Observación / Justificación</th>
            <th scope="col" class="matriz-comp__col-estado">Estado</th>
            <th scope="col" class="matriz-comp__col-docente">Último Docente</th>
            <th scope="col" class="matriz-comp__col-acciones">Acciones</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="est in estudiantesFiltrados"
            :key="est.matriculaId"
            class="matriz-comp__fila"
            :class="{
              'matriz-comp__fila--empate': est.estadoValidacion === 'EMPATE_CRITICO',
              'matriz-comp__fila--pendiente': est.estadoValidacion === 'PENDIENTE',
            }"
          >
            <!-- Estudiante -->
            <td class="matriz-comp__col-estudiante">
              <div class="matriz-comp__celda-est">
                <span class="matriz-comp__avatar">{{ obtenerIniciales(est.estudiante) }}</span>
                <div class="matriz-comp__est-info">
                  <strong class="matriz-comp__est-nombre">{{ est.estudiante }}</strong>
                  <small class="matriz-comp__est-doc">{{ formatearCodigoEstudiante(est.documento) }}</small>
                </div>
              </div>
            </td>

            <!-- Aportes de Cursos -->
            <td class="matriz-comp__col-aportes">
              <div class="matriz-comp__aportes-chips">
                <template v-for="aporte in est.aportes" :key="aporte.id">
                  <span
                    v-if="aporte.estado === 'CALIFICADO'"
                    class="matriz-comp__chip-aporte"
                    :title="`${aporte.cursoNombre || 'Curso'}: ${aporte.entregableTitulo}`"
                  >
                    <span class="matriz-comp__chip-curso">{{ aporte.cursoNombre ? aporte.cursoNombre.slice(0, 3) : 'Cur' }}:</span>
                    <strong class="matriz-comp__chip-nivel">{{ aporte.nivelLogro }}</strong>
                    <small class="matriz-comp__chip-nota">({{ aporte.notaOriginal !== null ? formatearNotaRedondeada(aporte.notaOriginal) : '—' }})</small>
                  </span>
                  <span
                    v-else-if="aporte.estado === 'EXONERADO'"
                    class="matriz-comp__chip-aporte matriz-comp__chip-aporte--exonerado"
                    :title="`${aporte.cursoNombre || 'Curso'}: ${aporte.entregableTitulo}`"
                  >
                    <span class="matriz-comp__chip-curso">{{ aporte.cursoNombre ? aporte.cursoNombre.slice(0, 3) : 'Cur' }}:</span>
                    <span class="matriz-comp__chip-exon">Exon.</span>
                  </span>
                  <span
                    v-else
                    class="matriz-comp__chip-aporte matriz-comp__chip-aporte--pendiente"
                    :title="`${aporte.cursoNombre || 'Curso'}: ${aporte.entregableTitulo}`"
                  >
                    <span class="matriz-comp__chip-curso">{{ aporte.cursoNombre ? aporte.cursoNombre.slice(0, 3) : 'Cur' }}:</span>
                    <span class="matriz-comp__chip-pend">Pend.</span>
                  </span>
                </template>
              </div>
            </td>

            <!-- Moda Sugerida -->
            <td class="matriz-comp__col-moda">
              <span
                v-if="est.modaSugerida.esEmpate"
                class="matriz-comp__moda-badge matriz-comp__moda-badge--empate"
                title="Existe empate entre los aportes. Requiere decisión pedagógica."
              >
                <AlertTriangle :size="12" aria-hidden="true" />
                Sin moda (Empate)
              </span>
              <span
                v-else-if="est.modaSugerida.nivel"
                class="matriz-comp__moda-badge matriz-comp__moda-badge--ok"
              >
                {{ est.modaSugerida.textoResumen }}
              </span>
              <span v-else class="matriz-comp__moda-badge matriz-comp__moda-badge--vacio">
                {{ est.modaSugerida.textoResumen }}
              </span>
            </td>

            <!-- Nivel Final (Selector de niveles) -->
            <td class="matriz-comp__col-nivel">
              <div v-if="!est.bloqueadoPorPendiente && est.estadoValidacion !== 'EXONERADO'" class="matriz-comp__selector-nivel">
                <button
                  v-for="niv in nivelesOpciones"
                  :key="niv"
                  type="button"
                  class="matriz-comp__btn-nivel"
                  :class="{
                    'matriz-comp__btn-nivel--activo': est.nivelFinal === niv,
                    'matriz-comp__btn-nivel--sugerido': est.modaSugerida.nivel === niv && !est.nivelFinal,
                  }"
                  :disabled="finalizada"
                  @click="handleCambioNivel(est, niv)"
                >
                  {{ niv }}
                </button>
              </div>
              <span v-else class="matriz-comp__nivel-bloqueado">—</span>
            </td>

            <!-- Observación -->
            <td class="matriz-comp__col-obs">
              <span v-if="est.observacion" class="matriz-comp__obs-texto" :title="est.observacion">
                {{ est.observacion }}
              </span>
              <span v-else class="matriz-comp__obs-vacia">Sin observaciones</span>
            </td>

            <!-- Estado de Validación -->
            <td class="matriz-comp__col-estado">
              <span
                v-if="est.estadoValidacion === 'VALIDADO' && est.esValidacionManual"
                class="badge-estado badge-estado--auto"
              >
                <CheckCircle2 :size="12" aria-hidden="true" />
                Validado
              </span>
              <span
                v-else-if="est.estadoValidacion === 'VALIDADO'"
                class="badge-estado badge-estado--val"
                title="Nivel calculado automáticamente a partir de las evidencias"
              >
                <CheckCircle2 :size="12" aria-hidden="true" />
                Calculado automáticamente
              </span>
              <span
                v-else-if="est.estadoValidacion === 'EMPATE_CRITICO'"
                class="badge-estado badge-estado--empate"
              >
                <AlertTriangle :size="12" aria-hidden="true" />
                Empate 1:1
              </span>
              <span
                v-else-if="est.estadoValidacion === 'EXONERADO'"
                class="badge-estado badge-estado--exon"
              >
                Exonerado
              </span>
              <span v-else class="badge-estado badge-estado--pend">
                <Clock :size="12" aria-hidden="true" />
                Pendiente
              </span>
            </td>

            <!-- Último Docente -->
            <td class="matriz-comp__col-docente">
              <div v-if="est.ultimoDocente" class="matriz-comp__docente-box">
                <span class="matriz-comp__docente-nom">{{ est.ultimoDocente }}</span>
                <small v-if="est.fechaModificacion" class="matriz-comp__docente-fecha">
                  {{ formatearFechaDocente(est.fechaModificacion) }}
                </small>
              </div>
              <span v-else class="matriz-comp__sin-registro">—</span>
            </td>

            <!-- Acciones -->
            <td class="matriz-comp__col-acciones">
              <BaseBoton
                tamano="sm"
                :variante="est.estadoValidacion === 'EMPATE_CRITICO' ? 'primario' : 'secundario'"
                :icono="est.estadoValidacion === 'EMPATE_CRITICO' ? AlertTriangle : Eye"
                @click="emit('abrirDetalle', est)"
              >
                {{ est.estadoValidacion === 'EMPATE_CRITICO' ? 'Resolver empate' : 'Ver detalle' }}
              </BaseBoton>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>

<style scoped>
.matriz-comp {
  display: grid;
  gap: var(--espaciado-lg);
}

.matriz-comp__header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  flex-wrap: wrap;
  gap: var(--espaciado-md);
  padding-bottom: var(--espaciado-md);
  border-bottom: 1px solid var(--color-borde);
}

.matriz-comp__btn-volver {
  display: inline-flex;
  align-items: center;
  gap: var(--espaciado-xs);
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--color-primario);
  font-size: var(--fuente-secundario);
  font-weight: var(--peso-enfasis);
  cursor: pointer;
  margin-bottom: var(--espaciado-sm);
}
.matriz-comp__btn-volver:hover {
  text-decoration: underline;
}

.matriz-comp__etiqueta-fila {
  display: flex;
  align-items: center;
  gap: var(--espaciado-sm);
  margin-bottom: var(--espaciado-xs);
}

.matriz-comp__badge-codigo {
  display: inline-flex;
  padding: 2px var(--espaciado-sm);
  background: var(--color-primario-10);
  color: var(--color-primario);
  font-weight: var(--peso-fuerte);
  font-size: var(--fuente-pequeno);
  border-radius: var(--radio-xs);
}

.matriz-comp__tag-colegiada {
  font-size: var(--fuente-pequeno);
  color: var(--color-texto-secundario);
  font-weight: var(--peso-enfasis);
}

.matriz-comp__titulo {
  margin: 0;
  font-size: var(--fuente-titulo-2);
  font-weight: var(--peso-enfasis);
  color: var(--color-texto);
}

.matriz-comp__subtexto {
  margin: var(--espaciado-xs) 0 0;
  font-size: var(--fuente-pequeno);
  color: var(--color-texto-secundario);
}

/* KPIs */
.matriz-comp__kpis {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: var(--espaciado-md);
}

.kpi-card {
  display: flex;
  flex-direction: column;
  padding: var(--espaciado-lg) var(--espaciado-xl);
  background: var(--color-superficie);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio-md);
  box-shadow: var(--sombra-sm);
}

.kpi-card__label {
  font-size: var(--fuente-pequeno);
  font-weight: var(--peso-medio);
  color: var(--color-texto-secundario);
}

.kpi-card__value {
  font-size: var(--fuente-titulo-2);
  font-weight: var(--peso-fuerte);
  color: var(--color-texto);
  line-height: 1.3;
}

.kpi-card__pct {
  font-size: var(--fuente-secundario);
  font-weight: var(--peso-enfasis);
  color: var(--color-exito);
}

.kpi-card__sub {
  font-size: var(--fuente-pequeno);
  color: var(--color-texto-secundario);
}

.kpi-card--exito {
  border-left: 4px solid var(--color-exito);
}
.kpi-card--alerta {
  border-left: 4px solid var(--color-advertencia);
  background: var(--color-advertencia-8);
}

/* Barra de herramientas */
.matriz-comp__barra-herramientas {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: var(--espaciado-md);
}

.matriz-comp__filtros {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espaciado-xs);
}

.matriz-comp__filtro-btn {
  display: inline-flex;
  align-items: center;
  gap: var(--espaciado-xs);
  min-height: var(--alto-control-sm);
  padding: var(--espaciado-xs) var(--espaciado-md);
  background: var(--color-superficie);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio-sm);
  font-size: var(--fuente-pequeno);
  font-weight: var(--peso-enfasis);
  color: var(--color-texto-secundario);
  cursor: pointer;
  transition: all var(--transicion-hover) ease;
}
.matriz-comp__filtro-btn:hover {
  background: var(--color-fondo);
  color: var(--color-texto);
}
.matriz-comp__filtro-btn--activo {
  background: var(--color-primario-10);
  color: var(--color-primario);
  border-color: var(--color-primario-35);
}
.matriz-comp__filtro-btn--empate {
  color: var(--color-advertencia-texto);
}
.matriz-comp__filtro-btn--empate.matriz-comp__filtro-btn--activo {
  background: var(--color-advertencia-10);
  border-color: var(--color-advertencia-35);
}

.matriz-comp__buscador {
  position: relative;
  min-width: 260px;
}
.matriz-comp__buscador-icono {
  position: absolute;
  left: var(--espaciado-md);
  top: 50%;
  transform: translateY(-50%);
  color: var(--color-placeholder);
  pointer-events: none;
}
.matriz-comp__buscador-input {
  width: 100%;
  min-height: var(--alto-control);
  padding: var(--espaciado-sm) var(--espaciado-md) var(--espaciado-sm) var(--espaciado-3xl);
  border: 1px solid var(--color-borde-campo);
  border-radius: var(--radio-sm);
  font-size: var(--fuente-secundario);
  background: var(--color-superficie);
}
.matriz-comp__buscador-input:focus {
  outline: none;
  border-color: var(--color-primario);
  box-shadow: var(--anillo-foco);
}

/* Tabla */
.matriz-comp__tabla-wrap {
  background: var(--color-superficie);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio-md);
  overflow-x: auto;
}

.matriz-comp__tabla {
  width: 100%;
  border-collapse: collapse;
  font-size: var(--fuente-secundario);
}

.matriz-comp__tabla th {
  padding: var(--espaciado-md) var(--espaciado-lg);
  text-align: left;
  font-size: var(--fuente-secundario);
  font-weight: var(--peso-enfasis);
  color: var(--color-texto-secundario);
  background: var(--color-superficie-neutra);
  border-bottom: 1px solid var(--color-borde);
  white-space: nowrap;
}

.matriz-comp__tabla th.matriz-comp__col-moda,
.matriz-comp__tabla th.matriz-comp__col-nivel,
.matriz-comp__tabla th.matriz-comp__col-estado {
  text-align: center;
}
.matriz-comp__tabla th.matriz-comp__col-acciones {
  text-align: right;
}

.matriz-comp__fila td {
  padding: var(--espaciado-md) var(--espaciado-lg);
  border-bottom: 1px solid var(--color-borde);
  vertical-align: middle;
}

.matriz-comp__fila td.matriz-comp__col-moda,
.matriz-comp__fila td.matriz-comp__col-nivel,
.matriz-comp__fila td.matriz-comp__col-estado {
  text-align: center;
}
.matriz-comp__fila td.matriz-comp__col-acciones {
  text-align: right;
}

.matriz-comp__col-estudiante {
  min-width: 170px;
}
.matriz-comp__col-aportes {
  min-width: 235px;
}
.matriz-comp__col-moda {
  min-width: 130px;
}
.matriz-comp__col-nivel {
  min-width: 140px;
}
.matriz-comp__col-obs {
  min-width: 130px;
  max-width: 180px;
}
.matriz-comp__col-estado {
  min-width: 110px;
}
.matriz-comp__col-docente {
  min-width: 150px;
}
.matriz-comp__col-acciones {
  min-width: 120px;
}

.matriz-comp__fila:hover {
  background: var(--color-fondo);
}
.matriz-comp__fila--empate {
  background: var(--color-advertencia-8);
}

.matriz-comp__celda-est {
  display: flex;
  align-items: center;
  gap: var(--espaciado-sm);
}

.matriz-comp__avatar {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: var(--alto-control-sm);
  height: var(--alto-control-sm);
  border-radius: var(--radio-circulo);
  background: var(--color-primario-15);
  color: var(--color-primario);
  font-size: var(--fuente-pequeno);
  font-weight: var(--peso-fuerte);
  text-transform: uppercase;
  flex-shrink: 0;
}

.matriz-comp__est-info {
  display: flex;
  flex-direction: column;
}

.matriz-comp__est-nombre {
  font-size: var(--fuente-secundario);
  font-weight: var(--peso-enfasis);
  color: var(--color-texto);
  line-height: 1.25;
}

.matriz-comp__est-doc {
  font-size: var(--fuente-pequeno);
  color: var(--color-texto-secundario);
  white-space: nowrap;
}

/* Aportes chips en rejilla uniforme */
.matriz-comp__aportes-chips {
  display: grid;
  grid-template-columns: repeat(2, minmax(105px, 120px));
  gap: var(--espaciado-xs) var(--espaciado-sm);
}

.matriz-comp__chip-aporte {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--espaciado-xs);
  padding: 2px var(--espaciado-sm);
  background: var(--color-fondo);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio-xs);
  font-size: var(--fuente-pequeno);
  color: var(--color-texto);
  white-space: nowrap;
}
.matriz-comp__chip-curso {
  font-weight: var(--peso-fuerte);
  color: var(--color-icono-utilitario);
}
.matriz-comp__chip-nivel {
  font-weight: var(--peso-fuerte);
  color: var(--color-texto);
}
.matriz-comp__chip-nota {
  font-size: var(--fuente-pequeno);
  color: var(--color-texto-secundario);
}
.matriz-comp__chip-exon {
  font-size: var(--fuente-pequeno);
  color: var(--color-error);
  font-weight: var(--peso-enfasis);
}
.matriz-comp__chip-pend {
  font-size: var(--fuente-pequeno);
  color: var(--color-advertencia-texto);
  font-weight: var(--peso-enfasis);
}
.matriz-comp__chip-aporte--exonerado {
  background: var(--color-error-10);
  border-color: var(--color-error-35);
}
.matriz-comp__chip-aporte--pendiente {
  background: var(--color-advertencia-10);
  border-color: var(--color-advertencia-35);
}

/* Moda */
.matriz-comp__moda-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: var(--espaciado-xs);
  padding: var(--espaciado-xs) var(--espaciado-sm);
  border-radius: var(--radio-pill);
  font-size: var(--fuente-pequeno);
  font-weight: var(--peso-enfasis);
  text-transform: uppercase;
  white-space: nowrap;
}
.matriz-comp__moda-badge--ok {
  background: var(--color-primario-15);
  color: var(--color-primario);
}
.matriz-comp__moda-badge--empate {
  background: var(--estado-pendiente-fondo);
  color: var(--estado-pendiente-texto);
}
.matriz-comp__moda-badge--vacio {
  background: var(--estado-inactivo-fondo);
  color: var(--estado-inactivo-texto);
}

/* Selector Nivel */
.matriz-comp__selector-nivel {
  display: inline-flex;
  border: 1px solid var(--color-borde);
  border-radius: var(--radio-sm);
  overflow: hidden;
}

.matriz-comp__btn-nivel {
  padding: var(--espaciado-xs) var(--espaciado-sm);
  border: 0;
  background: var(--color-superficie);
  font-size: var(--fuente-pequeno);
  font-weight: var(--peso-fuerte);
  color: var(--color-icono-utilitario);
  cursor: pointer;
  transition: all var(--transicion-hover) ease;
  border-right: 1px solid var(--color-borde);
}
.matriz-comp__btn-nivel:last-child {
  border-right: 0;
}
.matriz-comp__btn-nivel:hover:not(:disabled) {
  background: var(--color-fondo);
}
.matriz-comp__btn-nivel--activo {
  background: var(--color-primario) !important;
  color: var(--color-texto-inverso) !important;
}
.matriz-comp__btn-nivel--sugerido:not(.matriz-comp__btn-nivel--activo) {
  background: var(--color-exito-10);
  color: var(--color-exito);
}
.matriz-comp__nivel-bloqueado {
  color: var(--color-deshabilitado-texto);
  font-style: italic;
  font-size: var(--fuente-pequeno);
}

.matriz-comp__obs-texto {
  display: block;
  max-width: 180px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  font-size: var(--fuente-pequeno);
  color: var(--color-icono-utilitario);
}
.matriz-comp__obs-vacia {
  font-size: var(--fuente-pequeno);
  color: var(--color-deshabilitado-texto);
  font-style: italic;
}

/* Badges Estado */
.badge-estado {
  display: inline-flex;
  align-items: center;
  gap: var(--espaciado-xs);
  padding: var(--espaciado-xs) var(--espaciado-sm);
  border-radius: var(--radio-pill);
  font-size: var(--fuente-pequeno);
  font-weight: var(--peso-enfasis);
  text-transform: uppercase;
}
.badge-estado--val {
  background: var(--estado-activo-fondo);
  color: var(--estado-activo-texto);
}
.badge-estado--auto {
  background: var(--color-info-15);
  color: var(--color-info);
}
.badge-estado--empate {
  background: var(--estado-pendiente-fondo);
  color: var(--estado-pendiente-texto);
}
.badge-estado--pend {
  background: var(--estado-inactivo-fondo);
  color: var(--estado-inactivo-texto);
}
.badge-estado--exon {
  background: var(--logro-exonerado-fondo);
  color: var(--logro-exonerado-texto);
}

.matriz-comp__docente-box {
  display: flex;
  flex-direction: column;
}
.matriz-comp__docente-nom {
  font-size: var(--fuente-pequeno);
  font-weight: var(--peso-enfasis);
  color: var(--color-texto);
}
.matriz-comp__docente-fecha {
  font-size: var(--fuente-pequeno);
  color: var(--color-texto-secundario);
}
.matriz-comp__sin-registro {
  font-size: var(--fuente-pequeno);
  color: var(--color-deshabilitado-texto);
}
</style>

