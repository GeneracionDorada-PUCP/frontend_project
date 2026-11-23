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
        tamano="sm"
        class="base-paginacion__navegacion"
        :icono="ChevronLeft"
        :deshabilitado="actual <= 1"
        @click="ir(actual - 1)"
      >
        Anterior
      </BaseBoton>
      <span class="base-paginacion__movil" aria-hidden="true">
        Página {{ actual }} de {{ totalPaginas || 1 }}
      </span>
      <div v-if="totalPaginas" class="base-paginacion__paginas">
        <template v-for="(numero, indice) in paginas" :key="`${numero}-${indice}`">
          <span v-if="numero === '…'" aria-hidden="true" class="base-paginacion__salto">…</span>
          <BaseBoton
            v-else
            variante="secundario"
            tamano="sm"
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
        tamano="sm"
        class="base-paginacion__navegacion"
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
  gap: var(--espaciado-lg);
  align-items: center;
  justify-content: space-between;
  margin-top: var(--espaciado-lg);
}

.base-paginacion__contador {
  font-size: var(--fuente-secundario);
  color: var(--color-texto-secundario);
}

.base-paginacion__controles,
.base-paginacion__paginas {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espaciado-xs);
  align-items: center;
}

.base-paginacion__navegacion,
.base-paginacion__numero {
  height: var(--alto-control-sm);
  font-size: var(--fuente-secundario);
  color: var(--color-texto);
  background-color: var(--color-superficie);
  border: 1px solid var(--color-borde-campo);
  border-radius: var(--radio-sm);
}

.base-paginacion__numero {
  width: var(--alto-control-sm);
  min-width: var(--alto-control-sm);
  padding: 0;
}

.base-paginacion__numero[aria-current='page'] {
  color: var(--color-texto-inverso);
  background-color: var(--color-primario);
  border-color: transparent;
}

.base-paginacion__salto {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: var(--alto-control-sm);
  height: var(--alto-control-sm);
  font-size: var(--fuente-secundario);
  color: var(--color-texto-secundario);
}

.base-paginacion__movil {
  display: none;
  padding: 0 var(--espaciado-sm);
  font-size: var(--fuente-secundario);
  color: var(--color-texto-secundario);
}

@media (max-width: 767px) {
  .base-paginacion__controles {
    gap: var(--espaciado-sm);
    justify-content: space-between;
    width: 100%;
  }

  .base-paginacion__paginas {
    display: none;
  }

  .base-paginacion__movil {
    display: inline-flex;
    align-items: center;
  }
}
</style>
