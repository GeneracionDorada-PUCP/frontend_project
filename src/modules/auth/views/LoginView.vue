<script setup lang="ts">
import { computed, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';

import MarcoAuth from '@/modules/auth/components/MarcoAuth.vue';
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
const cuentaBloqueada = computed(() => route.query.motivo === 'cuenta-bloqueada');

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
  <MarcoAuth>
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
      <BaseAlerta v-if="cuentaBloqueada" tipo="error">
        Su cuenta está bloqueada. Comuníquese con la administración.
      </BaseAlerta>
      <BaseAlerta v-if="mensaje" :tipo="tipoAlerta">
        {{ mensaje }}
      </BaseAlerta>

      <BaseBoton tipo="submit" bloque :cargando="cargando">Ingresar</BaseBoton>

      <RouterLink class="login__enlace" to="/recuperar-contrasena">
        ¿Olvidó su contraseña?
      </RouterLink>
    </form>
  </MarcoAuth>
</template>

<style scoped>
.login__form {
  display: flex;
  flex-direction: column;
  gap: var(--espaciado-lg);
}

.login__titulo {
  font-size: var(--fuente-titulo-2);
  font-weight: var(--peso-enfasis);
  line-height: var(--interlineado-base);
  color: var(--color-texto);
  text-align: center;
}

.login__subtitulo {
  margin-top: calc(var(--espaciado-sm) * -1);
  font-size: var(--fuente-secundario);
  color: var(--color-texto-secundario);
  text-align: center;
}

.login__enlace {
  font-size: var(--fuente-secundario);
  color: var(--color-primario);
  text-align: center;
  text-decoration: none;
  border-radius: var(--radio-xs);
}

.login__enlace:hover {
  text-decoration: underline;
}

.login__enlace:focus-visible {
  outline: var(--contorno-foco);
  outline-offset: 2px;
}
</style>
