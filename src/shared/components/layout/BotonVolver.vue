<script setup lang="ts">
import { ArrowLeft } from '@lucide/vue';
import { useRouter, type RouteLocationRaw } from 'vue-router';

import BaseBoton from '../forms/BaseBoton.vue';

/**
 * Botón de «volver» de una pantalla hija: lleva a su pantalla madre (por ejemplo, de una configuración al panel de
 * configuración). Va arriba, en las acciones de la cabecera, para que sea igual en todas las pantallas.
 */
interface Props {
  destino: RouteLocationRaw;
  texto?: string;
  deshabilitado?: boolean;
}

const props = withDefaults(defineProps<Props>(), { texto: 'Volver', deshabilitado: false });
const router = useRouter();

function volver(): void {
  void router.push(props.destino);
}
</script>

<template>
  <BaseBoton
    variante="secundario"
    :icono="ArrowLeft"
    :deshabilitado="deshabilitado"
    @click="volver"
  >
    {{ texto }}
  </BaseBoton>
</template>
