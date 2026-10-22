<script setup lang="ts">
import { computed, ref, useId } from 'vue';
import { Scale } from '@lucide/vue';
import type { ResumenPonderacionesApiDto } from '../../types/EntregablesApi';
import PonderacionDistribucion from './PonderacionDistribucion.vue';

const props = defineProps<{ resumen: ResumenPonderacionesApiDto }>();
const tituloId = useId();
const leyenda = ref<HTMLUListElement | null>(null);
// El resumen ya contiene las raíces en orden; no se aplanan sus descendientes.
const totalPesoVisual = computed(() =>
  props.resumen.entregables.reduce((total, item) => total + item.pesoComponente, 0),
);
const colores = [
  'var(--color-primario)',
  'var(--color-exito)',
  'var(--color-advertencia-texto)',
  'var(--color-info)',
  'var(--color-error)',
  'var(--color-secundario)',
];
function colorSegmento(indice: number): string {
  return colores[indice % colores.length]!;
}
function enfocarLeyenda(indice: number): void {
  (leyenda.value?.children.item(indice) as HTMLElement | null)?.focus();
}
</script>

<template>
  <section class="ponderaciones-resumen academico-panel" :aria-labelledby="tituloId">
    <header class="academico-barra">
      <div>
        <h2 :id="tituloId">
          <Scale :size="22" aria-hidden="true" /> Distribución de ponderaciones
        </h2>
        <p class="academico-ayuda">Cuánto aporta cada entregable al promedio del periodo.</p>
      </div>
      <dl class="ponderaciones-resumen__totales">
        <div>
          <dt>Suma de pesos</dt>
          <dd>{{ resumen.totalPesoPadres }}</dd>
        </div>
        <div>
          <dt>Entregables raíz</dt>
          <dd>{{ resumen.cantidadEntregables }}</dd>
        </div>
      </dl>
    </header>
    <div class="ponderaciones-resumen__formula">
      <h3>Fórmula del periodo</h3>
      <p>{{ resumen.formulaTexto }}</p>
      <span>La fórmula combina las notas según el peso de cada entregable.</span>
    </div>
    <p class="academico-ayuda">
      Los pesos indican importancia relativa y no necesitan sumar 100. La barra muestra la
      participación de cada entregable en el curso, no el avance de calificación.
    </p>
    <div v-if="resumen.entregables.length" class="ponderaciones-resumen__distribucion">
      <div
        class="ponderaciones-resumen__barra"
        role="group"
        aria-label="Participación de los entregables raíz en el periodo"
      >
        <button
          v-for="(item, indice) in resumen.entregables"
          :key="item.id"
          type="button"
          class="ponderaciones-resumen__segmento"
          :tabindex="item.pesoComponente > 0 ? 0 : -1"
          :style="{
            flexGrow: totalPesoVisual > 0 ? (item.pesoComponente / totalPesoVisual) * 100 : 0,
            backgroundColor: colorSegmento(indice),
          }"
          :aria-label="`Ver en la leyenda: ${indice + 1}. ${item.titulo}, peso ${item.pesoComponente}, ${item.porcentajeRelativo} %`"
          :aria-controls="`${tituloId}-entregable-${indice}`"
          :title="`${indice + 1}. ${item.titulo} · Peso ${item.pesoComponente} · ${item.porcentajeRelativo} %`"
          @click="enfocarLeyenda(indice)"
        >
          <span aria-hidden="true">{{ indice + 1 }}</span>
        </button>
      </div>
      <p v-if="totalPesoVisual <= 0" class="academico-ayuda">
        La barra no tiene participación asignada porque la suma de pesos es 0.
      </p>
      <p class="academico-ayuda">Cada número identifica un entregable en la leyenda.</p>
      <ul
        ref="leyenda"
        class="ponderaciones-resumen__lista"
        aria-label="Distribución por entregable"
      >
        <PonderacionDistribucion
          v-for="(item, indice) in resumen.entregables"
          :id="`${tituloId}-entregable-${indice}`"
          :key="item.id"
          :item="item"
          :numero="indice + 1"
          :color="colorSegmento(indice)"
          tabindex="-1"
        />
      </ul>
    </div>
    <p v-else class="academico-ayuda">
      La distribución estará disponible cuando se registren entregables.
    </p>
  </section>
</template>

<style scoped>
.ponderaciones-resumen {
  display: grid;
  gap: var(--espacio-xl);
}
.ponderaciones-resumen > *,
.academico-barra > div {
  min-width: 0;
}
h2 {
  display: flex;
  align-items: center;
  gap: var(--espacio-sm);
  overflow-wrap: anywhere;
}
h2 svg {
  color: var(--color-primario);
  flex-shrink: 0;
}
.ponderaciones-resumen__totales {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espacio-xxl);
  margin: 0;
}
.ponderaciones-resumen__totales div {
  display: grid;
  gap: var(--espacio-xs);
}
dt {
  color: var(--color-texto-secundario);
  font-size: var(--texto-pequeno);
}
dd {
  margin: 0;
  color: var(--color-primario);
  font-size: var(--texto-seccion);
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}
.ponderaciones-resumen__formula {
  display: grid;
  gap: var(--espacio-sm);
  padding: var(--espacio-xl);
  background: var(--color-primario-suave);
  border-left: var(--espacio-xs) solid var(--color-primario);
  border-radius: var(--radio);
}
.ponderaciones-resumen__formula h3 {
  font-size: var(--texto-secundario);
  color: var(--color-primario);
}
.ponderaciones-resumen__formula p {
  font-size: var(--texto-subtitulo);
  font-weight: 500;
  overflow-wrap: anywhere;
  font-variant-numeric: tabular-nums;
}
.ponderaciones-resumen__formula span {
  font-size: var(--texto-secundario);
  color: var(--color-texto-secundario);
}
.ponderaciones-resumen__lista {
  padding: 0;
  margin: 0;
}
.ponderaciones-resumen__distribucion {
  display: grid;
  gap: var(--espacio-md);
  min-width: 0;
}
.ponderaciones-resumen__barra {
  display: flex;
  width: 100%;
  height: var(--alto-control);
  overflow: hidden;
  background: var(--color-deshabilitado);
  border-radius: var(--radio);
}
.ponderaciones-resumen__segmento {
  /* Base cero y sin ancho mínimo: incluso los pesos pequeños conservan su proporción. */
  flex-basis: 0;
  min-width: 0;
  padding: 0;
  border: 0;
  overflow: hidden;
  cursor: pointer;
  color: var(--color-texto-inverso);
  font-size: var(--texto-pequeno);
  font-weight: 700;
}
.ponderaciones-resumen__segmento span {
  display: block;
  width: fit-content;
  margin: auto;
  padding: 0 var(--espacio-xs);
  background: var(--color-texto);
  border-radius: var(--radio);
}
.ponderaciones-resumen__segmento:hover,
.ponderaciones-resumen__segmento:focus-visible {
  outline: 2px solid var(--color-texto-inverso);
  outline-offset: -4px;
  box-shadow: inset 0 0 0 2px var(--color-texto);
}
@media (max-width: 600px) {
  h2 {
    align-items: flex-start;
  }
  .ponderaciones-resumen__formula {
    padding: var(--espacio-lg);
  }
  .ponderaciones-resumen__formula p {
    font-size: var(--texto-normal);
  }
}
</style>
