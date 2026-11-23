<script setup lang="ts">
import { useRouter } from 'vue-router';

import ModalSesionPorVencer from '@/modules/auth/components/ModalSesionPorVencer.vue';
import { useAuthStore } from '@/modules/auth/stores/authStore';
import { recargarEnLogin } from '@/modules/auth/utils/recargarEnLogin';
import AppLayout from '@/shared/components/layout/AppLayout.vue';
import { useRefrescoPeriodico } from '@/shared/composables/useRefrescoPeriodico';
import { useInstitucionStore } from '@/shared/stores/useInstitucionStore';

// El aviso de sesión por vencer está apagado hasta la última iteración (ver VITE_SESION_AVANZADA).
const sesionAvanzada = import.meta.env.VITE_SESION_AVANZADA === 'true';

const router = useRouter();
const authStore = useAuthStore();
const institucion = useInstitucionStore();

// Si otra persona cambia los roles de esta cuenta, el menú se entera sin recargar: al volver a la pestaña o cada minuto.
useRefrescoPeriodico(() => authStore.refrescarUsuario());

/** Cambia el rol con el que se ve el sistema y vuelve al inicio, que muestra los accesos de ese rol. */
function handleCambiarRol(rol: string): void {
  authStore.elegirRol(rol);
  void router.push({ name: 'inicio' });
}

async function handleCerrarSesion(): Promise<void> {
  await authStore.logout();
  recargarEnLogin(router);
}
</script>

<template>
  <AppLayout
    :nombre-institucion="institucion.nombre"
    :roles="authStore.rolesVista"
    :usuario-nombre="authStore.nombreCompleto"
    :usuario-rol="authStore.rolPrincipal ?? ''"
    :roles-disponibles="authStore.tieneVariosRoles ? authStore.roles : []"
    @cambiar-rol="handleCambiarRol"
    @cerrar-sesion="handleCerrarSesion"
  >
    <RouterView />
  </AppLayout>
  <ModalSesionPorVencer v-if="sesionAvanzada" />
</template>
