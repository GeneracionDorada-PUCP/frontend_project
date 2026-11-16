<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Info,
  X,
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
  abierto: boolean;
  estudiante: EstudianteConsolidacionCompetencia | null;
  competenciaNombre: string;
  competenciaCodigo: string;
  periodoNombre: string;
  finalizada?: boolean;
  guardando?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  finalizada: false,
  guardando: false,
});

const emit = defineEmits<{
  'update:abierto': [valor: boolean];
  guardar: [
    payload: {
      matriculaId: string;
      nivel: NivelLogroCNEB;
      observacion: string;
    },
  ];
}>();

const nivelSeleccionado = ref<NivelLogroCNEB | null>(null);
const justificacion = ref('');
const errorValidacion = ref('');

const opcionesNivel: Array<{
  valor: NivelLogroCNEB;
  titulo: string;
  subtitulo: string;
}> = [
  { valor: 'AD', titulo: 'Nivel AD', subtitulo: 'Logro destacado' },
  { valor: 'A', titulo: 'Nivel A', subtitulo: 'Logro previsto' },
  { valor: 'B', titulo: 'Nivel B', subtitulo: 'En proceso' },
  { valor: 'C', titulo: 'Nivel C', subtitulo: 'En inicio' },
];

watch(
  () => props.estudiante,
  (est) => {
    if (est) {
      nivelSeleccionado.value = est.nivelFinal ?? est.modaSugerida.nivel ?? null;
      justificacion.value = est.observacion || '';
      errorValidacion.value = '';
    }
  },
  { immediate: true },
);

const esEmpate = computed(() => Boolean(props.estudiante?.modaSugerida.esEmpate));

const requiereJustificacion = computed(() => {
  if (esEmpate.value) {
    return true;
  }
  if (
    props.estudiante?.modaSugerida.nivel &&
    nivelSeleccionado.value &&
    nivelSeleccionado.value !== props.estudiante.modaSugerida.nivel
  ) {
    return true;
  }
  return false;
});

function cerrar(): void {
  emit('update:abierto', false);
}

function handleGuardar(): void {
  if (!props.estudiante) {
    return;
  }
  if (!nivelSeleccionado.value) {
    errorValidacion.value = 'Debe seleccionar un nivel de logro para validar la competencia.';
    return;
  }
  if (requiereJustificacion.value && !justificacion.value.trim()) {
    errorValidacion.value =
      'Es obligatorio ingresar una justificación pedagógica cuando se resuelve un empate o se difiere de la moda.';
    return;
  }

  errorValidacion.value = '';
  emit('guardar', {
    matriculaId: props.estudiante.matriculaId,
    nivel: nivelSeleccionado.value,
    observacion: justificacion.value.trim(),
  });
}
</script>

<template>
  <div v-if="abierto && estudiante" class="drawer-backdrop" @click.self="cerrar">
    <aside
      class="drawer-panel"
      role="dialog"
      aria-modal="true"
      :aria-labelledby="'drawer-titulo-' + estudiante.matriculaId"
    >
      <!-- Cabecera del Drawer -->
      <header class="drawer-panel__header">
        <div class="drawer-panel__titulos">
          <div class="drawer-panel__meta">
            <span class="drawer-panel__badge-id">{{ formatearCodigoEstudiante(estudiante.documento) }}</span>
            <span class="drawer-panel__tag-periodo">{{ periodoNombre }} · Colegiado</span>
          </div>
          <h3 :id="'drawer-titulo-' + estudiante.matriculaId" class="drawer-panel__nombre">
            {{ estudiante.estudiante }}
          </h3>
          <p class="drawer-panel__comp-info">
            <strong>{{ competenciaCodigo }}:</strong> {{ competenciaNombre }}
          </p>
        </div>

        <button
          type="button"
          class="drawer-panel__btn-cerrar"
          title="Cerrar panel"
          @click="cerrar"
        >
          <X :size="20" aria-hidden="true" />
        </button>
      </header>

      <!-- Cuerpo deslizable -->
      <div class="drawer-panel__cuerpo">
        <!-- Alerta de Empate Bimodal -->
        <div v-if="esEmpate" class="alerta-empate" role="alert">
          <div class="alerta-empate__icono">
            <AlertTriangle :size="20" aria-hidden="true" />
          </div>
          <div class="alerta-empate__contenido">
            <h4>¡Atención docente! No existe una moda única para este estudiante</h4>
            <p>
              Los cursos del área han aportado evidencias con calificativos en empate
              <strong>({{ estudiante.modaSugerida.nivelesEmpate.join(' y ') }})</strong>.
              La normativa institucional no asigna automáticamente el nivel mayor ni menor;
              se requiere la decisión pedagógica del docente colegiado para definir el nivel final.
            </p>
          </div>
        </div>

        <!-- Sección 1: Aportes por curso -->
        <section class="drawer-seccion" aria-labelledby="seccion-aportes-titulo">
          <h4 id="seccion-aportes-titulo" class="drawer-seccion__titulo">
            1. Aportes disponibles de los cursos para el periodo
          </h4>

          <div class="drawer-seccion__cards-grid">
            <article
              v-for="aporte in estudiante.aportes"
              :key="aporte.id"
              class="tarjeta-aporte"
              :class="{
                'tarjeta-aporte--exonerado': aporte.estado === 'EXONERADO',
                'tarjeta-aporte--pendiente': aporte.estado === 'PENDIENTE',
              }"
            >
              <div class="tarjeta-aporte__header">
                <span class="tarjeta-aporte__curso">{{ aporte.cursoNombre || 'Curso' }}</span>
                <span
                  v-if="aporte.estado === 'CALIFICADO' && aporte.nivelLogro"
                  class="tarjeta-aporte__nivel-badge"
                  :class="`tarjeta-aporte__nivel-badge--${aporte.nivelLogro.toLowerCase()}`"
                >
                  Nivel {{ aporte.nivelLogro }}
                </span>
                <span
                  v-else-if="aporte.estado === 'EXONERADO'"
                  class="tarjeta-aporte__nivel-badge tarjeta-aporte__nivel-badge--exon"
                >
                  Exonerado
                </span>
                <span
                  v-else
                  class="tarjeta-aporte__nivel-badge tarjeta-aporte__nivel-badge--pend"
                >
                  Pendiente
                </span>
              </div>

              <strong class="tarjeta-aporte__titulo">{{ aporte.entregableTitulo }}</strong>

              <div class="tarjeta-aporte__footer">
                <span v-if="aporte.docenteNombre" class="tarjeta-aporte__docente">
                  {{ aporte.docenteNombre }}
                </span>
                <span v-if="aporte.notaOriginal !== null" class="tarjeta-aporte__nota">
                  Nota: <strong>{{ aporte.notaOriginal.toFixed(2) }}</strong>
                </span>
              </div>
            </article>
          </div>
        </section>

        <!-- Sección 2: Cálculo Institucional de la Moda -->
        <section class="drawer-seccion" aria-labelledby="seccion-moda-titulo">
          <h4 id="seccion-moda-titulo" class="drawer-seccion__titulo">
            2. Cálculo Institucional de la Moda Sugerida
          </h4>

          <div class="caja-moda">
            <div class="caja-moda__header">
              <span class="caja-moda__label">Distribución de votos:</span>
              <strong class="caja-moda__resumen">{{ estudiante.modaSugerida.textoResumen }}</strong>
            </div>

            <!-- Distribución visual de votos -->
            <div class="caja-moda__votos-grid">
              <div
                v-for="niv in opcionesNivel"
                :key="niv.valor"
                class="caja-moda__voto-col"
                :class="{
                  'caja-moda__voto-col--activo': (estudiante.modaSugerida.frecuencias[niv.valor] ?? 0) > 0,
                  'caja-moda__voto-col--ganador': estudiante.modaSugerida.nivel === niv.valor,
                }"
              >
                <span class="caja-moda__voto-letra">{{ niv.valor }}</span>
                <strong class="caja-moda__voto-cant">
                  {{ estudiante.modaSugerida.frecuencias[niv.valor] ?? 0 }} votos
                </strong>
              </div>
            </div>

            <div class="caja-moda__normativa">
              <Info :size="14" aria-hidden="true" />
              <span>
                <strong>Regla CNEB:</strong> La consolidación de la competencia reúne las evidencias
                cualitativas de todos los cursos del área. No se realiza promedio aritmético entre cursos independientes.
              </span>
            </div>
          </div>
        </section>

        <!-- Sección 3: Validación Docente Colegiada -->
        <section class="drawer-seccion" aria-labelledby="seccion-validacion-titulo">
          <h4 id="seccion-validacion-titulo" class="drawer-seccion__titulo">
            3. Validación Docente Colegiada
          </h4>

          <div class="selector-tarjetas-nivel" role="radiogroup" aria-label="Seleccionar nivel final de la competencia">
            <button
              v-for="opc in opcionesNivel"
              :key="opc.valor"
              type="button"
              role="radio"
              :aria-checked="nivelSeleccionado === opc.valor"
              class="tarjeta-opc-nivel"
              :class="{
                'tarjeta-opc-nivel--seleccionada': nivelSeleccionado === opc.valor,
                'tarjeta-opc-nivel--sugerida': estudiante.modaSugerida.nivel === opc.valor,
              }"
              :disabled="finalizada || estudiante.bloqueadoPorPendiente"
              @click="nivelSeleccionado = opc.valor"
            >
              <div class="tarjeta-opc-nivel__top">
                <span class="tarjeta-opc-nivel__letra">{{ opc.valor }}</span>
                <span
                  v-if="estudiante.modaSugerida.nivel === opc.valor"
                  class="tarjeta-opc-nivel__tag-sugerido"
                >
                  Sugerido
                </span>
              </div>
              <strong class="tarjeta-opc-nivel__titulo">{{ opc.titulo }}</strong>
              <small class="tarjeta-opc-nivel__sub">{{ opc.subtitulo }}</small>
            </button>
          </div>

          <!-- Campo de Justificación Pedagógica -->
          <div class="campo-justificacion">
            <label for="justificacion-input" class="campo-justificacion__label">
              Observación pedagógica o justificación colegiada:
              <span v-if="requiereJustificacion" class="campo-justificacion__obligatorio">
                (Obligatorio: resuelve empate o difiere de la moda)
              </span>
              <span v-else class="campo-justificacion__opcional">(Opcional)</span>
            </label>
            <textarea
              id="justificacion-input"
              v-model="justificacion"
              rows="3"
              class="campo-justificacion__textarea"
              placeholder="Ingrese el sustento pedagógico analizado en la reunión técnica de área..."
              :disabled="finalizada || estudiante.bloqueadoPorPendiente"
            />
          </div>

          <div v-if="errorValidacion" class="drawer-error" role="alert">
            <AlertTriangle :size="15" aria-hidden="true" />
            <span>{{ errorValidacion }}</span>
          </div>

          <!-- Auditoría -->
          <div v-if="estudiante.ultimoDocente" class="drawer-auditoria">
            <Clock :size="13" aria-hidden="true" />
            <span>
              Última modificación por <strong>{{ estudiante.ultimoDocente }}</strong>
              <template v-if="estudiante.fechaModificacion"> ({{ formatearFechaDocente(estudiante.fechaModificacion) }})</template>
            </span>
          </div>
        </section>
      </div>

      <!-- Pie de acciones -->
      <footer class="drawer-panel__footer">
        <BaseBoton variante="secundario" @click="cerrar">
          Cancelar
        </BaseBoton>
        <BaseBoton
          variante="primario"
          :icono="CheckCircle2"
          :deshabilitado="finalizada || estudiante.bloqueadoPorPendiente || guardando"
          :cargando="guardando"
          @click="handleGuardar"
        >
          {{ guardando ? 'Guardando...' : 'Guardar y validar resultado' }}
        </BaseBoton>
      </footer>
    </aside>
  </div>
</template>

<style scoped>
.drawer-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(15, 23, 42, 0.5);
  display: flex;
  justify-content: flex-end;
  z-index: 1050;
  backdrop-filter: blur(2px);
}

.drawer-panel {
  width: 100%;
  max-width: 600px;
  height: 100vh;
  background: var(--color-superficie);
  box-shadow: -4px 0 24px rgba(0, 0, 0, 0.15);
  display: flex;
  flex-direction: column;
  overflow: hidden;
  animation: deslizarEntrada 0.25s ease-out;
}

@keyframes deslizarEntrada {
  from {
    transform: translateX(100%);
  }
  to {
    transform: translateX(0);
  }
}

.drawer-panel__header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  padding: 1.25rem 1.5rem;
  border-bottom: 1px solid var(--color-borde);
  background: #f8fafc;
}

.drawer-panel__meta {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  margin-bottom: 0.25rem;
}

.drawer-panel__badge-id {
  padding: 0.125rem 0.375rem;
  background: #eff6ff;
  color: #1d4ed8;
  font-size: 0.6875rem;
  font-weight: 700;
  border-radius: 4px;
}

.drawer-panel__tag-periodo {
  font-size: 0.75rem;
  color: #64748b;
  font-weight: 600;
}

.drawer-panel__nombre {
  margin: 0;
  font-size: 1.125rem;
  font-weight: 700;
  color: var(--color-texto);
}

.drawer-panel__comp-info {
  margin: 0.25rem 0 0;
  font-size: 0.8125rem;
  color: var(--color-texto-secundario);
}

.drawer-panel__btn-cerrar {
  padding: 0.375rem;
  border: 0;
  background: transparent;
  color: #64748b;
  border-radius: 6px;
  cursor: pointer;
}
.drawer-panel__btn-cerrar:hover {
  background: #e2e8f0;
  color: #0f172a;
}

.drawer-panel__cuerpo {
  padding: 1.5rem;
  overflow-y: auto;
  display: grid;
  gap: var(--espacio-lg);
  flex: 1;
}

/* Alerta de Empate */
.alerta-empate {
  display: flex;
  gap: var(--espacio-md);
  padding: 1rem 1.25rem;
  background: #fff7ed;
  border: 1px solid #fed7aa;
  border-radius: 8px;
  color: #9a3412;
}

.alerta-empate__icono {
  flex-shrink: 0;
  color: #ea580c;
  margin-top: 2px;
}

.alerta-empate__contenido h4 {
  margin: 0;
  font-size: 0.875rem;
  font-weight: 700;
}

.alerta-empate__contenido p {
  margin: 0.25rem 0 0;
  font-size: 0.8125rem;
  line-height: 1.4;
}

/* Secciones */
.drawer-seccion {
  display: grid;
  gap: var(--espacio-sm);
}

.drawer-seccion__titulo {
  margin: 0;
  font-size: 0.875rem;
  font-weight: 700;
  color: #334155;
  text-transform: uppercase;
  letter-spacing: 0.03em;
}

/* Tarjetas de aportes */
.drawer-seccion__cards-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 0.75rem;
}

.tarjeta-aporte {
  padding: 0.875rem 1rem;
  background: var(--color-superficie);
  border: 1px solid var(--color-borde);
  border-radius: 8px;
  display: flex;
  flex-direction: column;
  gap: 0.375rem;
}

.tarjeta-aporte__header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.tarjeta-aporte__curso {
  font-size: 0.75rem;
  font-weight: 700;
  color: #1e293b;
  text-transform: uppercase;
}

.tarjeta-aporte__nivel-badge {
  padding: 0.125rem 0.5rem;
  border-radius: 4px;
  font-size: 0.75rem;
  font-weight: 700;
}
.tarjeta-aporte__nivel-badge--ad {
  background: #dbeafe;
  color: #1e40af;
}
.tarjeta-aporte__nivel-badge--a {
  background: #dcfce7;
  color: #15803d;
}
.tarjeta-aporte__nivel-badge--b {
  background: #fef9c3;
  color: #854d0e;
}
.tarjeta-aporte__nivel-badge--c {
  background: #fee2e2;
  color: #991b1b;
}

.tarjeta-aporte__titulo {
  font-size: 0.8125rem;
  color: var(--color-texto);
  line-height: 1.3;
}

.tarjeta-aporte__footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 0.75rem;
  color: var(--color-texto-secundario);
  margin-top: 0.25rem;
}

/* Caja de moda */
.caja-moda {
  padding: 1rem 1.25rem;
  background: #f8fafc;
  border: 1px solid var(--color-borde);
  border-radius: 8px;
  display: grid;
  gap: 0.75rem;
}

.caja-moda__header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.caja-moda__label {
  font-size: 0.8125rem;
  color: #64748b;
  font-weight: 600;
}

.caja-moda__resumen {
  font-size: 0.875rem;
  color: #1d4ed8;
}

.caja-moda__votos-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 0.5rem;
}

.caja-moda__voto-col {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 0.5rem;
  background: var(--color-superficie);
  border: 1px solid var(--color-borde);
  border-radius: 6px;
}
.caja-moda__voto-col--activo {
  border-color: #93c5fd;
  background: #eff6ff;
}
.caja-moda__voto-col--ganador {
  border-color: #16a34a;
  background: #f0fdf4;
}

.caja-moda__voto-letra {
  font-size: 0.875rem;
  font-weight: 700;
  color: #0f172a;
}
.caja-moda__voto-cant {
  font-size: 0.75rem;
  color: #475569;
}

.caja-moda__normativa {
  display: flex;
  align-items: flex-start;
  gap: 0.5rem;
  font-size: 0.75rem;
  color: #64748b;
  line-height: 1.4;
  border-top: 1px dashed #cbd5e1;
  padding-top: 0.5rem;
}

/* Selector de tarjetas nivel */
.selector-tarjetas-nivel {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 0.625rem;
}

.tarjeta-opc-nivel {
  display: flex;
  flex-direction: column;
  padding: 0.75rem;
  background: var(--color-superficie);
  border: 2px solid var(--color-borde);
  border-radius: 8px;
  cursor: pointer;
  text-align: left;
  transition: all 0.15s ease;
}
.tarjeta-opc-nivel:hover:not(:disabled) {
  border-color: #94a3b8;
}
.tarjeta-opc-nivel--seleccionada {
  border-color: #2563eb !important;
  background: #eff6ff !important;
}
.tarjeta-opc-nivel--sugerida:not(.tarjeta-opc-nivel--seleccionada) {
  border-color: #86efac;
}

.tarjeta-opc-nivel__top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 0.25rem;
}

.tarjeta-opc-nivel__letra {
  font-size: 1.125rem;
  font-weight: 700;
  color: #0f172a;
}

.tarjeta-opc-nivel__tag-sugerido {
  font-size: 0.625rem;
  font-weight: 700;
  padding: 0.125rem 0.25rem;
  background: #dcfce7;
  color: #15803d;
  border-radius: 3px;
  text-transform: uppercase;
}

.tarjeta-opc-nivel__titulo {
  font-size: 0.8125rem;
  color: #1e293b;
}

.tarjeta-opc-nivel__sub {
  font-size: 0.6875rem;
  color: #64748b;
}

/* Justificación */
.campo-justificacion {
  display: flex;
  flex-direction: column;
  gap: 0.375rem;
}

.campo-justificacion__label {
  font-size: 0.8125rem;
  font-weight: 600;
  color: #334155;
}

.campo-justificacion__obligatorio {
  color: #dc2626;
  font-weight: 600;
  font-size: 0.75rem;
}

.campo-justificacion__opcional {
  color: #94a3b8;
  font-weight: 400;
  font-size: 0.75rem;
}

.campo-justificacion__textarea {
  width: 100%;
  padding: 0.625rem 0.75rem;
  border: 1px solid var(--color-borde);
  border-radius: 6px;
  font-size: 0.8125rem;
  font-family: inherit;
  resize: vertical;
}
.campo-justificacion__textarea:focus {
  outline: none;
  border-color: var(--color-primario);
}

.drawer-error {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.625rem 0.75rem;
  background: #fef2f2;
  border: 1px solid #fecaca;
  border-radius: 6px;
  color: #dc2626;
  font-size: 0.8125rem;
}

.drawer-auditoria {
  display: flex;
  align-items: center;
  gap: 0.375rem;
  font-size: 0.75rem;
  color: #64748b;
  font-style: italic;
}

.drawer-panel__footer {
  display: flex;
  justify-content: flex-end;
  gap: var(--espacio-sm);
  padding: 1rem 1.5rem;
  border-top: 1px solid var(--color-borde);
  background: #f8fafc;
}
</style>
