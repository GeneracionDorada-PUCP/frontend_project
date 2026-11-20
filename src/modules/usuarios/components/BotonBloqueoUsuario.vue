<script setup lang="ts">
import { Ban, LockOpen } from '@lucide/vue';
import { computed, watch } from 'vue';

import BaseBoton from '@/shared/components/forms/BaseBoton.vue';

import { useBloqueoUsuario } from '../composables/useBloqueoUsuario';
import { useBloqueoStore } from '../stores/bloqueoStore';
import { textoMotivoBloqueo } from '../utils/bloqueo';

const props = defineProps<{ personaId: string; nombre: string }>();

const emit = defineEmits<{ bloqueoCambiado: [] }>();

const bloqueo = useBloqueoStore();
const { cambiarBloqueo } = useBloqueoUsuario();

/** El botón solo existe si la persona tiene cuenta y hay una acción que hacerle. */
const vista = computed(() =>
  bloqueo.vista?.tieneCuenta && bloqueo.vista.accion !== null ? bloqueo.vista : null,
);
const esDesbloqueo = computed(() => vista.value?.accion === 'DESBLOQUEAR');

watch(
  () => props.personaId,
  (id) => void bloqueo.cargar(id),
  { immediate: true },
);

async function cambiar(): Promise<void> {
  if (vista.value && (await cambiarBloqueo(props.personaId, props.nombre, vista.value))) {
    emit('bloqueoCambiado');
    await bloqueo.cargar(props.personaId);
  }
}
</script>

<template>
  <div v-if="bloqueo.cargando" class="boton-bloqueo">
    <BaseBoton variante="secundario" cargando deshabilitado>Verificando…</BaseBoton>
  </div>
  <div v-else-if="vista" class="boton-bloqueo">
    <BaseBoton
      variante="secundario"
      class="boton-bloqueo__accion"
      :class="
        esDesbloqueo ? 'boton-bloqueo__accion--desbloquear' : 'boton-bloqueo__accion--bloquear'
      "
      :icono="esDesbloqueo ? LockOpen : Ban"
      :deshabilitado="!vista.permitido || bloqueo.procesando"
      @click="cambiar"
    >
      {{ esDesbloqueo ? 'Desbloquear usuario' : 'Bloquear usuario' }}
    </BaseBoton>
    <span v-if="!vista.permitido" class="boton-bloqueo__razon">
      {{ textoMotivoBloqueo(vista.motivo) }}
    </span>
  </div>
</template>

<style scoped>
/* Se alinea a la izquierda del pie de la ficha, frente a «Editar» y «Cerrar». */
.boton-bloqueo {
  display: flex;
  flex-direction: column;
  gap: var(--espacio-xs);
  margin-right: auto;
}

.boton-bloqueo__accion--bloquear :deep(.base-boton),
.boton-bloqueo__accion--bloquear.base-boton {
  color: var(--color-error);
  border-color: var(--color-error);
}

.boton-bloqueo__accion--desbloquear :deep(.base-boton),
.boton-bloqueo__accion--desbloquear.base-boton {
  color: var(--color-primario);
  border-color: var(--color-primario);
}

.boton-bloqueo__razon {
  font-size: var(--texto-pequeno);
  color: var(--color-texto-secundario);
}
</style>
