<script setup lang="ts">
import { useId } from 'vue';
import { Scale } from '@lucide/vue';
import type { ResumenPonderacionesApiDto } from '../../types/EntregablesApi';
import PonderacionDistribucion from './PonderacionDistribucion.vue';

defineProps<{ resumen: ResumenPonderacionesApiDto }>();
const tituloId = useId();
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
      Los pesos indican importancia relativa y no necesitan sumar 100. Las barras muestran la
      participación de cada entregable en el curso, no el avance de calificación.
    </p>
    <ul
      v-if="resumen.entregables.length"
      class="ponderaciones-resumen__lista"
      aria-label="Distribución por entregable"
    >
      <PonderacionDistribucion v-for="item in resumen.entregables" :key="item.id" :item="item" />
    </ul>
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
h2 {
  display: flex;
  align-items: center;
  gap: var(--espacio-sm);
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
