<script setup lang="ts">
import { useConfirmacionStore } from '../../stores/useConfirmacionStore';
import BaseModalConfirmacion from './BaseModalConfirmacion.vue';

const confirmacion = useConfirmacionStore();
</script>

<template>
  <BaseModalConfirmacion
    v-if="confirmacion.solicitud"
    :model-value="true"
    :titulo="confirmacion.solicitud.opciones.titulo"
    :mensaje="confirmacion.solicitud.opciones.mensaje"
    :texto-confirmar="confirmacion.solicitud.opciones.textoConfirmar"
    :texto-cancelar="confirmacion.solicitud.opciones.textoCancelar"
    :peligro="confirmacion.solicitud.opciones.peligro"
    :critica="confirmacion.solicitud.opciones.critica"
    @confirmar="confirmacion.responder(true)"
    @cancelar="confirmacion.responder(false)"
  />
</template>
