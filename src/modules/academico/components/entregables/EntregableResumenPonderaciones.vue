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
    <header class="academico-barra ponderaciones-resumen__cabecera">
      <div class="ponderaciones-resumen__titulo-grupo">
        <h2 :id="tituloId" class="distribucion-titulo">
          <Scale :size="20" class="distribucion-icono" aria-hidden="true" />
          Distribución de ponderaciones
        </h2>
        <p class="academico-ayuda">Cuánto aporta cada entregable al promedio del periodo.</p>
      </div>

      <div class="ponderaciones-resumen__derecha">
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
        <slot name="acciones" />
      </div>
    </header>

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

      <div class="ponderaciones-resumen__formula">
        <h3>Fórmula del periodo</h3>
        <p>{{ resumen.formulaTexto }}</p>
        <span>La fórmula combina las notas según el peso de cada entregable.</span>
      </div>

      <p class="academico-ayuda">
        Los pesos indican importancia relativa y no necesitan sumar 100. La barra muestra la
        participación de cada entregable en el curso, no el avance de calificación. Cada número
        identifica un entregable en la leyenda.
      </p>

      <p v-if="totalPesoVisual <= 0" class="academico-ayuda">
        La barra no tiene participación asignada porque la suma de pesos es 0.
      </p>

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
    <div v-else class="ponderaciones-resumen__vacio">
      <div class="ponderaciones-resumen__formula">
        <h3>Fórmula del periodo</h3>
        <p>{{ resumen.formulaTexto || 'Sin entregables publicados para este periodo' }}</p>
        <span>La fórmula oficial del periodo se generará cuando se publiquen los entregables.</span>
      </div>
      <p class="academico-ayuda">
        La distribución estará disponible cuando se publiquen los entregables.
      </p>
    </div>
  </section>
</template>

<style scoped>
.ponderaciones-resumen {
  display: grid;
  gap: var(--espacio-lg);
  background-color: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  padding: 24px 28px;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04);
}
.ponderaciones-resumen > *,
.academico-barra > div {
  min-width: 0;
}
.ponderaciones-resumen__cabecera {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 16px;
  border-bottom: none;
  padding-bottom: 0;
}
.distribucion-titulo {
  font-size: 18px;
  font-weight: 700;
  color: #0f172a;
  margin: 0;
  display: flex;
  align-items: center;
  gap: 8px;
}
.distribucion-icono {
  color: #1e40af;
}
.ponderaciones-resumen__derecha {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 20px;
}
.ponderaciones-resumen__totales {
  display: flex;
  align-items: center;
  gap: 24px;
  margin: 0;
}
.ponderaciones-resumen__totales div {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
dt {
  color: #64748b;
  font-size: 12px;
  font-weight: 500;
}
dd {
  margin: 0;
  color: #1e40af;
  font-size: 18px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  line-height: 1.1;
}
.ponderaciones-resumen__distribucion {
  display: grid;
  gap: var(--espacio-md);
  min-width: 0;
}
.ponderaciones-resumen__formula {
  display: grid;
  gap: var(--espacio-sm);
  padding: 16px 20px;
  background: #f8fafc;
  border-left: 4px solid #1e40af;
  border-radius: 6px;
  margin-top: 8px;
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
