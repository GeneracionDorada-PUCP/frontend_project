<script setup lang="ts">
import { computed } from 'vue';
import { ChevronLeft, ChevronRight } from '@lucide/vue';
import BaseBoton from '../forms/BaseBoton.vue';

const props = withDefaults(
  defineProps<{
    pagina: number;
    total: number;
    tamanoPagina?: number;
    /** Nombre accesible de los controles; por defecto «Paginación de {nombre}» o «Paginación del listado». */
    etiqueta?: string;
    /** Qué se está listando, en plural («secciones»); aparece en el resumen. Sin él se dice «registros». */
    nombre?: string;
  }>(),
  { tamanoPagina: 10, etiqueta: undefined, nombre: undefined },
);
const emit = defineEmits<{ 'update:pagina': [pagina: number] }>();

const etiquetaControles = computed(
  () =>
    props.etiqueta ?? (props.nombre ? `Paginación de ${props.nombre}` : 'Paginación del listado'),
);
// Con `nombre` (listas que se filtran) los controles sobran cuando todo cabe en una página.
const mostrarControles = computed(() => totalPaginas.value > 1 || props.nombre === undefined);

const totalPaginas = computed(() => Math.ceil(props.total / props.tamanoPagina));
const actual = computed(() => Math.max(1, Math.min(props.pagina, totalPaginas.value || 1)));
const inicio = computed(() => (props.total ? (actual.value - 1) * props.tamanoPagina + 1 : 0));
const fin = computed(() => Math.min(actual.value * props.tamanoPagina, props.total));
const paginas = computed(() => {
  const total = totalPaginas.value;
  const numeros =
    total <= 5
      ? Array.from({ length: total }, (_, i) => i + 1)
      : [...new Set([1, actual.value - 1, actual.value, actual.value + 1, total])]
          .filter((n) => n >= 1 && n <= total)
          .sort((a, b) => a - b);
  const resultado: Array<number | '…'> = [];
  numeros.forEach((n, i) => {
    if (i > 0 && n > numeros[i - 1]! + 1) {
      resultado.push('…');
    }
    resultado.push(n);
  });
  return resultado;
});

function ir(pagina: number): void {
  if (pagina >= 1 && pagina <= totalPaginas.value && pagina !== actual.value) {
    emit('update:pagina', pagina);
  }
}
</script>

<template>
  <div class="base-paginacion">
    <p class="base-paginacion__contador" aria-live="polite" aria-atomic="true">
      Mostrando {{ inicio }}–{{ fin }} de {{ total }} {{ nombre ?? 'registros' }}
    </p>
    <nav v-if="mostrarControles" class="base-paginacion__controles" :aria-label="etiquetaControles">
      <BaseBoton
        variante="secundario"
        :icono="ChevronLeft"
        :deshabilitado="actual <= 1"
        @click="ir(actual - 1)"
      >
        Anterior
      </BaseBoton>
      <div v-if="totalPaginas" class="base-paginacion__paginas">
        <template v-for="(numero, indice) in paginas" :key="`${numero}-${indice}`">
          <span v-if="numero === '…'" aria-hidden="true" class="base-paginacion__salto">…</span>
          <BaseBoton
            v-else
            variante="secundario"
            class="base-paginacion__numero"
            :aria-label="`Página ${numero}`"
            :aria-current="numero === actual ? 'page' : undefined"
            @click="ir(numero)"
          >
            {{ numero }}
          </BaseBoton>
        </template>
      </div>
      <BaseBoton
        variante="secundario"
        :icono="ChevronRight"
        posicion-icono="derecha"
        :deshabilitado="actual >= totalPaginas"
        @click="ir(actual + 1)"
      >
        Siguiente
      </BaseBoton>
    </nav>
  </div>
</template>

<style scoped>
.base-paginacion {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--espacio-lg);
  padding: var(--espacio-lg) var(--espacio-xl);
  border-top: 1px solid var(--color-borde);
}
.base-paginacion__contador {
  color: var(--color-texto-secundario);
  font-size: var(--texto-secundario);
}
.base-paginacion__controles,
.base-paginacion__paginas {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--espacio-xs);
}
.base-paginacion__numero {
  min-width: var(--alto-control);
  padding-inline: var(--espacio-sm);
}
.base-paginacion__numero[aria-current='page'] {
  color: var(--color-texto-inverso);
  background: var(--color-primario);
  border-color: var(--color-primario);
}
.base-paginacion__salto {
  padding-inline: var(--espacio-xs);
  color: var(--color-texto-secundario);
}
@media (max-width: 600px) {
  .base-paginacion {
    padding: var(--espacio-lg);
  }
  .base-paginacion__controles {
    width: 100%;
    justify-content: space-between;
    gap: var(--espacio-sm);
  }
  .base-paginacion__paginas {
    order: 1;
    flex-basis: 100%;
    justify-content: center;
  }
}
</style>
