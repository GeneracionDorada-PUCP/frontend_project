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
const props = withDefaults(
  defineProps<{ item: NodoDistribucion; hijo?: boolean; numero?: number; color?: string }>(),
  { hijo: false },
);
const porcentaje = computed(() =>
  props.hijo ? props.item.porcentajeEfectivoCurso : props.item.porcentajeRelativo,
);
</script>

<template>
  <li class="distribucion" :class="{ 'distribucion--hijo': hijo }">
    <div class="distribucion__fila">
      <div class="distribucion__nombre">
        <span class="distribucion__tipo">
          <span
            v-if="!hijo && numero !== undefined"
            class="distribucion__indicador"
            :style="{ backgroundColor: color }"
            aria-hidden="true"
            >{{ numero }}</span
          >
          {{ hijo ? 'Subentregable' : `Entregable raíz ${numero ?? ''}` }}
        </span>
        <strong>{{ item.titulo }}</strong>
      </div>
      <span class="distribucion__peso"
        >Peso <strong>{{ item.pesoComponente }}</strong></span
      >
      <strong class="distribucion__porcentaje">{{
        porcentaje === undefined ? 'No disponible' : `${porcentaje} %`
      }}</strong>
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
.distribucion:focus {
  outline: 2px solid var(--color-primario);
  outline-offset: var(--espacio-xs);
  border-radius: var(--radio);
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
  display: flex;
  align-items: center;
  gap: var(--espacio-sm);
  color: var(--color-texto-secundario);
  font-size: var(--texto-pequeno);
}
.distribucion__indicador {
  display: grid;
  place-items: center;
  flex-shrink: 0;
  min-width: var(--espacio-xxl);
  height: var(--espacio-xxl);
  border-radius: var(--radio);
  color: var(--color-texto-inverso);
  font-weight: 700;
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
