<script setup lang="ts">
import { computed, type Component } from 'vue';
import { Inbox, SearchX, ShieldAlert } from '@lucide/vue';

import BaseBoton from '../forms/BaseBoton.vue';

interface Props {
  mensaje: string;
  /** Texto de apoyo bajo el mensaje, por ejemplo qué hacer para salir del estado vacío. */
  descripcion?: string;
  icono?: Component;
  /** Variante semántica del estado vacío (Sección 5.4). */
  variante?: 'sin-datos' | 'sin-resultados' | 'sin-permisos';
  /** Texto del botón de acción; sin él, no se muestra ningún botón. */
  textoAccion?: string;
  accionDeshabilitada?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  descripcion: undefined,
  icono: undefined,
  variante: 'sin-datos',
  textoAccion: undefined,
  accionDeshabilitada: false,
});

const emit = defineEmits<{ accion: [] }>();

const iconoResuelto = computed<Component>(() => {
  if (props.icono) {
    return props.icono;
  }
  if (props.variante === 'sin-resultados') {
    return SearchX;
  }
  if (props.variante === 'sin-permisos') {
    return ShieldAlert;
  }
  return Inbox;
});

function handleAccion(): void {
  emit('accion');
}
</script>

<template>
  <div class="base-estado-vacio" :class="`base-estado-vacio--${variante}`">
    <component :is="iconoResuelto" class="base-estado-vacio__icono" aria-hidden="true" />
    <p class="base-estado-vacio__mensaje">{{ mensaje }}</p>
    <p v-if="descripcion" class="base-estado-vacio__descripcion">{{ descripcion }}</p>
    <BaseBoton
      v-if="textoAccion && variante !== 'sin-permisos'"
      class="base-estado-vacio__accion"
      :variante="variante === 'sin-resultados' ? 'secundario' : 'primario'"
      :deshabilitado="accionDeshabilitada"
      @click="handleAccion"
      >{{ textoAccion }}</BaseBoton
    >
  </div>
</template>

<style scoped>
.base-estado-vacio {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: var(--espaciado-5xl) var(--espaciado-2xl);
  text-align: center;
}

.base-estado-vacio__icono {
  width: var(--icono-xl);
  height: var(--icono-xl);
  color: var(--color-texto-secundario);
}

.base-estado-vacio__mensaje {
  margin-top: var(--espaciado-lg);
  font-size: var(--fuente-titulo-3);
  font-weight: var(--peso-enfasis);
  line-height: var(--interlineado-base);
  color: var(--color-texto);
}

.base-estado-vacio__descripcion {
  max-width: 400px;
  margin-top: var(--espaciado-xs);
  font-size: var(--fuente-secundario);
  line-height: var(--interlineado-base);
  color: var(--color-texto-secundario);
}

.base-estado-vacio__accion {
  margin-top: var(--espaciado-lg);
}
</style>
