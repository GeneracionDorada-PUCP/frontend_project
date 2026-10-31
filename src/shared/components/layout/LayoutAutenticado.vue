<script setup lang="ts">
import { useRouter } from 'vue-router';

import ModalSesionPorVencer from '@/modules/auth/components/ModalSesionPorVencer.vue';
import { useAuthStore } from '@/modules/auth/stores/authStore';
import { recargarEnLogin } from '@/modules/auth/utils/recargarEnLogin';
import AppLayout from '@/shared/components/layout/AppLayout.vue';
import { NOMBRE_INSTITUCION } from '@/shared/config/institucion';

// El aviso de sesión por vencer está apagado hasta la última iteración (ver VITE_SESION_AVANZADA).
const sesionAvanzada = import.meta.env.VITE_SESION_AVANZADA === 'true';

const router = useRouter();
const authStore = useAuthStore();

async function handleCerrarSesion(): Promise<void> {
  await authStore.logout();
  recargarEnLogin(router);
}
</script>

<template>
  <AppLayout
    :nombre-institucion="NOMBRE_INSTITUCION"
    :roles="authStore.roles"
    :usuario-nombre="authStore.nombreCompleto"
    :usuario-rol="authStore.rolPrincipal ?? ''"
    @cerrar-sesion="handleCerrarSesion"
  >
    <RouterView />
  </AppLayout>
  <ModalSesionPorVencer v-if="sesionAvanzada" />
</template>
