<script setup lang="ts">
import { ref } from 'vue';
import { ChevronDown } from '@lucide/vue';

export interface ItemAcordeon {
  id: string | number;
  titulo: string;
  subtitulo?: string;
  contenido?: string;
  deshabilitado?: boolean;
}

interface Props {
  items?: ItemAcordeon[];
  /** Si es `true`, permite abrir varios ítems a la vez; si es `false` (por defecto), modo exclusivo. */
  multiple?: boolean;
  /** IDs abiertos inicialmente. */
  abiertosIniciales?: Array<string | number>;
  /** Nivel tipográfico del título de cabecera (Sección 6.4.1). */
  nivelTitulo?: 'cuerpo' | 'titulo-3';
}

const props = withDefaults(defineProps<Props>(), {
  items: () => [],
  multiple: false,
  abiertosIniciales: () => [],
  nivelTitulo: 'cuerpo',
});

const abiertos = ref<Set<string | number>>(new Set(props.abiertosIniciales));

function estaAbierto(id: string | number): boolean {
  return abiertos.value.has(id);
}

function alternar(item: ItemAcordeon): void {
  if (item.deshabilitado) {
    return;
  }
  const siguiente = new Set(abiertos.value);
  if (siguiente.has(item.id)) {
    siguiente.delete(item.id);
  } else {
    if (!props.multiple) {
      siguiente.clear();
    }
    siguiente.add(item.id);
  }
  abiertos.value = siguiente;
}
</script>

<template>
  <div class="base-acordeon">
    <slot>
      <div
        v-for="item in items"
        :key="item.id"
        class="base-acordeon__item"
        :class="{ 'base-acordeon__item--abierto': estaAbierto(item.id) }"
      >
        <button
          type="button"
          class="base-acordeon__cabecera"
          :class="{ 'base-acordeon__cabecera--titulo-3': nivelTitulo === 'titulo-3' }"
          :aria-expanded="estaAbierto(item.id)"
          :disabled="item.deshabilitado"
          @click="alternar(item)"
        >
          <span class="base-acordeon__textos">
            <slot :name="`cabecera-${item.id}`" :item="item">
              <span class="base-acordeon__titulo">{{ item.titulo }}</span>
              <span v-if="item.subtitulo" class="base-acordeon__subtitulo">{{
                item.subtitulo
              }}</span>
            </slot>
          </span>
          <ChevronDown
            class="base-acordeon__icono"
            :class="{ 'base-acordeon__icono--abierto': estaAbierto(item.id) }"
            aria-hidden="true"
          />
        </button>

        <div v-show="estaAbierto(item.id)" class="base-acordeon__cuerpo">
          <slot :name="`item-${item.id}`" :item="item">
            <slot name="item" :item="item">
              <p v-if="item.contenido">{{ item.contenido }}</p>
            </slot>
          </slot>
        </div>
      </div>
    </slot>
  </div>
</template>

<style scoped>
/* 6.4.1 Acordeón */
.base-acordeon {
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background-color: var(--color-superficie);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio-md);
}

.base-acordeon__item + .base-acordeon__item {
  border-top: 1px solid var(--color-borde);
}

.base-acordeon__cabecera {
  display: flex;
  gap: var(--espaciado-md);
  align-items: center;
  justify-content: space-between;
  width: 100%;
  min-height: var(--alto-fila);
  padding: var(--espaciado-sm) var(--espaciado-lg);
  font-family: var(--fuente-base);
  font-size: var(--fuente-cuerpo);
  font-weight: var(--peso-enfasis);
  color: var(--color-texto);
  text-align: left;
  cursor: pointer;
  background-color: var(--color-superficie);
  border: none;
  transition: background-color var(--transicion-hover) ease-out;
}

.base-acordeon__cabecera--titulo-3 {
  font-size: var(--fuente-titulo-3);
}

.base-acordeon__cabecera:hover:not(:disabled) {
  background-color: var(--color-fondo);
}

.base-acordeon__cabecera:focus-visible {
  outline: var(--contorno-foco);
  outline-offset: -2px;
}

.base-acordeon__cabecera:disabled {
  color: var(--color-deshabilitado-texto);
  cursor: not-allowed;
}

.base-acordeon__textos {
  display: flex;
  flex: 1;
  flex-wrap: wrap;
  gap: var(--espaciado-sm);
  align-items: baseline;
  min-width: 0;
}

.base-acordeon__subtitulo {
  font-size: var(--fuente-secundario);
  font-weight: var(--peso-normal);
  color: var(--color-texto-secundario);
}

.base-acordeon__icono {
  flex-shrink: 0;
  width: var(--icono-md);
  height: var(--icono-md);
  color: var(--color-texto-secundario);
  transition: transform var(--transicion-foco) ease-out;
}

.base-acordeon__icono--abierto {
  transform: rotate(180deg);
}

.base-acordeon__cuerpo {
  padding: var(--espaciado-lg);
  font-size: var(--fuente-cuerpo);
  line-height: var(--interlineado-base);
  color: var(--color-texto);
  background-color: var(--color-superficie);
  border-top: 1px solid var(--color-borde);
}

@media (prefers-reduced-motion: reduce) {
  .base-acordeon__cabecera,
  .base-acordeon__icono {
    transition: none;
  }
}
</style>
