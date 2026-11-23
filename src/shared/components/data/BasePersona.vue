<script setup lang="ts">
import { computed } from 'vue';

import { iniciales, nombreCompleto, type NombrePersona } from '@/shared/utils/personas';

/**
 * Persona en una tabla o lista: avatar con sus iniciales, el nombre en negrita y, debajo, una línea
 * secundaria (DNI, correo…). Es el formato de Personal Administrativo; el contenido por defecto se
 * muestra junto al nombre, por ejemplo una etiqueta «Usted».
 */
interface Props {
  persona: NombrePersona;
  /** Línea de apoyo bajo el nombre, por ejemplo «DNI 12345678» o el correo. */
  subtitulo?: string;
}

const props = withDefaults(defineProps<Props>(), { subtitulo: undefined });

const nombre = computed(() => nombreCompleto(props.persona));
const siglas = computed(() => iniciales(props.persona));
</script>

<template>
  <div class="base-persona">
    <span class="base-persona__avatar" aria-hidden="true">{{ siglas }}</span>
    <div class="base-persona__datos">
      <span class="base-persona__nombre">
        {{ nombre }}
        <slot />
      </span>
      <span v-if="subtitulo" class="base-persona__subtitulo">{{ subtitulo }}</span>
    </div>
  </div>
</template>

<style scoped>
.base-persona {
  display: flex;
  gap: var(--espaciado-md);
  align-items: center;
}

.base-persona__avatar {
  display: grid;
  flex-shrink: 0;
  place-items: center;
  width: var(--alto-control);
  height: var(--alto-control);
  font-weight: var(--peso-fuerte);
  color: var(--color-primario);
  background: var(--color-primario-10);
  border-radius: var(--radio-pill);
}

.base-persona__datos {
  display: grid;
  gap: var(--espaciado-xs);
  min-width: 0;
}

.base-persona__nombre {
  font-weight: var(--peso-enfasis);
  color: var(--color-texto);
}

.base-persona__subtitulo {
  font-size: var(--fuente-pequeno);
  color: var(--color-texto-secundario);
}
</style>
