<script setup lang="ts">
import { computed } from 'vue';
import { CircleCheck, CircleDashed, ClipboardCheck, Eye, FileText } from '@lucide/vue';

import BaseBoton from '@/shared/components/forms/BaseBoton.vue';
import type { HojaCursoNotas } from '../../types/EvaluacionesNotas';
import { formatearFecha } from '../../utils/periodosEtiquetas';

interface Props {
  hoja: HojaCursoNotas;
  /** Participación de la hoja dentro de su grupo. */
  porcentaje: number;
  puedeRegistrar: boolean;
}

const props = defineProps<Props>();
const emit = defineEmits<{ abrir: [] }>();

const faltantes = computed(() => props.hoja.pendientes + props.hoja.noVerificables);
const completo = computed(
  () => faltantes.value === 0 && props.hoja.total + props.hoja.exonerados > 0,
);
const avance = computed(() =>
  props.hoja.total ? Math.floor((props.hoja.calificados * 100) / props.hoja.total) : 0,
);
const editable = computed(() => props.puedeRegistrar && props.hoja.estado === 'HABILITADO');
</script>

<template>
  <article
    class="hoja"
    :class="{ 'hoja--completa': completo, 'hoja--cerrada': hoja.estado === 'CERRADO' }"
  >
    <div class="hoja__superior">
      <span class="hoja__tipo"><FileText :size="16" aria-hidden="true" /> Entregable · Hoja</span>
      <span class="hoja__peso">Ponderación: {{ porcentaje }}%</span>
    </div>
    <h4>{{ hoja.titulo }}</h4>
    <p class="hoja__descripcion">{{ hoja.descripcion || 'Sin descripción' }}</p>

    <div class="hoja__competencia">
      <span>Competencia asociada</span>
      <p v-if="hoja.competencia">
        <CircleCheck :size="15" aria-hidden="true" /> {{ hoja.competencia.nombre }}
      </p>
      <p v-else class="hoja__sin-competencia">
        <CircleDashed :size="15" aria-hidden="true" /> Sin competencia asociada
      </p>
    </div>

    <div class="hoja__avance">
      <span class="hoja__estado" :class="completo ? 'hoja__estado--ok' : 'hoja__estado--pendiente'">
        {{ completo ? 'Completo (0 pendientes)' : `${faltantes} pendientes` }}
      </span>
      <span class="hoja__conteo">{{ hoja.calificados }} de {{ hoja.total }} calificados</span>
    </div>
    <div
      class="hoja__barra"
      role="progressbar"
      :aria-valuenow="avance"
      aria-valuemin="0"
      aria-valuemax="100"
      :aria-label="`Progreso de calificación de ${hoja.titulo}`"
    >
      <span :style="{ width: `${avance}%` }" />
    </div>
    <p class="hoja__fecha">Fecha límite: {{ formatearFecha(hoja.fechaLimite) }}</p>

    <BaseBoton
      :variante="editable ? 'primario' : 'secundario'"
      :icono="editable ? ClipboardCheck : Eye"
      @click="emit('abrir')"
    >
      {{ editable ? 'Registrar notas' : 'Consultar notas' }}
    </BaseBoton>
  </article>
</template>

<style scoped>
.hoja {
  display: grid;
  gap: var(--espaciado-sm);
  align-content: start;
  padding: var(--espaciado-lg);
  border: 1px solid var(--color-borde);
  border-top: 4px solid var(--color-primario);
  border-radius: var(--radio-md);
  background: var(--color-superficie);
  box-shadow: var(--sombra-sm);
}
.hoja--completa {
  border-top-color: var(--color-exito);
}
.hoja--cerrada {
  border-top-color: var(--color-deshabilitado-texto);
}
.hoja__superior {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: var(--espaciado-sm);
}
.hoja__tipo {
  display: inline-flex;
  gap: var(--espaciado-xs);
  align-items: center;
  color: var(--color-primario);
  font-size: var(--fuente-pequeno);
  font-weight: var(--peso-fuerte);
}
.hoja__peso {
  padding: 2px var(--espaciado-sm);
  border-radius: var(--radio-xs);
  background: var(--color-superficie-neutra);
  color: var(--color-texto-secundario);
  font-size: var(--fuente-pequeno);
  font-weight: var(--peso-enfasis);
}
h4 {
  margin: 0;
  font-size: var(--fuente-cuerpo);
  font-weight: var(--peso-enfasis);
}
.hoja__descripcion {
  margin: 0;
  color: var(--color-texto-secundario);
  font-size: var(--fuente-secundario);
}
.hoja__competencia {
  padding: var(--espaciado-sm) var(--espaciado-md);
  border-radius: var(--radio-sm);
  background: var(--color-fondo);
}
.hoja__competencia span {
  color: var(--color-texto-secundario);
  font-size: var(--fuente-pequeno);
  font-weight: var(--peso-fuerte);
}
.hoja__competencia p {
  display: flex;
  gap: var(--espaciado-xs);
  margin: 2px 0 0;
  color: var(--color-exito);
  font-size: var(--fuente-secundario);
  font-weight: var(--peso-medio);
}
.hoja__competencia svg {
  flex: none;
  margin-top: 2px;
}
.hoja__competencia p.hoja__sin-competencia {
  color: var(--color-texto-secundario);
}
.hoja__avance {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: var(--espaciado-xs);
  align-items: center;
  font-size: var(--fuente-pequeno);
}
.hoja__estado {
  padding: var(--espaciado-xs) var(--espaciado-sm);
  border-radius: var(--radio-pill);
  font-weight: var(--peso-enfasis);
  text-transform: uppercase;
}
.hoja__estado--ok {
  background: var(--estado-activo-fondo);
  color: var(--estado-activo-texto);
}
.hoja__estado--pendiente {
  background: var(--estado-pendiente-fondo);
  color: var(--estado-pendiente-texto);
}
.hoja__conteo,
.hoja__fecha {
  margin: 0;
  color: var(--color-texto-secundario);
  font-size: var(--fuente-pequeno);
}
.hoja__barra {
  overflow: hidden;
  height: 6px;
  border-radius: var(--radio-pill);
  background: var(--color-borde);
}
.hoja__barra span {
  display: block;
  height: 100%;
  background: var(--color-primario);
}
.hoja--completa .hoja__barra span {
  background: var(--color-exito);
}
</style>
