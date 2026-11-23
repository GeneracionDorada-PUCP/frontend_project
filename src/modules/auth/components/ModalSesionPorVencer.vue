<script setup lang="ts">
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';

import { useSesionPorVencer } from '@/modules/auth/composables/useSesionPorVencer';
import { useAuthStore } from '@/modules/auth/stores/authStore';
import { recargarEnLogin } from '@/modules/auth/utils/recargarEnLogin';
import BaseAlerta from '@/shared/components/feedback/BaseAlerta.vue';
import BaseBoton from '@/shared/components/forms/BaseBoton.vue';
import BaseModal from '@/shared/components/overlays/BaseModal.vue';
import { useErrorApi } from '@/shared/composables/useErrorApi';
import { useToast } from '@/shared/composables/useToast';

const authStore = useAuthStore();
const router = useRouter();
const toast = useToast();
const { mensaje, tipoAlerta, manejarError, limpiarError } = useErrorApi();
const { modo, segundosRestantes } = useSesionPorVencer();

const procesando = ref(false);

// El aviso se abre y se cierra solo según el tiempo que queda: no se puede descartar con Esc ni con el fondo.
const abierto = computed({
  get: () => modo.value !== 'ninguno',
  set: () => undefined,
});

/** `178` segundos como `2:58`. */
const cuentaRegresiva = computed(() => {
  const total = segundosRestantes.value ?? 0;
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
});

async function handleExtender(): Promise<void> {
  limpiarError();
  procesando.value = true;
  try {
    await authStore.extenderSesion();
    toast.exito('Sesión extendida');
  } catch (error) {
    manejarError(error);
  } finally {
    procesando.value = false;
  }
}

async function handleCerrarSesion(): Promise<void> {
  procesando.value = true;
  await authStore.logout();
  recargarEnLogin(router);
}
</script>

<template>
  <BaseModal
    v-model="abierto"
    :titulo="modo === 'limite' ? 'Su sesión llegó al límite' : 'Su sesión está por vencer'"
    persistente
    rol="alertdialog"
  >
    <p v-if="modo === 'limite'" class="sesion-por-vencer__mensaje">
      Se cerrará en <strong>{{ cuentaRegresiva }}</strong
      >. Guarde su trabajo e inicie sesión de nuevo.
    </p>
    <p v-else class="sesion-por-vencer__mensaje">
      Se cerrará en <strong>{{ cuentaRegresiva }}</strong
      >. ¿Desea extenderla?
    </p>
    <BaseAlerta v-if="mensaje" :tipo="tipoAlerta">{{ mensaje }}</BaseAlerta>

    <template #pie>
      <template v-if="modo === 'limite'">
        <BaseBoton :cargando="procesando" data-autofocus @click="handleCerrarSesion">
          Iniciar sesión de nuevo
        </BaseBoton>
      </template>
      <template v-else>
        <BaseBoton variante="secundario" :deshabilitado="procesando" @click="handleCerrarSesion">
          Cerrar sesión
        </BaseBoton>
        <BaseBoton :cargando="procesando" data-autofocus @click="handleExtender">
          Extender sesión
        </BaseBoton>
      </template>
    </template>
  </BaseModal>
</template>

<style scoped>
.sesion-por-vencer__mensaje {
  margin: 0 0 var(--espaciado-md);
  font-size: var(--fuente-cuerpo);
  line-height: var(--interlineado-base);
  color: var(--color-texto);
}
</style>
