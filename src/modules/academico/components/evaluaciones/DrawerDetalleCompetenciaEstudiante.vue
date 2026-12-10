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
import { formatearNotaRedondeada } from '../../utils/redondeoNota';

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
                  Nota: <strong>{{ formatearNotaRedondeada(aporte.notaOriginal) }}</strong>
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

          <div v-if="estudiante.estadoValidacion === 'EXONERADO'" class="caja-exonerado-aviso">
            <CheckCircle2 :size="20" class="caja-exonerado-aviso__icono" aria-hidden="true" />
            <div class="caja-exonerado-aviso__texto">
              <strong class="caja-exonerado-aviso__titulo">Estudiante Exonerada Oficialmente</strong>
              <p class="caja-exonerado-aviso__desc">
                La estudiante cuenta con una resolución de exoneración aprobada para esta área curricular.
                Conforme a la normativa del MINEDU, su condición oficial es <strong>Exonerado sin nota</strong> y
                no requiere ni admite asignación de niveles (AD, A, B o C).
              </p>
              <p class="caja-exonerado-aviso__sub">
                Este resultado ya se encuentra definido y se consolidará de manera automática al guardar la consolidación del área.
              </p>
            </div>
          </div>

          <template v-else>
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
          </template>
        </section>
      </div>

      <!-- Pie de acciones -->
      <footer class="drawer-panel__footer">
        <BaseBoton
          v-if="estudiante.estadoValidacion === 'EXONERADO' || finalizada"
          variante="primario"
          @click="cerrar"
        >
          {{ finalizada ? 'Cerrar' : 'Entendido' }}
        </BaseBoton>
        <template v-else>
          <BaseBoton variante="cancelar" @click="cerrar">
            Cancelar
          </BaseBoton>
          <BaseBoton
            variante="primario"
            :icono="CheckCircle2"
            :deshabilitado="estudiante.bloqueadoPorPendiente || guardando"
            :cargando="guardando"
            @click="handleGuardar"
          >
            {{ guardando ? 'Guardando...' : 'Guardar y validar resultado' }}
          </BaseBoton>
        </template>
      </footer>
    </aside>
  </div>
</template>

<style scoped>
.drawer-backdrop {
  position: fixed;
  inset: 0;
  background: var(--color-overlay);
  display: flex;
  justify-content: flex-end;
  z-index: var(--capa-drawer);
  backdrop-filter: blur(4px);
}

.drawer-panel {
  width: 100%;
  max-width: var(--drawer-ancho-lg);
  height: 100vh;
  background: var(--color-superficie);
  box-shadow: var(--sombra-drawer);
  display: flex;
  flex-direction: column;
  overflow: hidden;
  animation: deslizarEntrada var(--transicion-entrada) ease-out;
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
  padding: var(--espaciado-xl) var(--espaciado-2xl);
  border-bottom: 1px solid var(--color-borde);
  background: var(--color-fondo);
}

.drawer-panel__meta {
  display: flex;
  align-items: center;
  gap: var(--espaciado-sm);
  margin-bottom: var(--espaciado-xs);
}

.drawer-panel__badge-id {
  padding: 2px var(--espaciado-xs);
  background: var(--color-primario-10);
  color: var(--color-primario);
  font-size: var(--fuente-pequeno);
  font-weight: var(--peso-fuerte);
  border-radius: var(--radio-xs);
}

.drawer-panel__tag-periodo {
  font-size: var(--fuente-pequeno);
  color: var(--color-texto-secundario);
  font-weight: var(--peso-enfasis);
}

.drawer-panel__nombre {
  margin: 0;
  font-size: var(--fuente-titulo-3);
  font-weight: var(--peso-enfasis);
  color: var(--color-texto);
}

.drawer-panel__comp-info {
  margin: var(--espaciado-xs) 0 0;
  font-size: var(--fuente-pequeno);
  color: var(--color-texto-secundario);
}

.drawer-panel__btn-cerrar {
  width: var(--alto-control-sm);
  height: var(--alto-control-sm);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--color-icono-utilitario);
  border-radius: var(--radio-sm);
  cursor: pointer;
}
.drawer-panel__btn-cerrar:hover {
  background: var(--color-superficie-neutra);
  color: var(--color-texto);
}

.drawer-panel__cuerpo {
  padding: var(--espaciado-2xl);
  overflow-y: auto;
  display: grid;
  gap: var(--espaciado-lg);
  flex: 1;
}

/* Alerta de Empate */
.alerta-empate {
  display: flex;
  gap: var(--espaciado-md);
  padding: var(--espaciado-lg) var(--espaciado-xl);
  background: var(--color-advertencia-10);
  border: 1px solid var(--color-advertencia-35);
  border-left: 4px solid var(--color-advertencia);
  border-radius: var(--radio-md);
  color: var(--color-advertencia-texto);
}

.alerta-empate__icono {
  flex-shrink: 0;
  color: var(--color-advertencia);
  margin-top: 2px;
}

.alerta-empate__contenido h4 {
  margin: 0;
  font-size: var(--fuente-secundario);
  font-weight: var(--peso-fuerte);
}

.alerta-empate__contenido p {
  margin: var(--espaciado-xs) 0 0;
  font-size: var(--fuente-pequeno);
  line-height: 1.4;
}

/* Aviso de Exonerado */
.caja-exonerado-aviso {
  display: flex;
  gap: var(--espaciado-md);
  padding: var(--espaciado-lg) var(--espaciado-xl);
  background: var(--color-exito-10);
  border: 1px solid var(--color-exito-35);
  border-left: 4px solid var(--color-exito);
  border-radius: var(--radio-md);
  color: var(--color-exito-texto);
}

.caja-exonerado-aviso__icono {
  flex-shrink: 0;
  color: var(--color-exito);
  margin-top: 2px;
}

.caja-exonerado-aviso__titulo {
  margin: 0;
  font-size: var(--fuente-secundario);
  font-weight: var(--peso-fuerte);
  color: var(--color-texto);
}

.caja-exonerado-aviso__desc {
  margin: var(--espaciado-xs) 0 0;
  font-size: var(--fuente-pequeno);
  line-height: 1.4;
  color: var(--color-texto-secundario);
}

.caja-exonerado-aviso__sub {
  margin: var(--espaciado-xs) 0 0;
  font-size: var(--fuente-pequeno);
  color: var(--color-exito-texto);
  font-weight: var(--peso-enfasis);
}

/* Secciones */
.drawer-seccion {
  display: grid;
  gap: var(--espaciado-sm);
}

.drawer-seccion__titulo {
  margin: 0;
  font-size: var(--fuente-secundario);
  font-weight: var(--peso-fuerte);
  color: var(--color-texto);
}

/* Tarjetas de aportes */
.drawer-seccion__cards-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: var(--espaciado-md);
}

.tarjeta-aporte {
  padding: var(--espaciado-md) var(--espaciado-lg);
  background: var(--color-superficie);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio-md);
  display: flex;
  flex-direction: column;
  gap: var(--espaciado-xs);
}

.tarjeta-aporte__header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.tarjeta-aporte__curso {
  font-size: var(--fuente-pequeno);
  font-weight: var(--peso-fuerte);
  color: var(--color-texto);
}

.tarjeta-aporte__nivel-badge {
  padding: var(--espaciado-xs) var(--espaciado-sm);
  border-radius: var(--radio-pill);
  font-size: var(--fuente-pequeno);
  font-weight: var(--peso-enfasis);
  text-transform: uppercase;
}
.tarjeta-aporte__nivel-badge--ad {
  background: var(--logro-ad-fondo);
  color: var(--logro-ad-texto);
}
.tarjeta-aporte__nivel-badge--a {
  background: var(--logro-a-fondo);
  color: var(--logro-a-texto);
}
.tarjeta-aporte__nivel-badge--b {
  background: var(--logro-b-fondo);
  color: var(--logro-b-texto);
}
.tarjeta-aporte__nivel-badge--c {
  background: var(--logro-c-fondo);
  color: var(--logro-c-texto);
}
.tarjeta-aporte__nivel-badge--exon {
  background: var(--logro-exonerado-fondo);
  color: var(--logro-exonerado-texto);
}
.tarjeta-aporte__nivel-badge--pend {
  background: var(--estado-pendiente-fondo);
  color: var(--estado-pendiente-texto);
}

.tarjeta-aporte__titulo {
  font-size: var(--fuente-pequeno);
  color: var(--color-texto);
  line-height: 1.3;
}

.tarjeta-aporte__footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: var(--fuente-pequeno);
  color: var(--color-texto-secundario);
  margin-top: var(--espaciado-xs);
}

/* Caja de moda */
.caja-moda {
  padding: var(--espaciado-lg) var(--espaciado-xl);
  background: var(--color-fondo);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio-md);
  display: grid;
  gap: var(--espaciado-md);
}

.caja-moda__header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.caja-moda__label {
  font-size: var(--fuente-pequeno);
  color: var(--color-texto-secundario);
  font-weight: var(--peso-enfasis);
}

.caja-moda__resumen {
  font-size: var(--fuente-secundario);
  color: var(--color-primario);
}

.caja-moda__votos-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: var(--espaciado-sm);
}

.caja-moda__voto-col {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: var(--espaciado-sm);
  background: var(--color-superficie);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio-sm);
}
.caja-moda__voto-col--activo {
  border-color: var(--color-primario-35);
  background: var(--color-primario-10);
}
.caja-moda__voto-col--ganador {
  border-color: var(--color-exito);
  background: var(--color-exito-10);
}

.caja-moda__voto-letra {
  font-size: var(--fuente-secundario);
  font-weight: var(--peso-fuerte);
  color: var(--color-texto);
}
.caja-moda__voto-cant {
  font-size: var(--fuente-pequeno);
  color: var(--color-icono-utilitario);
}

.caja-moda__normativa {
  display: flex;
  align-items: flex-start;
  gap: var(--espaciado-sm);
  font-size: var(--fuente-pequeno);
  color: var(--color-texto-secundario);
  line-height: 1.4;
  border-top: 1px dashed var(--color-borde-campo);
  padding-top: var(--espaciado-sm);
}

/* Selector de tarjetas nivel */
.selector-tarjetas-nivel {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: var(--espaciado-sm);
}

.tarjeta-opc-nivel {
  display: flex;
  flex-direction: column;
  padding: var(--espaciado-md);
  background: var(--color-superficie);
  border: 1.5px solid var(--color-borde);
  border-radius: var(--radio-md);
  cursor: pointer;
  text-align: left;
  transition: all var(--transicion-hover) ease;
}
.tarjeta-opc-nivel:hover:not(:disabled) {
  border-color: var(--color-borde-campo);
}
.tarjeta-opc-nivel--seleccionada {
  border-color: var(--color-primario) !important;
  background: var(--color-primario-8) !important;
}
.tarjeta-opc-nivel--sugerida:not(.tarjeta-opc-nivel--seleccionada) {
  border-color: var(--color-exito-35);
}

.tarjeta-opc-nivel__top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: var(--espaciado-xs);
}

.tarjeta-opc-nivel__letra {
  font-size: var(--fuente-titulo-3);
  font-weight: var(--peso-fuerte);
  color: var(--color-texto);
}

.tarjeta-opc-nivel__tag-sugerido {
  font-size: var(--fuente-pequeno);
  font-weight: var(--peso-enfasis);
  padding: 2px var(--espaciado-xs);
  background: var(--estado-activo-fondo);
  color: var(--estado-activo-texto);
  border-radius: var(--radio-xs);
  text-transform: uppercase;
}

.tarjeta-opc-nivel__titulo {
  font-size: var(--fuente-pequeno);
  color: var(--color-texto);
}

.tarjeta-opc-nivel__sub {
  font-size: var(--fuente-pequeno);
  color: var(--color-texto-secundario);
}

/* Justificación */
.campo-justificacion {
  display: flex;
  flex-direction: column;
  gap: var(--espaciado-xs);
}

.campo-justificacion__label {
  font-size: var(--fuente-secundario);
  font-weight: var(--peso-medio);
  color: var(--color-texto);
}

.campo-justificacion__obligatorio {
  color: var(--color-error);
  font-weight: var(--peso-enfasis);
  font-size: var(--fuente-pequeno);
}

.campo-justificacion__opcional {
  color: var(--color-texto-secundario);
  font-weight: var(--peso-normal);
  font-size: var(--fuente-pequeno);
}

.campo-justificacion__textarea {
  width: 100%;
  padding: var(--espaciado-sm) var(--espaciado-md);
  border: 1px solid var(--color-borde-campo);
  border-radius: var(--radio-sm);
  font-size: var(--fuente-secundario);
  font-family: inherit;
  resize: vertical;
}
.campo-justificacion__textarea:focus {
  outline: none;
  border-color: var(--color-primario);
  box-shadow: var(--anillo-foco);
}

.drawer-error {
  display: flex;
  align-items: center;
  gap: var(--espaciado-sm);
  padding: var(--espaciado-sm) var(--espaciado-md);
  background: var(--color-error-10);
  border: 1px solid var(--color-error-35);
  border-left: 4px solid var(--color-error);
  border-radius: var(--radio-sm);
  color: var(--color-error);
  font-size: var(--fuente-pequeno);
}

.drawer-auditoria {
  display: flex;
  align-items: center;
  gap: var(--espaciado-xs);
  font-size: var(--fuente-pequeno);
  color: var(--color-texto-secundario);
  font-style: italic;
}

.drawer-panel__footer {
  display: flex;
  justify-content: flex-end;
  gap: var(--espaciado-sm);
  padding: var(--espaciado-lg) var(--espaciado-2xl);
  border-top: 1px solid var(--color-borde);
  background: var(--color-fondo);
}
</style>
