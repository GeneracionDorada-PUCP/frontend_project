<script setup lang="ts">
import { Check } from '@lucide/vue';

import BaseLoader from '@/shared/components/feedback/BaseLoader.vue';

import type { ComponenteCurricularItem } from '../types/usuarios';

/**
 * Selección múltiple de cursos como fichas con marca. Reutilizable donde se elijan los cursos que un
 * docente puede enseñar (gestión de roles y registro de personas). El padre guarda los ids elegidos.
 */
defineProps<{
  cursos: ComponenteCurricularItem[];
  cargando?: boolean;
  /** Oculta el título cuando quien lo usa ya lo muestra en su propio encabezado. */
  sinTitulo?: boolean;
}>();

const seleccion = defineModel<string[]>('seleccion', { required: true });

/** Agrega o quita el curso de la selección sin mutar el arreglo del padre. */
function alternar(id: string): void {
  seleccion.value = seleccion.value.includes(id)
    ? seleccion.value.filter((elegido) => elegido !== id)
    : [...seleccion.value, id];
}
</script>

<template>
  <section class="seleccion-cursos" aria-label="Cursos que puede enseñar">
    <h3 v-if="!sinTitulo" class="seleccion-cursos__titulo">Cursos que puede enseñar</h3>
    <BaseLoader v-if="cargando" texto="Cargando cursos..." />
    <p v-else-if="cursos.length === 0" class="seleccion-cursos__vacio">
      No hay cursos disponibles.
    </p>
    <div v-else class="seleccion-cursos__fichas">
      <button
        v-for="curso in cursos"
        :key="curso.id"
        type="button"
        class="ficha-curso"
        :class="{ 'ficha-curso--marcada': seleccion.includes(curso.id) }"
        :aria-pressed="seleccion.includes(curso.id)"
        @click="alternar(curso.id)"
      >
        <Check v-if="seleccion.includes(curso.id)" class="ficha-curso__marca" aria-hidden="true" />
        {{ curso.nombre }}
        <span class="ficha-curso__codigo">({{ curso.codigo }})</span>
      </button>
    </div>
  </section>
</template>

<style scoped>
.seleccion-cursos {
  display: flex;
  flex-direction: column;
  gap: var(--espacio-md);
  padding: var(--espacio-md) var(--espacio-lg);
  background: var(--color-fondo);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio);
}

.seleccion-cursos__titulo {
  margin: 0;
  font-size: var(--texto-pequeno);
  font-weight: 700;
  color: var(--color-texto-secundario);
  text-transform: uppercase;
  letter-spacing: 0.04em;
}

.seleccion-cursos__vacio {
  margin: 0;
  font-size: var(--texto-secundario);
  color: var(--color-texto-secundario);
}

.seleccion-cursos__fichas {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espacio-sm);
}

.ficha-curso {
  display: inline-flex;
  align-items: center;
  gap: var(--espacio-xs);
  padding: var(--espacio-xs) var(--espacio-md);
  font-family: inherit;
  font-size: var(--texto-secundario);
  color: var(--color-texto);
  cursor: pointer;
  background: var(--color-superficie);
  border: 1px solid var(--color-campo-borde);
  border-radius: var(--radio-pildora);
}

.ficha-curso--marcada {
  color: var(--color-primario);
  background: var(--color-primario-suave);
  border-color: var(--color-primario);
}

.ficha-curso__marca {
  width: 14px;
  height: 14px;
}

.ficha-curso__codigo {
  font-size: var(--texto-pequeno);
  color: var(--color-texto-secundario);
}

.ficha-curso:focus-visible {
  outline: 2px solid var(--color-primario);
  outline-offset: 2px;
}
</style>
