<script setup lang="ts">
import { computed } from 'vue';

import type { Pestana } from './tipos';

/**
 * Barra de pestañas del sistema, con dos usos que se distinguen por si las pestañas traen `to`:
 * - **Modo ruta:** cada pestaña es otra pantalla, con sus propios datos y su dirección. Es una navegación con
 *   enlaces; el botón «atrás» y los enlaces compartidos funcionan.
 * - **Modo contenido:** las pestañas cambian lo que se ve en la misma pantalla, que comparte su contexto. Se usa
 *   con `v-model`, con las flechas, Inicio y Fin del teclado y los roles de accesibilidad de una lista de pestañas.
 */
interface Props {
  pestanas: Pestana[];
  /** Nombre accesible de la barra. */
  etiqueta: string;
  /** Valor de la pestaña elegida (solo en modo contenido). */
  modelValue?: string;
}

const props = withDefaults(defineProps<Props>(), { modelValue: undefined });
const emit = defineEmits<{ 'update:modelValue': [valor: string] }>();

const modoRuta = computed(() => props.pestanas.length > 0 && props.pestanas.every((p) => p.to));
const elegibles = computed(() => props.pestanas.filter((p) => !p.deshabilitada));

function elegir(valor: string): void {
  if (valor !== props.modelValue) {
    emit('update:modelValue', valor);
  }
}

/** Flechas con vuelta en los extremos, Inicio y Fin; las pestañas deshabilitadas se saltan. */
function alPulsarTecla(evento: KeyboardEvent, valor: string): void {
  const lista = elegibles.value;
  const indice = lista.findIndex((p) => p.valor === valor);
  const siguiente = {
    ArrowRight: lista[(indice + 1) % lista.length],
    ArrowLeft: lista[(indice - 1 + lista.length) % lista.length],
    Home: lista[0],
    End: lista[lista.length - 1],
  }[evento.key];
  if (siguiente) {
    evento.preventDefault();
    elegir(siguiente.valor);
  }
}
</script>

<template>
  <nav v-if="modoRuta" class="base-pestanas" :aria-label="etiqueta">
    <RouterLink
      v-for="pestana in pestanas"
      :key="pestana.valor"
      :to="pestana.to!"
      class="base-pestanas__pestana"
      active-class=""
      exact-active-class="base-pestanas__pestana--activa"
    >
      <component :is="pestana.icono" v-if="pestana.icono" aria-hidden="true" />
      {{ pestana.etiqueta }}
      <span v-if="pestana.insignia !== undefined" class="base-pestanas__insignia">{{
        pestana.insignia
      }}</span>
    </RouterLink>
  </nav>

  <div v-else class="base-pestanas" role="tablist" :aria-label="etiqueta">
    <button
      v-for="pestana in pestanas"
      :key="pestana.valor"
      type="button"
      role="tab"
      class="base-pestanas__pestana"
      :class="{ 'base-pestanas__pestana--activa': pestana.valor === modelValue }"
      :aria-selected="pestana.valor === modelValue"
      :tabindex="pestana.valor === modelValue ? 0 : -1"
      :disabled="pestana.deshabilitada"
      @click="elegir(pestana.valor)"
      @keydown="alPulsarTecla($event, pestana.valor)"
    >
      <component :is="pestana.icono" v-if="pestana.icono" aria-hidden="true" />
      {{ pestana.etiqueta }}
      <span v-if="pestana.insignia !== undefined" class="base-pestanas__insignia">{{
        pestana.insignia
      }}</span>
    </button>
  </div>
</template>

<style scoped>
.base-pestanas {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espacio-lg);
  margin-bottom: var(--espacio-xl);
  border-bottom: 1px solid var(--color-borde);
}

.base-pestanas__pestana {
  display: inline-flex;
  gap: var(--espacio-sm);
  align-items: center;
  padding: var(--espacio-sm) var(--espacio-xs);
  margin-bottom: -1px;
  font-family: inherit;
  font-size: var(--texto-normal);
  color: var(--color-texto-secundario);
  text-decoration: none;
  cursor: pointer;
  background: none;
  border: 0;
  border-bottom: 2px solid transparent;
}

.base-pestanas__pestana:hover:not(:disabled) {
  color: var(--color-texto);
}

.base-pestanas__pestana:focus-visible {
  outline: 2px solid var(--color-primario);
  outline-offset: 2px;
  border-radius: var(--radio);
}

.base-pestanas__pestana:disabled {
  cursor: not-allowed;
  opacity: 0.5;
}

.base-pestanas__pestana svg {
  width: var(--tamano-icono);
  height: var(--tamano-icono);
}

.base-pestanas__pestana--activa {
  font-weight: 700;
  color: var(--color-primario);
  border-bottom-color: var(--color-primario);
}

.base-pestanas__insignia {
  padding: 0 var(--espacio-sm);
  font-size: var(--texto-pequeno);
  font-weight: 600;
  color: var(--color-texto-secundario);
  background: var(--color-fondo);
  border-radius: var(--radio-pildora);
}

.base-pestanas__pestana--activa .base-pestanas__insignia {
  color: var(--color-primario);
  background: var(--color-primario-suave);
}
</style>
