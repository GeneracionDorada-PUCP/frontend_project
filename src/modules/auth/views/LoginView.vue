<script setup lang="ts">
import { computed, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';

import { useAuthStore } from '@/modules/auth/stores/authStore';
import { elegirDestinoTrasLogin } from '@/modules/auth/utils/elegirDestinoTrasLogin';
import BaseAlerta from '@/shared/components/feedback/BaseAlerta.vue';
import BaseBoton from '@/shared/components/forms/BaseBoton.vue';
import BaseInput from '@/shared/components/forms/BaseInput.vue';
import { useErrorApi } from '@/shared/composables/useErrorApi';

const router = useRouter();
const route = useRoute();
const authStore = useAuthStore();
const { mensaje, manejarError, limpiarError, tipoAlerta } = useErrorApi();

const correoAcceso = ref('');
const contrasena = ref('');
const cargando = ref(false);
// Se llega con este motivo cuando el servidor rechazó el token en mitad del uso: venció o se cerró.
const sesionExpirada = computed(() => route.query.motivo === 'sesion-expirada');
const sesionCerrada = computed(() => route.query.motivo === 'sesion-cerrada');

async function handleSubmit(): Promise<void> {
  limpiarError();
  cargando.value = true;
  try {
    await authStore.login(correoAcceso.value, contrasena.value);
    if (authStore.debeCambiarPassword) {
      router.push({ name: 'primer-acceso' });
      return;
    }
    const redirigir = typeof route.query.redirigir === 'string' ? route.query.redirigir : undefined;
    router.push(elegirDestinoTrasLogin(router, redirigir, authStore.roles));
  } catch (error: unknown) {
    manejarError(error);
  } finally {
    cargando.value = false;
  }
}
</script>

<template>
  <main class="login">
    <form class="login__form" @submit.prevent="handleSubmit">
      <h1 class="login__titulo">Iniciar sesión</h1>
      <p class="login__subtitulo">Sistema de Gestión Escolar</p>

      <BaseInput
        v-model="correoAcceso"
        etiqueta="Correo de acceso"
        tipo="email"
        obligatorio
        :deshabilitado="cargando"
      />
      <BaseInput
        v-model="contrasena"
        etiqueta="Contraseña"
        tipo="password"
        obligatorio
        :deshabilitado="cargando"
      />

      <BaseAlerta v-if="sesionExpirada" tipo="info">
        Su sesión expiró. Inicie sesión de nuevo.
      </BaseAlerta>
      <BaseAlerta v-if="sesionCerrada" tipo="info">
        Su sesión se cerró. Inicie sesión de nuevo.
      </BaseAlerta>
      <BaseAlerta v-if="mensaje" :tipo="tipoAlerta">
        {{ mensaje }}
      </BaseAlerta>

      <BaseBoton tipo="submit" :cargando="cargando">Ingresar</BaseBoton>
    </form>
  </main>
</template>

<style scoped>
.login {
  display: flex;
  min-height: 100vh;
  align-items: center;
  justify-content: center;
  padding: var(--espacio-lg);
  background-color: var(--color-fondo);
}

.login__form {
  display: flex;
  flex-direction: column;
  gap: var(--espacio-lg);
  width: 100%;
  max-width: 400px;
  padding: var(--espacio-xl);
  background-color: var(--color-superficie);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.08);
}

.login__titulo {
  font-size: var(--texto-titulo);
  color: var(--color-texto);
}

.login__subtitulo {
  margin-bottom: var(--espacio-sm);
  color: var(--color-texto-secundario);
}
</style>
