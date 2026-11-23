<script setup lang="ts">
import { ArrowLeft } from '@lucide/vue';
import { useRouter, type RouteLocationRaw } from 'vue-router';

import BaseBoton from '../forms/BaseBoton.vue';

/**
 * Botón de «volver» de una pantalla hija: lleva a su pantalla madre (por ejemplo, de una configuración al panel de
 * configuración).
 */
interface Props {
  destino: RouteLocationRaw;
  texto?: string;
  deshabilitado?: boolean;
}

const props = withDefaults(defineProps<Props>(), { texto: 'Volver', deshabilitado: false });
const router = useRouter();

function volver(): void {
  if (props.deshabilitado) {
    return;
  }
  void router.push(props.destino);
}
</script>

<template>
  <BaseBoton
    variante="texto"
    :icono="ArrowLeft"
    :deshabilitado="deshabilitado"
    class="boton-volver"
    @click="volver"
  >
    {{ texto }}
  </BaseBoton>
</template>

<style scoped>
.boton-volver {
  width: fit-content;
}
</style>
