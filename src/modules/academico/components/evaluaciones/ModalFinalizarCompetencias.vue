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
  props.competencias.reduce((acc, c) => acc + (c.estudiantesValidados + c.exonerados), 0),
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
    :titulo="`¿Guardar la consolidación de competencias de ${areaNombre}?`"
    tamano="amplio"
    @cerrar="cerrar"
  >
    <div class="modal-fin-comp">
      <!-- Contexto -->
      <p class="modal-fin-comp__subtitulo">
        {{ periodoNombre }} · {{ gradoSeccion }}
      </p>

      <!-- Alerta bloqueante si hay empates, pendientes o cursos sin cerrar -->
      <div v-if="!puedeFinalizar" class="alerta-bloqueo" role="alert">
        <div class="alerta-bloqueo__icono">
          <AlertTriangle :size="20" aria-hidden="true" />
        </div>
        <div class="alerta-bloqueo__contenido">
          <h4>No se puede guardar la consolidación todavía</h4>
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
            Esta acción registra y sella la nota final por competencia usando los aportes
            ponderados y la moda del área. Una vez guardada la consolidación, los resultados de
            este curso quedarán en modo solo lectura para el {{ periodoNombre }}.
          </p>
        </div>
      </div>

      <!-- Alcance Institucional -->
      <div class="nota-alcance">
        <Info :size="16" class="nota-alcance__icono" aria-hidden="true" />
        <div class="nota-alcance__texto">
          <strong>Alcance Institucional:</strong> La consolidación colegiada de competencias
          NO representa el cierre general del bimestre ni genera la libreta oficial. El cierre bimestral y emisión
          de actas es potestad exclusiva de la Dirección General.
        </div>
      </div>

      <!-- Resumen de Competencias a Sellar -->
      <section class="resumen-sello" aria-labelledby="titulo-resumen-sello">
        <h4 id="titulo-resumen-sello" class="resumen-sello__titulo">
          Resumen de resultados a guardar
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
                {{ c.estudiantesValidados + c.exonerados }}/{{ c.totalEstudiantes }} consensuados (100%)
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
            Responsable del registro: <strong>{{ docenteNombre }}</strong> (en representación del equipo colegiado de {{ areaNombre }}).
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
        Guardar consolidación de competencias
      </BaseBoton>
    </template>
  </BaseModal>
</template>

<style scoped>
.modal-fin-comp {
  display: grid;
  gap: var(--espaciado-md);
}

.modal-fin-comp__subtitulo {
  margin: 0;
  font-size: var(--fuente-secundario);
  color: var(--color-texto-secundario);
  font-weight: var(--peso-medio);
}

/* Alerta Bloqueo */
.alerta-bloqueo {
  display: flex;
  gap: var(--espaciado-md);
  padding: var(--espaciado-lg);
  background: var(--color-error-10);
  border: 1px solid var(--color-error-35);
  border-left: 4px solid var(--color-error);
  border-radius: var(--radio-md);
  color: var(--color-error);
}
.alerta-bloqueo__icono {
  flex-shrink: 0;
  color: var(--color-error);
  margin-top: 2px;
}
.alerta-bloqueo__contenido h4 {
  margin: 0;
  font-size: var(--fuente-secundario);
  font-weight: var(--peso-fuerte);
}
.alerta-bloqueo__contenido p {
  margin: var(--espaciado-xs) 0 0;
  font-size: var(--fuente-pequeno);
}

/* Alerta Inmutabilidad */
.alerta-inmutabilidad {
  display: flex;
  gap: var(--espaciado-md);
  padding: var(--espaciado-lg);
  background: var(--color-advertencia-10);
  border: 1px solid var(--color-advertencia-35);
  border-left: 4px solid var(--color-advertencia);
  border-radius: var(--radio-md);
  color: var(--color-advertencia-texto);
}
.alerta-inmutabilidad__icono {
  flex-shrink: 0;
  color: var(--color-advertencia);
  margin-top: 2px;
}
.alerta-inmutabilidad__contenido h4 {
  margin: 0;
  font-size: var(--fuente-secundario);
  font-weight: var(--peso-fuerte);
}
.alerta-inmutabilidad__contenido p {
  margin: var(--espaciado-xs) 0 0;
  font-size: var(--fuente-pequeno);
  line-height: 1.4;
}

/* Nota de alcance */
.nota-alcance {
  display: flex;
  gap: var(--espaciado-sm);
  padding: var(--espaciado-md) var(--espaciado-lg);
  background: var(--color-primario-10);
  border: 1px solid var(--color-primario-15);
  border-radius: var(--radio-md);
  font-size: var(--fuente-pequeno);
  color: var(--color-primario);
  line-height: 1.4;
}
.nota-alcance__icono {
  flex-shrink: 0;
  margin-top: 2px;
}

/* Resumen Sello */
.resumen-sello {
  background: var(--color-fondo);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio-md);
  padding: var(--espaciado-lg);
  display: grid;
  gap: var(--espaciado-sm);
}

.resumen-sello__titulo {
  margin: 0;
  font-size: var(--fuente-pequeno);
  font-weight: var(--peso-fuerte);
  color: var(--color-icono-utilitario);
}

.resumen-sello__lista {
  display: grid;
  gap: var(--espaciado-sm);
}

.resumen-sello__item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: var(--espaciado-sm) var(--espaciado-md);
  background: var(--color-superficie);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio-sm);
  font-size: var(--fuente-pequeno);
}

.resumen-sello__item-izq {
  display: flex;
  align-items: center;
  gap: var(--espaciado-sm);
  color: var(--color-texto);
}

.resumen-sello__tag-ok {
  display: inline-flex;
  align-items: center;
  gap: var(--espaciado-xs);
  color: var(--color-exito);
  font-weight: var(--peso-enfasis);
  font-size: var(--fuente-pequeno);
}

.resumen-sello__tag-inactivo {
  color: var(--color-deshabilitado-texto);
  font-size: var(--fuente-pequeno);
  font-style: italic;
}

.resumen-sello__responsable {
  display: flex;
  align-items: center;
  gap: var(--espaciado-sm);
  font-size: var(--fuente-pequeno);
  color: var(--color-icono-utilitario);
  border-top: 1px dashed var(--color-borde-campo);
  padding-top: var(--espaciado-sm);
  margin-top: var(--espaciado-xs);
}

.punto {
  width: var(--espaciado-sm);
  height: var(--espaciado-sm);
  border-radius: var(--radio-circulo);
  display: inline-block;
  flex-shrink: 0;
}
.punto--azul { background: var(--color-primario); }
.punto--gris { background: var(--color-deshabilitado-texto); }
</style>
