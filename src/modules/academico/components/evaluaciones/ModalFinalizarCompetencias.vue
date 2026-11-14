<script setup lang="ts">
import { computed } from 'vue';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Info,
  Lock,
  ShieldAlert,
} from '@lucide/vue';
import BaseBoton from '@/shared/components/forms/BaseBoton.vue';
import BaseModal from '@/shared/components/overlays/BaseModal.vue';
import type { CompetenciaBimestreResumen } from '../../types/ConsolidacionCompetencias';

interface Props {
  areaNombre: string;
  periodoNombre: string;
  gradoSeccion: string;
  docenteNombre: string;
  competencias: CompetenciaBimestreResumen[];
  finalizando?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  finalizando: false,
});

const abierto = defineModel<boolean>('abierto', { default: false });

const emit = defineEmits<{
  confirmar: [];
}>();

const empatesTotales = computed(() =>
  props.competencias.reduce((acc, c) => acc + c.empatesCriticos, 0),
);

const estudiantesValidados = computed(() =>
  props.competencias.reduce((acc, c) => acc + c.estudiantesValidados, 0),
);

const totalEstudiantesRequeridos = computed(() =>
  props.competencias.reduce(
    (acc, c) => acc + (c.trabajadaEnBimestre ? c.totalEstudiantes : 0),
    0,
  ),
);

const puedeFinalizar = computed(() => {
  return (
    empatesTotales.value === 0 &&
    totalEstudiantesRequeridos.value > 0 &&
    estudiantesValidados.value === totalEstudiantesRequeridos.value
  );
});

function cerrar(): void {
  abierto.value = false;
}
</script>

<template>
  <BaseModal
    v-model="abierto"
    :titulo="`¿Confirmar la finalización de competencias de ${areaNombre}?`"
    tamano="amplio"
    @cerrar="cerrar"
  >
    <div class="modal-fin-comp">
      <!-- Contexto -->
      <p class="modal-fin-comp__subtitulo">
        {{ periodoNombre }} · {{ gradoSeccion }}
      </p>

      <!-- Alerta Bloqueante si hay empates o pendientes -->
      <div v-if="!puedeFinalizar" class="alerta-bloqueo" role="alert">
        <div class="alerta-bloqueo__icono">
          <AlertTriangle :size="20" aria-hidden="true" />
        </div>
        <div class="alerta-bloqueo__contenido">
          <h4>No se puede finalizar la fase de competencias</h4>
          <p v-if="empatesTotales > 0">
            Aún existen <strong>{{ empatesTotales }} empate(s) crítico(s) bimodal(es)</strong> que requieren
            resolución colegiada del docente con justificación antes de proceder.
          </p>
          <p v-else>
            Existen estudiantes con calificaciones pendientes ({{ estudiantesValidados }} de {{ totalEstudiantesRequeridos }} validados).
          </p>
        </div>
      </div>

      <!-- Advertencia de Inmutabilidad Normativa -->
      <div v-else class="alerta-inmutabilidad" role="status">
        <div class="alerta-inmutabilidad__icono">
          <ShieldAlert :size="20" aria-hidden="true" />
        </div>
        <div class="alerta-inmutabilidad__contenido">
          <h4>Advertencia de Inmutabilidad Normativa</h4>
          <p>
            Al finalizar esta fase colegiada, los calificativos cualitativos oficiales de las
            competencias evaluadas quedarán consolidados y en <strong>modo SOLO LECTURA</strong>.
            Ningún docente del área podrá modificar los niveles finales ni agregar nuevas evidencias para el {{ periodoNombre }}.
          </p>
        </div>
      </div>

      <!-- Alcance Institucional -->
      <div class="nota-alcance">
        <Info :size="16" class="nota-alcance__icono" aria-hidden="true" />
        <div class="nota-alcance__texto">
          <strong>Alcance Institucional:</strong> La finalización colegiada de competencias
          NO representa el cierre general del bimestre ni genera la libreta oficial. El cierre bimestral y emisión
          de actas es potestad exclusiva de la Dirección General.
        </div>
      </div>

      <!-- Resumen de Competencias a Sellar -->
      <section class="resumen-sello" aria-labelledby="titulo-resumen-sello">
        <h4 id="titulo-resumen-sello" class="resumen-sello__titulo">
          Resumen de resultados a sellar
        </h4>

        <div class="resumen-sello__lista">
          <div
            v-for="c in competencias"
            :key="c.competenciaId"
            class="resumen-sello__item"
          >
            <div class="resumen-sello__item-izq">
              <span class="punto" :class="c.trabajadaEnBimestre ? 'punto--azul' : 'punto--gris'" aria-hidden="true" />
              <strong>{{ c.codigo }}:</strong>
              <span>{{ c.nombre }}</span>
            </div>

            <div class="resumen-sello__item-der">
              <span v-if="c.trabajadaEnBimestre" class="resumen-sello__tag-ok">
                <CheckCircle2 :size="13" aria-hidden="true" />
                {{ c.estudiantesValidados }}/{{ c.totalEstudiantes }} consensuados (100%)
              </span>
              <span v-else class="resumen-sello__tag-inactivo">
                Sin evaluación en este periodo
              </span>
            </div>
          </div>
        </div>

        <div class="resumen-sello__responsable">
          <Award :size="16" aria-hidden="true" />
          <span>
            Responsable del sellado: <strong>{{ docenteNombre }}</strong> (en representación del equipo colegiado de {{ areaNombre }}).
          </span>
        </div>
      </section>
    </div>

    <template #pie>
      <BaseBoton variante="secundario" @click="cerrar">
        Regresar a la matriz para revisar
      </BaseBoton>
      <BaseBoton
        variante="primario"
        :icono="Lock"
        :deshabilitado="!puedeFinalizar || finalizando"
        :cargando="finalizando"
        @click="emit('confirmar')"
      >
        Finalizar fase de competencias colegiada
      </BaseBoton>
    </template>
  </BaseModal>
</template>

<style scoped>
.modal-fin-comp {
  display: grid;
  gap: var(--espacio-md);
}

.modal-fin-comp__subtitulo {
  margin: 0;
  font-size: 0.875rem;
  color: var(--color-texto-secundario);
  font-weight: 500;
}

/* Alerta Bloqueo */
.alerta-bloqueo {
  display: flex;
  gap: var(--espacio-md);
  padding: 1rem;
  background: #fef2f2;
  border: 1px solid #fecaca;
  border-radius: 8px;
  color: #991b1b;
}
.alerta-bloqueo__icono {
  flex-shrink: 0;
  color: #dc2626;
  margin-top: 2px;
}
.alerta-bloqueo__contenido h4 {
  margin: 0;
  font-size: 0.875rem;
  font-weight: 700;
}
.alerta-bloqueo__contenido p {
  margin: 0.25rem 0 0;
  font-size: 0.8125rem;
}

/* Alerta Inmutabilidad */
.alerta-inmutabilidad {
  display: flex;
  gap: var(--espacio-md);
  padding: 1rem;
  background: #fff7ed;
  border: 1px solid #fed7aa;
  border-radius: 8px;
  color: #9a3412;
}
.alerta-inmutabilidad__icono {
  flex-shrink: 0;
  color: #ea580c;
  margin-top: 2px;
}
.alerta-inmutabilidad__contenido h4 {
  margin: 0;
  font-size: 0.875rem;
  font-weight: 700;
}
.alerta-inmutabilidad__contenido p {
  margin: 0.25rem 0 0;
  font-size: 0.8125rem;
  line-height: 1.4;
}

/* Nota de alcance */
.nota-alcance {
  display: flex;
  gap: var(--espacio-sm);
  padding: 0.75rem 1rem;
  background: #eff6ff;
  border: 1px solid #dbeafe;
  border-radius: 8px;
  font-size: 0.8125rem;
  color: #1e40af;
  line-height: 1.4;
}
.nota-alcance__icono {
  flex-shrink: 0;
  margin-top: 2px;
}

/* Resumen Sello */
.resumen-sello {
  background: #f8fafc;
  border: 1px solid var(--color-borde);
  border-radius: 8px;
  padding: 1rem;
  display: grid;
  gap: var(--espacio-sm);
}

.resumen-sello__titulo {
  margin: 0;
  font-size: 0.8125rem;
  font-weight: 700;
  color: #475569;
  text-transform: uppercase;
}

.resumen-sello__lista {
  display: grid;
  gap: 0.5rem;
}

.resumen-sello__item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 0.5rem 0.75rem;
  background: var(--color-superficie);
  border: 1px solid #e2e8f0;
  border-radius: 6px;
  font-size: 0.8125rem;
}

.resumen-sello__item-izq {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  color: #1e293b;
}

.resumen-sello__tag-ok {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
  color: #15803d;
  font-weight: 600;
  font-size: 0.75rem;
}

.resumen-sello__tag-inactivo {
  color: #94a3b8;
  font-size: 0.75rem;
  font-style: italic;
}

.resumen-sello__responsable {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  font-size: 0.75rem;
  color: #475569;
  border-top: 1px dashed #cbd5e1;
  padding-top: 0.625rem;
  margin-top: 0.25rem;
}

.punto {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  display: inline-block;
  flex-shrink: 0;
}
.punto--azul { background: #2563eb; }
.punto--gris { background: #94a3b8; }
</style>
