<script setup lang="ts">
import { computed, ref, useId } from 'vue';
import { Calculator, Info, Scale } from '@lucide/vue';
import type { ResumenPonderacionesApiDto } from '../../types/EntregablesApi';
import PonderacionDistribucion from './PonderacionDistribucion.vue';

const props = defineProps<{ resumen: ResumenPonderacionesApiDto }>();
const tituloId = useId();
const leyenda = ref<HTMLUListElement | null>(null);

// El resumen ya contiene las raíces en orden; no se aplanan sus descendientes.
const totalPesoVisual = computed(() =>
  props.resumen.entregables.reduce((total, item) => total + item.pesoComponente, 0),
);

/**
 * Gama armónica institucional de azules para visualización de ponderaciones.
 * Proporciona variaciones tonales elegantes de la misma familia cromática.
 */
const paletaAzules = [
  '#1d4ed8', // Azul institucional corporativo
  '#0284c7', // Azul océano / sky intenso
  '#2563eb', // Azul real primario
  '#0369a1', // Azul cobalto profundo
  '#3b82f6', // Azul zafiro luminoso
  '#1e40af', // Azul marino institucional
  '#0ea5e9', // Azul cerúleo vibrante
  '#4338ca', // Azul índigo distinguido
  '#38bdf8', // Azul celeste moderno
];

function colorSegmento(indice: number): string {
  return paletaAzules[indice % paletaAzules.length]!;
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
          <div class="distribucion-icono-wrapper">
            <Scale :size="18" class="distribucion-icono" aria-hidden="true" />
          </div>
          Distribución de ponderaciones
        </h2>
        <p class="academico-ayuda">Cuánto aporta cada entregable al promedio del periodo.</p>
      </div>

      <div class="ponderaciones-resumen__derecha">
        <dl class="ponderaciones-resumen__totales">
          <div class="ponderaciones-resumen__kpi">
            <dt>Suma de pesos</dt>
            <dd>{{ resumen.totalPesoPadres }}</dd>
          </div>
          <div class="ponderaciones-resumen__kpi">
            <dt>Entregables raíz</dt>
            <dd>{{ resumen.cantidadEntregables }}</dd>
          </div>
        </dl>
        <slot name="acciones" />
      </div>
    </header>

    <div v-if="resumen.entregables.length" class="ponderaciones-resumen__distribucion">
      <!-- Barra proporcional con gradientes de la gama azul -->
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

      <!-- Tarjeta Matemática Formal de la Fórmula -->
      <div class="ponderaciones-resumen__formula">
        <div class="ponderaciones-resumen__formula-encabezado">
          <Calculator :size="15" class="ponderaciones-resumen__formula-icono" aria-hidden="true" />
          <h3>Fórmula del periodo</h3>
        </div>
        <p class="ponderaciones-resumen__formula-expresion">{{ resumen.formulaTexto }}</p>
        <span class="ponderaciones-resumen__formula-descripcion">
          La fórmula combina las notas según el peso de cada entregable.
        </span>
      </div>

      <!-- Banner sutil de regla pedagógica -->
      <div class="ponderaciones-resumen__aviso">
        <Info :size="15" class="ponderaciones-resumen__aviso-icono" aria-hidden="true" />
        <p class="academico-ayuda ponderaciones-resumen__aviso-texto">
          Los pesos indican importancia relativa y no necesitan sumar 100. La barra muestra la
          participación de cada entregable en el curso, no el avance de calificación. Cada número
          identifica un entregable en la leyenda.
        </p>
      </div>

      <p v-if="totalPesoVisual <= 0" class="academico-ayuda ponderaciones-resumen__alerta-cero">
        La barra no tiene participación asignada porque la suma de pesos es 0.
      </p>

      <!-- Lista estilizada de entregables con gama de azules -->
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
        <div class="ponderaciones-resumen__formula-encabezado">
          <Calculator :size="15" class="ponderaciones-resumen__formula-icono" aria-hidden="true" />
          <h3>Fórmula del periodo</h3>
        </div>
        <p class="ponderaciones-resumen__formula-expresion">
          {{ resumen.formulaTexto || 'Sin entregables publicados para este periodo' }}
        </p>
        <span class="ponderaciones-resumen__formula-descripcion">
          La fórmula oficial del periodo se generará cuando se publiquen los entregables.
        </span>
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
  gap: var(--espaciado-lg);
  background-color: var(--color-superficie);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio-md);
  padding: var(--espaciado-2xl);
  box-shadow: var(--sombra-sm);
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
  gap: var(--espaciado-lg);
  border-bottom: 1px solid var(--color-borde);
  padding-bottom: var(--espaciado-lg);
}

.ponderaciones-resumen__titulo-grupo {
  display: grid;
  gap: var(--espaciado-xs);
}

.distribucion-titulo {
  font-size: var(--fuente-titulo-3);
  font-weight: var(--peso-enfasis);
  color: var(--color-texto);
  margin: 0;
  display: flex;
  align-items: center;
  gap: var(--espaciado-sm);
}

.distribucion-icono-wrapper {
  display: flex;
  align-items: center;
  justify-content: center;
  width: var(--alto-control-sm);
  height: var(--alto-control-sm);
  border-radius: var(--radio-md);
  background: var(--color-primario-10);
  border: 1px solid var(--color-primario-15);
}

.distribucion-icono {
  color: var(--color-primario);
}

.ponderaciones-resumen__derecha {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: var(--espaciado-lg);
}

.ponderaciones-resumen__totales {
  display: flex;
  align-items: center;
  gap: var(--espaciado-md);
  margin: 0;
}

.ponderaciones-resumen__kpi {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  padding: var(--espaciado-xs) var(--espaciado-md);
  background: var(--color-fondo);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio-md);
  min-width: 90px;
}

.ponderaciones-resumen__kpi dt {
  color: var(--color-texto-secundario);
  font-size: var(--fuente-pequeno);
  font-weight: var(--peso-enfasis);
  margin: 0;
}

.ponderaciones-resumen__kpi dd {
  margin: 0;
  color: var(--color-primario);
  font-size: var(--fuente-titulo-3);
  font-weight: var(--peso-fuerte);
  font-variant-numeric: tabular-nums;
  line-height: 1.2;
}

.ponderaciones-resumen__distribucion {
  display: grid;
  gap: var(--espaciado-lg);
  min-width: 0;
}

/* Barra de Participación Proporcional */
.ponderaciones-resumen__barra {
  display: flex;
  width: 100%;
  height: var(--alto-control);
  overflow: hidden;
  background: var(--color-superficie-neutra);
  border-radius: var(--radio-md);
  border: 1px solid var(--color-borde);
}

.ponderaciones-resumen__segmento {
  flex-basis: 0;
  min-width: 0;
  padding: 0;
  border: 0;
  border-right: 2px solid var(--color-superficie);
  overflow: hidden;
  cursor: pointer;
  color: var(--color-texto-inverso);
  font-size: var(--fuente-pequeno);
  font-weight: var(--peso-fuerte);
  transition: filter var(--transicion-hover) ease, opacity var(--transicion-hover) ease;
  position: relative;
}

.ponderaciones-resumen__segmento:last-child {
  border-right: none;
}

.ponderaciones-resumen__segmento span {
  display: flex;
  align-items: center;
  justify-content: center;
  width: var(--icono-lg);
  height: var(--icono-lg);
  margin: auto;
  background: var(--color-superficie);
  color: var(--color-secundario);
  border-radius: var(--radio-circulo);
  font-size: var(--fuente-pequeno);
  font-weight: var(--peso-fuerte);
  box-shadow: var(--sombra-sm);
}

.ponderaciones-resumen__segmento:hover,
.ponderaciones-resumen__segmento:focus-visible {
  filter: brightness(1.12);
  outline: var(--contorno-foco);
  outline-offset: -2px;
  z-index: 1;
}

/* Tarjeta Matemática de Fórmula */
.ponderaciones-resumen__formula {
  display: grid;
  gap: var(--espaciado-xs);
  padding: var(--espaciado-md) var(--espaciado-lg);
  background: var(--color-fondo);
  border: 1px solid var(--color-borde);
  border-left: 4px solid var(--color-primario);
  border-radius: var(--radio-md);
}

.ponderaciones-resumen__formula-encabezado {
  display: flex;
  align-items: center;
  gap: var(--espaciado-xs);
}

.ponderaciones-resumen__formula-icono {
  color: var(--color-primario);
}

.ponderaciones-resumen__formula h3 {
  font-size: var(--fuente-pequeno);
  font-weight: var(--peso-fuerte);
  color: var(--color-primario);
  margin: 0;
}

.ponderaciones-resumen__formula-expresion {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: var(--fuente-secundario);
  font-weight: var(--peso-enfasis);
  color: var(--color-texto);
  background: var(--color-superficie);
  border: 1px solid var(--color-borde-campo);
  border-radius: var(--radio-sm);
  padding: var(--espaciado-sm) var(--espaciado-md);
  margin: var(--espaciado-xs) 0;
  overflow-wrap: anywhere;
  font-variant-numeric: tabular-nums;
}

.ponderaciones-resumen__formula-descripcion {
  font-size: var(--fuente-pequeno);
  color: var(--color-texto-secundario);
}

/* Aviso sutil de regla pedagógica */
.ponderaciones-resumen__aviso {
  display: flex;
  align-items: flex-start;
  gap: var(--espaciado-sm);
  padding: var(--espaciado-sm) var(--espaciado-md);
  background: var(--color-primario-8);
  border: 1px solid var(--color-primario-15);
  border-radius: var(--radio-md);
}

.ponderaciones-resumen__aviso-icono {
  color: var(--color-primario);
  flex-shrink: 0;
  margin-top: 1px;
}

.ponderaciones-resumen__aviso-texto {
  margin: 0;
  color: var(--color-primario);
  font-size: var(--fuente-pequeno);
  line-height: var(--interlineado-base);
}

.ponderaciones-resumen__alerta-cero {
  color: var(--color-advertencia-texto);
  font-size: var(--fuente-pequeno);
  margin: 0;
}

.ponderaciones-resumen__lista {
  padding: 0;
  margin: 0;
  display: grid;
  gap: var(--espaciado-sm);
}

.ponderaciones-resumen__vacio {
  display: grid;
  gap: var(--espaciado-lg);
}

@media (max-width: 640px) {
  .ponderaciones-resumen__cabecera {
    flex-direction: column;
    align-items: flex-start;
  }
  .ponderaciones-resumen__derecha {
    width: 100%;
    justify-content: space-between;
  }
}
</style>
