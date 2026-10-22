<script setup lang="ts">
import { computed } from 'vue';

// Modelo exclusivamente visual: consume los campos estructurados de raíces e hijos.
interface NodoDistribucion {
  id: string;
  titulo: string;
  pesoComponente: number;
  porcentajeRelativo?: number;
  porcentajeEnPadre?: number;
  porcentajeEfectivoCurso?: number;
  subEntregables?: NodoDistribucion[];
}
const props = withDefaults(defineProps<{ item: NodoDistribucion; hijo?: boolean }>(), {
  hijo: false,
});
const porcentaje = computed(() =>
  props.hijo ? props.item.porcentajeEfectivoCurso : props.item.porcentajeRelativo,
);
</script>

<template>
  <li class="distribucion" :class="{ 'distribucion--hijo': hijo }">
    <div class="distribucion__fila">
      <div class="distribucion__nombre">
        <span class="distribucion__tipo">{{ hijo ? 'Subentregable' : 'Entregable raíz' }}</span>
        <strong>{{ item.titulo }}</strong>
      </div>
      <span class="distribucion__peso"
        >Peso <strong>{{ item.pesoComponente }}</strong></span
      >
      <strong class="distribucion__porcentaje">{{
        porcentaje === undefined ? 'No disponible' : `${porcentaje} %`
      }}</strong>
    </div>
    <div
      v-if="porcentaje !== undefined"
      class="distribucion__barra"
      role="meter"
      :aria-label="`Participación de ${item.titulo} en el curso`"
      :aria-valuenow="porcentaje"
      aria-valuemin="0"
      aria-valuemax="100"
    >
      <span :style="{ width: `${porcentaje}%` }" />
    </div>
    <p v-if="hijo" class="distribucion__nota">
      <template v-if="item.porcentajeEnPadre !== undefined"
        >{{ item.porcentajeEnPadre }} % dentro de su padre.
      </template>
      Su participación en el curso ya está incluida en el entregable padre.
    </p>
    <details v-if="item.subEntregables?.length" class="distribucion__hijos">
      <summary>
        Ver {{ item.subEntregables.length }}
        {{ item.subEntregables.length === 1 ? 'subentregable' : 'subentregables' }}
      </summary>
      <ul>
        <PonderacionDistribucion
          v-for="sub in item.subEntregables"
          :key="sub.id"
          :item="sub"
          hijo
        />
      </ul>
    </details>
  </li>
</template>

<style scoped>
.distribucion {
  display: grid;
  gap: var(--espacio-md);
  padding: var(--espacio-lg) 0;
  list-style: none;
  min-width: 0;
}
.distribucion + .distribucion {
  border-top: 1px solid var(--color-borde);
}
.distribucion__fila {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto auto;
  gap: var(--espacio-xl);
  align-items: center;
}
.distribucion__nombre {
  display: grid;
  gap: var(--espacio-xs);
  overflow-wrap: anywhere;
}
.distribucion__nombre strong {
  font-size: var(--texto-secundario);
  font-weight: 500;
}
.distribucion__tipo {
  color: var(--color-texto-secundario);
  font-size: var(--texto-pequeno);
}
.distribucion__peso {
  color: var(--color-texto-secundario);
  font-size: var(--texto-secundario);
  white-space: nowrap;
}
.distribucion__porcentaje {
  color: var(--color-primario);
  font-size: var(--texto-subtitulo);
  font-variant-numeric: tabular-nums;
  min-width: 5ch;
  text-align: right;
}
.distribucion__barra {
  height: var(--espacio-sm);
  background: var(--color-primario-suave);
  border-radius: var(--radio-pildora);
  overflow: hidden;
}
.distribucion__barra span {
  display: block;
  height: 100%;
  background: var(--color-primario);
  border-radius: inherit;
}
.distribucion__nota {
  color: var(--color-texto-secundario);
  font-size: var(--texto-pequeno);
}
.distribucion__hijos summary {
  color: var(--color-primario);
  font-size: var(--texto-secundario);
  cursor: pointer;
  width: fit-content;
}
.distribucion__hijos summary:focus-visible {
  outline: 2px solid var(--color-primario);
  outline-offset: 4px;
}
.distribucion__hijos ul {
  padding: 0 0 0 var(--espacio-lg);
  margin: var(--espacio-md) 0 0;
  border-left: 2px solid var(--color-borde);
}
.distribucion--hijo .distribucion__barra span {
  background: var(--color-info);
}
@media (max-width: 600px) {
  .distribucion__fila {
    grid-template-columns: minmax(0, 1fr) auto;
    gap: var(--espacio-sm);
  }
  .distribucion__nombre {
    grid-column: 1 / -1;
  }
  .distribucion__porcentaje {
    font-size: var(--texto-normal);
  }
  .distribucion__hijos ul {
    padding-left: var(--espacio-sm);
  }
}
</style>
