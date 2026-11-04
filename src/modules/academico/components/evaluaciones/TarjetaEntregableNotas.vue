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
  gap: var(--espacio-sm);
  align-content: start;
  padding: var(--espacio-lg);
  border: 1px solid var(--color-borde);
  border-top: 3px solid var(--color-primario);
  border-radius: var(--radio);
  background: var(--color-superficie);
}
.hoja--completa {
  border-top-color: var(--color-exito);
}
.hoja--cerrada {
  border-top-color: #94a3b8;
}
.hoja__superior {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: var(--espacio-sm);
}
.hoja__tipo {
  display: inline-flex;
  gap: var(--espacio-xs);
  align-items: center;
  color: var(--color-primario);
  font-size: var(--texto-pequeno);
  font-weight: 700;
  text-transform: uppercase;
}
.hoja__peso {
  padding: 0 8px;
  border-radius: 4px;
  background: #f1f5f9;
  color: var(--color-texto-secundario);
  font-size: var(--texto-pequeno);
  font-weight: 600;
}
h4 {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
}
.hoja__descripcion {
  margin: 0;
  color: var(--color-texto-secundario);
  font-size: var(--texto-secundario);
}
.hoja__competencia {
  padding: var(--espacio-sm) var(--espacio-md);
  border-radius: 6px;
  background: #f8fafc;
}
.hoja__competencia span {
  color: var(--color-texto-secundario);
  font-size: 11px;
  font-weight: 700;
  text-transform: uppercase;
}
.hoja__competencia p {
  display: flex;
  gap: var(--espacio-xs);
  margin: 2px 0 0;
  color: var(--color-exito-texto);
  font-size: var(--texto-secundario);
  font-weight: 500;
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
  gap: var(--espacio-xs);
  align-items: center;
  font-size: var(--texto-pequeno);
}
.hoja__estado {
  padding: 1px 8px;
  border-radius: var(--radio-pildora);
  font-weight: 600;
}
.hoja__estado--ok {
  background: #f0fdf4;
  color: var(--color-exito-texto);
}
.hoja__estado--pendiente {
  background: #fffbeb;
  color: var(--color-advertencia-texto);
}
.hoja__conteo,
.hoja__fecha {
  margin: 0;
  color: var(--color-texto-secundario);
  font-size: var(--texto-pequeno);
}
.hoja__barra {
  overflow: hidden;
  height: 6px;
  border-radius: var(--radio-pildora);
  background: #e2e8f0;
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
