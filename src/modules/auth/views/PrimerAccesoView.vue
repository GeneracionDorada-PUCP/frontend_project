<script setup lang="ts">
import { ref } from 'vue';
import { useRouter } from 'vue-router';
import { ShieldCheck } from '@lucide/vue';

import FormularioNuevaContrasena from '@/modules/auth/components/FormularioNuevaContrasena.vue';
import { useAuthStore } from '@/modules/auth/stores/authStore';
import { recargarEnLogin } from '@/modules/auth/utils/recargarEnLogin';
import BaseAlerta from '@/shared/components/feedback/BaseAlerta.vue';
import { useErrorApi } from '@/shared/composables/useErrorApi';

const router = useRouter();
const authStore = useAuthStore();
const { mensaje, manejarError, limpiarError, tipoAlerta } = useErrorApi();

const cargando = ref(false);
const exitoMensaje = ref<string | null>(null);

async function handleSubmit(nuevaContrasena: string): Promise<void> {
  limpiarError();
  exitoMensaje.value = null;
  cargando.value = true;

  try {
    const res = await authStore.cambiarPasswordInicial(nuevaContrasena);
    exitoMensaje.value = res || 'Contraseña configurada con éxito. Accediendo...';
    setTimeout(() => {
      router.push({ name: 'inicio' });
    }, 1500);
  } catch (error: unknown) {
    manejarError(error);
  } finally {
    cargando.value = false;
  }
}

async function handleCerrarSesion(): Promise<void> {
  await authStore.logout();
  recargarEnLogin(router);
}
</script>

<template>
  <main class="primer-acceso">
    <div class="primer-acceso__card">
      <div class="primer-acceso__icono-wrapper">
        <ShieldCheck class="primer-acceso__icono" aria-hidden="true" />
      </div>

      <header class="primer-acceso__header">
        <h1 class="primer-acceso__titulo">Configuración de Contraseña</h1>
        <p class="primer-acceso__bienvenida" v-if="authStore.nombreCompleto">
          Hola, <strong>{{ authStore.nombreCompleto }}</strong>
        </p>
        <p class="primer-acceso__subtitulo">
          Por su seguridad, debe establecer una contraseña definitiva antes de ingresar al sistema
          por primera vez.
        </p>
      </header>

      <FormularioNuevaContrasena
        texto-boton="Activar Cuenta y Continuar"
        :cargando="cargando"
        :deshabilitado="Boolean(exitoMensaje)"
        @enviar="handleSubmit"
      >
        <BaseAlerta v-if="exitoMensaje" tipo="exito">
          {{ exitoMensaje }}
        </BaseAlerta>

        <BaseAlerta v-else-if="mensaje" :tipo="tipoAlerta">
          {{ mensaje }}
        </BaseAlerta>

        <template #acciones>
          <button
            type="button"
            class="primer-acceso__btn-cancelar"
            :disabled="cargando"
            @click="handleCerrarSesion"
          >
            Cerrar sesión
          </button>
        </template>
      </FormularioNuevaContrasena>
    </div>
  </main>
</template>

<style scoped>
.primer-acceso {
  display: flex;
  min-height: 100vh;
  align-items: center;
  justify-content: center;
  padding: var(--espacio-lg);
  background-color: var(--color-fondo);
}

.primer-acceso__card {
  display: flex;
  flex-direction: column;
  gap: var(--espacio-lg);
  width: 100%;
  max-width: 480px;
  padding: var(--espacio-xl);
  background-color: var(--color-superficie);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio);
  box-shadow: 0 6px 18px rgba(0, 0, 0, 0.08);
}

.primer-acceso__icono-wrapper {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 52px;
  height: 52px;
  margin: 0 auto;
  background-color: var(--color-primario-suave, #e0f2fe);
  border-radius: 50%;
}

.primer-acceso__icono {
  width: 28px;
  height: 28px;
  color: var(--color-primario, #0284c7);
}

.primer-acceso__header {
  text-align: center;
}

.primer-acceso__titulo {
  font-size: var(--texto-titulo);
  color: var(--color-texto);
  margin-bottom: var(--espacio-xs);
}

.primer-acceso__bienvenida {
  font-size: var(--texto-base);
  color: var(--color-texto);
  margin-bottom: var(--espacio-xs);
}

.primer-acceso__subtitulo {
  font-size: var(--texto-sm, 0.875rem);
  color: var(--color-texto-secundario);
  line-height: 1.4;
}

.primer-acceso__btn-cancelar {
  background: none;
  border: none;
  font-size: var(--texto-sm, 0.875rem);
  color: var(--color-texto-secundario);
  cursor: pointer;
  padding: var(--espacio-xs);
  text-decoration: underline;
}

.primer-acceso__btn-cancelar:hover {
  color: var(--color-texto);
}
</style>
