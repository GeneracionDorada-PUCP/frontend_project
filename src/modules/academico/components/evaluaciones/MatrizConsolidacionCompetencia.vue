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
        <button
          type="button"
          class="matriz-comp__btn-volver"
          @click="emit('volver')"
        >
          <ArrowLeft :size="16" aria-hidden="true" />
          <span>Volver a competencias del área</span>
        </button>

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
          {{ resumen.validados }} de {{ resumen.total }}
          <span class="kpi-card__pct">
            ({{ resumen.total ? Math.round((resumen.validados * 100) / resumen.total) : 0 }}%)
          </span>
        </strong>
        <span class="kpi-card__sub">Con nivel final definido, automático o manual</span>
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
                    <small class="matriz-comp__chip-nota">({{ aporte.notaOriginal !== null ? aporte.notaOriginal.toFixed(2) : '—' }})</small>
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
                tamano="pequeno"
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
  gap: var(--espacio-lg);
}

.matriz-comp__header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  flex-wrap: wrap;
  gap: var(--espacio-md);
  padding-bottom: 0.75rem;
  border-bottom: 1px solid var(--color-borde);
}

.matriz-comp__btn-volver {
  display: inline-flex;
  align-items: center;
  gap: 0.375rem;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--color-primario);
  font-size: 0.8125rem;
  font-weight: 600;
  cursor: pointer;
  margin-bottom: 0.5rem;
}
.matriz-comp__btn-volver:hover {
  text-decoration: underline;
}

.matriz-comp__etiqueta-fila {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  margin-bottom: 0.25rem;
}

.matriz-comp__badge-codigo {
  display: inline-flex;
  padding: 0.125rem 0.5rem;
  background: #eff6ff;
  color: #1d4ed8;
  font-weight: 700;
  font-size: 0.75rem;
  border-radius: 4px;
}

.matriz-comp__tag-colegiada {
  font-size: 0.75rem;
  color: #64748b;
  font-weight: 600;
  text-transform: uppercase;
}

.matriz-comp__titulo {
  margin: 0;
  font-size: 1.25rem;
  font-weight: 700;
  color: var(--color-texto);
}

.matriz-comp__subtexto {
  margin: 0.25rem 0 0;
  font-size: 0.8125rem;
  color: var(--color-texto-secundario);
}

/* KPIs */
.matriz-comp__kpis {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: var(--espacio-md);
}

.kpi-card {
  display: flex;
  flex-direction: column;
  padding: 1rem 1.25rem;
  background: var(--color-superficie);
  border: 1px solid var(--color-borde);
  border-radius: 10px;
}

.kpi-card__label {
  font-size: 0.75rem;
  font-weight: 600;
  color: var(--color-texto-secundario);
  text-transform: uppercase;
}

.kpi-card__value {
  font-size: 1.375rem;
  font-weight: 700;
  color: var(--color-texto);
  line-height: 1.3;
}

.kpi-card__pct {
  font-size: 0.875rem;
  font-weight: 600;
  color: #15803d;
}

.kpi-card__sub {
  font-size: 0.75rem;
  color: var(--color-texto-secundario);
}

.kpi-card--exito {
  border-left: 4px solid #16a34a;
}
.kpi-card--alerta {
  border-left: 4px solid #ea580c;
  background: #fffaf5;
}

/* Barra de herramientas */
.matriz-comp__barra-herramientas {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: var(--espacio-md);
}

.matriz-comp__filtros {
  display: flex;
  flex-wrap: wrap;
  gap: 0.375rem;
}

.matriz-comp__filtro-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.375rem;
  padding: 0.375rem 0.75rem;
  background: var(--color-superficie);
  border: 1px solid var(--color-borde);
  border-radius: 6px;
  font-size: 0.8125rem;
  font-weight: 600;
  color: var(--color-texto-secundario);
  cursor: pointer;
  transition: all 0.2s ease;
}
.matriz-comp__filtro-btn:hover {
  background: #f8fafc;
  color: var(--color-texto);
}
.matriz-comp__filtro-btn--activo {
  background: #eff6ff;
  color: #1d4ed8;
  border-color: #bfdbfe;
}
.matriz-comp__filtro-btn--empate {
  color: #c2410c;
}
.matriz-comp__filtro-btn--empate.matriz-comp__filtro-btn--activo {
  background: #fff7ed;
  border-color: #fed7aa;
}

.matriz-comp__buscador {
  position: relative;
  min-width: 260px;
}
.matriz-comp__buscador-icono {
  position: absolute;
  left: 0.75rem;
  top: 50%;
  transform: translateY(-50%);
  color: #94a3b8;
  pointer-events: none;
}
.matriz-comp__buscador-input {
  width: 100%;
  padding: 0.4375rem 0.75rem 0.4375rem 2.25rem;
  border: 1px solid var(--color-borde);
  border-radius: 6px;
  font-size: 0.8125rem;
  background: var(--color-superficie);
}
.matriz-comp__buscador-input:focus {
  outline: none;
  border-color: var(--color-primario);
}

/* Tabla */
.matriz-comp__tabla-wrap {
  background: var(--color-superficie);
  border: 1px solid var(--color-borde);
  border-radius: 10px;
  overflow-x: auto;
}

.matriz-comp__tabla {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.875rem;
}

.matriz-comp__tabla th {
  padding: 0.75rem 1rem;
  text-align: left;
  font-size: 0.75rem;
  font-weight: 700;
  color: #475569;
  background: #f8fafc;
  border-bottom: 1px solid var(--color-borde);
  text-transform: uppercase;
  letter-spacing: 0.03em;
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
  padding: 0.75rem 1rem;
  border-bottom: 1px solid #f1f5f9;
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
  background: #fafafa;
}
.matriz-comp__fila--empate {
  background: #fffbf5;
}

.matriz-comp__celda-est {
  display: flex;
  align-items: center;
  gap: 0.625rem;
}

.matriz-comp__avatar {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border-radius: 50%;
  background: #e0e7ff;
  color: #4338ca;
  font-size: 0.75rem;
  font-weight: 700;
  flex-shrink: 0;
}

.matriz-comp__est-info {
  display: flex;
  flex-direction: column;
}

.matriz-comp__est-nombre {
  font-size: 0.875rem;
  font-weight: 600;
  color: var(--color-texto);
  line-height: 1.25;
}

.matriz-comp__est-doc {
  font-size: 0.75rem;
  color: var(--color-texto-secundario);
  white-space: nowrap;
}

/* Aportes chips en rejilla uniforme */
.matriz-comp__aportes-chips {
  display: grid;
  grid-template-columns: repeat(2, minmax(105px, 120px));
  gap: 0.25rem 0.5rem;
}

.matriz-comp__chip-aporte {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.25rem;
  padding: 0.175rem 0.45rem;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 5px;
  font-size: 0.75rem;
  color: #334155;
  white-space: nowrap;
}
.matriz-comp__chip-curso {
  font-weight: 700;
  color: #475569;
}
.matriz-comp__chip-nivel {
  font-weight: 700;
  color: #1e293b;
}
.matriz-comp__chip-nota {
  font-size: 0.6875rem;
  color: #64748b;
}
.matriz-comp__chip-exon {
  font-size: 0.6875rem;
  color: #991b1b;
  font-weight: 600;
}
.matriz-comp__chip-pend {
  font-size: 0.6875rem;
  color: #854d0e;
  font-weight: 600;
}
.matriz-comp__chip-aporte--exonerado {
  background: #fef2f2;
  border-color: #fecaca;
}
.matriz-comp__chip-aporte--pendiente {
  background: #fefce8;
  border-color: #fef08a;
}

/* Moda */
.matriz-comp__moda-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.25rem;
  padding: 0.25rem 0.5rem;
  border-radius: 6px;
  font-size: 0.75rem;
  font-weight: 600;
  white-space: nowrap;
}
.matriz-comp__moda-badge--ok {
  background: #eff6ff;
  color: #1d4ed8;
  border: 1px solid #bfdbfe;
}
.matriz-comp__moda-badge--empate {
  background: #fff7ed;
  color: #c2410c;
  border: 1px solid #fed7aa;
}
.matriz-comp__moda-badge--vacio {
  background: #f1f5f9;
  color: #64748b;
}

/* Selector Nivel */
.matriz-comp__selector-nivel {
  display: inline-flex;
  border: 1px solid var(--color-borde);
  border-radius: 6px;
  overflow: hidden;
}

.matriz-comp__btn-nivel {
  padding: 0.25rem 0.5rem;
  border: 0;
  background: var(--color-superficie);
  font-size: 0.75rem;
  font-weight: 700;
  color: #475569;
  cursor: pointer;
  transition: all 0.15s ease;
  border-right: 1px solid #e2e8f0;
}
.matriz-comp__btn-nivel:last-child {
  border-right: 0;
}
.matriz-comp__btn-nivel:hover:not(:disabled) {
  background: #f8fafc;
}
.matriz-comp__btn-nivel--activo {
  background: #2563eb !important;
  color: #ffffff !important;
}
.matriz-comp__btn-nivel--sugerido:not(.matriz-comp__btn-nivel--activo) {
  background: #f0fdf4;
  color: #16a34a;
}
.matriz-comp__nivel-bloqueado {
  color: #94a3b8;
  font-style: italic;
  font-size: 0.75rem;
}

.matriz-comp__obs-texto {
  display: block;
  max-width: 180px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  font-size: 0.75rem;
  color: #475569;
}
.matriz-comp__obs-vacia {
  font-size: 0.75rem;
  color: #94a3b8;
  font-style: italic;
}

/* Badges Estado */
.badge-estado {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
  padding: 0.25rem 0.5rem;
  border-radius: 999px;
  font-size: 0.75rem;
  font-weight: 600;
}
.badge-estado--val {
  background: #dcfce7;
  color: #15803d;
}
.badge-estado--auto {
  background: #e0f2fe;
  color: #0369a1;
}
.badge-estado--empate {
  background: #ffedd5;
  color: #c2410c;
}
.badge-estado--pend {
  background: #f1f5f9;
  color: #475569;
}
.badge-estado--exon {
  background: #f3f4f6;
  color: #6b7280;
}

.matriz-comp__docente-box {
  display: flex;
  flex-direction: column;
}
.matriz-comp__docente-nom {
  font-size: 0.75rem;
  font-weight: 600;
  color: #334155;
}
.matriz-comp__docente-fecha {
  font-size: 0.6875rem;
  color: #94a3b8;
}
.matriz-comp__sin-registro {
  font-size: 0.75rem;
  color: #94a3b8;
}
</style>

