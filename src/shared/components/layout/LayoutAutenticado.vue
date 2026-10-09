<script setup lang="ts">
import { useRouter } from 'vue-router';

import { useAuthStore } from '@/modules/auth/stores/authStore';
import AppLayout from '@/shared/components/layout/AppLayout.vue';

const router = useRouter();
const authStore = useAuthStore();

const NOMBRE_INSTITUCION = 'Colegio La Generación Dorada';

async function handleCerrarSesion(): Promise<void> {
  await authStore.logout();
  router.push({ name: 'login' });
}
</script>

<template>
  <AppLayout
    :nombre-institucion="NOMBRE_INSTITUCION"
    :rol="authStore.rolPrincipal"
    :usuario-nombre="authStore.nombreCompleto"
    :usuario-rol="authStore.rolPrincipal ?? ''"
    @cerrar-sesion="handleCerrarSesion"
  >
    <RouterView />
  </AppLayout>
</template>
