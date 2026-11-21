<script setup lang="ts">
import BaseBoton from '../forms/BaseBoton.vue';
import BaseModal from './BaseModal.vue';

interface Props {
  titulo: string;
  mensaje: string;
  textoConfirmar?: string;
  textoCancelar?: string;
  /** Pinta el botón de confirmar en rojo; para eliminar y otras acciones destructivas. */
  peligro?: boolean;
  /** Impide descartar con Esc, con la X o con el fondo: hay que elegir uno de los dos botones. */
  critica?: boolean;
}

withDefaults(defineProps<Props>(), {
  textoConfirmar: 'Confirmar',
  textoCancelar: 'Cancelar',
  peligro: false,
  critica: false,
});

const abierto = defineModel<boolean>({ default: false });

const emit = defineEmits<{ confirmar: []; cancelar: [] }>();

function handleConfirmar(): void {
  abierto.value = false;
  emit('confirmar');
}

function handleCancelar(): void {
  abierto.value = false;
  emit('cancelar');
}
</script>

<template>
  <BaseModal
    v-model="abierto"
    tamano="sm"
    :titulo="titulo"
    :persistente="critica"
    rol="alertdialog"
    @cerrar="emit('cancelar')"
  >
    <p class="base-modal-confirmacion__mensaje">{{ mensaje }}</p>

    <template #pie>
      <!-- El foco inicial va en Cancelar para que Enter no confirme una acción destructiva sin querer. -->
      <BaseBoton variante="cancelar" data-autofocus @click="handleCancelar">
        {{ textoCancelar }}
      </BaseBoton>
      <BaseBoton :variante="peligro ? 'eliminar' : 'primario'" @click="handleConfirmar">
        {{ textoConfirmar }}
      </BaseBoton>
    </template>
  </BaseModal>
</template>

<style scoped>
.base-modal-confirmacion__mensaje {
  font-size: var(--fuente-cuerpo);
  line-height: var(--interlineado-base);
  color: var(--color-texto-secundario);
}
</style>
