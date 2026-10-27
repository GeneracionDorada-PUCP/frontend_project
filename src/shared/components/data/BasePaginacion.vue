<script setup lang="ts">
import { computed } from 'vue';

interface Props {
  /** Cantidad total de elementos del listado, no solo los de la página actual. */
  total: number;
  /** Elementos por página. */
  tamanoPagina: number;
  /** Nombre en plural de lo que se lista, para el resumen ("de 25 secciones"). */
  etiqueta?: string;
}

const props = withDefaults(defineProps<Props>(), {
  etiqueta: 'registros',
});

/** Página actual, empezando en 1. */
const pagina = defineModel<number>('pagina', { default: 1 });

/** Con hasta esta cantidad de páginas se muestran todas; con más, se resume con "…". */
const MAXIMO_SIN_RESUMIR = 5;

const totalPaginas = computed(() => Math.max(Math.ceil(props.total / props.tamanoPagina), 1));

/**
 * Números de página a mostrar: siempre la primera y la última, y las vecinas de la actual. Los
 * saltos se marcan con "…".
 */
const paginasVisibles = computed<(number | '…')[]>(() => {
  const total = totalPaginas.value;
  if (total <= MAXIMO_SIN_RESUMIR) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }
  const actual = pagina.value;
  const elegidas = [...new Set([1, actual - 1, actual, actual + 1, total])]
    .filter((p) => p >= 1 && p <= total)
    .sort((a, b) => a - b);
  const resultado: (number | '…')[] = [];
  elegidas.forEach((p, i) => {
    const anterior = elegidas[i - 1];
    if (anterior !== undefined && p - anterior > 1) {
      resultado.push('…');
    }
    resultado.push(p);
  });
  return resultado;
});

const resumen = computed(() => {
  if (props.total === 0) {
    return `Sin ${props.etiqueta}`;
  }
  const inicio = (pagina.value - 1) * props.tamanoPagina + 1;
  const fin = Math.min(pagina.value * props.tamanoPagina, props.total);
  return `Mostrando ${inicio} – ${fin} de ${props.total} ${props.etiqueta}`;
});

function irA(destino: number): void {
  if (destino >= 1 && destino <= totalPaginas.value && destino !== pagina.value) {
    pagina.value = destino;
  }
}
</script>

<template>
  <div class="base-paginacion">
    <span class="base-paginacion__resumen" aria-live="polite">{{ resumen }}</span>
    <nav v-if="totalPaginas > 1" class="base-paginacion__navegacion" aria-label="Paginación">
      <button
        type="button"
        class="base-paginacion__boton"
        :disabled="pagina === 1"
        @click="irA(pagina - 1)"
      >
        ‹ Anterior
      </button>
      <template v-for="(p, indice) in paginasVisibles" :key="`${p}-${indice}`">
        <span v-if="p === '…'" class="base-paginacion__salto" aria-hidden="true">…</span>
        <button
          v-else
          type="button"
          class="base-paginacion__boton"
          :class="{ 'base-paginacion__boton--actual': p === pagina }"
          :aria-current="p === pagina ? 'page' : undefined"
          :aria-label="`Página ${p}`"
          @click="irA(p)"
        >
          {{ p }}
        </button>
      </template>
      <button
        type="button"
        class="base-paginacion__boton"
        :disabled="pagina === totalPaginas"
        @click="irA(pagina + 1)"
      >
        Siguiente ›
      </button>
    </nav>
  </div>
</template>

<style scoped>
.base-paginacion {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espacio-md);
  align-items: center;
  justify-content: space-between;
  font-size: var(--texto-pequeno);
  color: var(--color-texto-secundario);
}

.base-paginacion__navegacion {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espacio-xs);
  align-items: center;
}

.base-paginacion__boton {
  min-width: 32px;
  height: 32px;
  padding: 0 var(--espacio-sm);
  font-size: var(--texto-pequeno);
  color: var(--color-texto);
  cursor: pointer;
  background-color: var(--color-superficie);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio);
}

.base-paginacion__boton:disabled {
  color: var(--color-texto-deshabilitado);
  cursor: not-allowed;
}

.base-paginacion__boton:focus-visible {
  outline: 2px solid var(--color-primario);
  outline-offset: 2px;
}

.base-paginacion__boton--actual {
  color: var(--color-texto-inverso);
  background-color: var(--color-primario);
  border-color: var(--color-primario);
}

.base-paginacion__salto {
  padding: 0 var(--espacio-xs);
}
</style>
