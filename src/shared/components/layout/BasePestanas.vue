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
  /** Variante visual según Sección 6.1: `subrayado` (6.1.1) o `segmentado` (6.1.2). */
  variante?: 'subrayado' | 'segmentado';
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: undefined,
  variante: 'subrayado',
});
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
  <nav
    v-if="modoRuta"
    class="base-pestanas"
    :class="`base-pestanas--${variante}`"
    :aria-label="etiqueta"
  >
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

  <div
    v-else
    class="base-pestanas"
    :class="`base-pestanas--${variante}`"
    role="tablist"
    :aria-label="etiqueta"
  >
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
/* 6.1.1 Tabs de subrayado */
.base-pestanas {
  display: flex;
  flex-wrap: nowrap;
  overflow-x: auto;
  scrollbar-width: none;
  border-bottom: 1px solid var(--color-borde);
}

.base-pestanas::-webkit-scrollbar {
  display: none;
}

.base-pestanas__pestana {
  display: inline-flex;
  flex-shrink: 0;
  gap: var(--espaciado-sm);
  align-items: center;
  height: var(--alto-fila);
  padding: 0 var(--espaciado-lg);
  margin-bottom: -1px;
  font-family: var(--fuente-base);
  font-size: var(--fuente-cuerpo);
  font-weight: var(--peso-normal);
  color: var(--color-texto-secundario);
  white-space: nowrap;
  text-decoration: none;
  cursor: pointer;
  background: none;
  border: 0;
  border-bottom: 2px solid transparent;
  transition:
    color var(--transicion-hover) ease-out,
    background-color var(--transicion-hover) ease-out,
    border-color var(--transicion-hover) ease-out;
}

.base-pestanas__pestana:hover:not(:disabled) {
  color: var(--color-texto);
  background-color: var(--color-fondo);
}

.base-pestanas__pestana:focus-visible {
  outline: var(--contorno-foco);
  outline-offset: -2px;
  border-radius: var(--radio-sm);
}

.base-pestanas__pestana:disabled {
  color: var(--color-deshabilitado-texto);
  cursor: not-allowed;
}

.base-pestanas__pestana svg {
  width: var(--icono-md);
  height: var(--icono-md);
}

.base-pestanas__pestana--activa {
  font-weight: var(--peso-enfasis);
  color: var(--color-primario);
  border-bottom-color: var(--color-primario);
}

.base-pestanas__insignia {
  padding: 0 var(--espaciado-sm);
  font-size: var(--fuente-pequeno);
  font-weight: var(--peso-normal);
  color: var(--color-texto-secundario);
  background: var(--color-superficie-neutra);
  border-radius: var(--radio-pill);
}

.base-pestanas__pestana--activa .base-pestanas__insignia {
  color: var(--color-primario);
  background: var(--color-primario-10);
}

/* 6.1.2 Control segmentado */
.base-pestanas--segmentado {
  display: inline-flex;
  gap: var(--espaciado-xs);
  align-items: center;
  height: var(--alto-control);
  padding: var(--espaciado-xs);
  background-color: var(--color-superficie-neutra);
  border-bottom: none;
  border-radius: var(--radio-md);
}

.base-pestanas--segmentado .base-pestanas__pestana {
  height: var(--alto-control-sm);
  padding: 0 var(--espaciado-lg);
  margin-bottom: 0;
  font-size: var(--fuente-secundario);
  border-bottom: none;
  border-radius: var(--radio-sm);
}

.base-pestanas--segmentado .base-pestanas__pestana:hover:not(:disabled) {
  background-color: transparent;
}

.base-pestanas--segmentado .base-pestanas__pestana--activa,
.base-pestanas--segmentado .base-pestanas__pestana--activa:hover:not(:disabled) {
  font-weight: var(--peso-medio);
  color: var(--color-primario);
  background-color: var(--color-superficie);
  box-shadow: var(--sombra-sm);
}

@media (prefers-reduced-motion: reduce) {
  .base-pestanas__pestana {
    transition: none;
  }
}
</style>
