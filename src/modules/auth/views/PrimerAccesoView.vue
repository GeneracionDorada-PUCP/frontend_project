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
/* 3.6 Marco de pantallas públicas (Primer acceso) */
.primer-acceso {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 100vh;
  padding: var(--espaciado-2xl) var(--espaciado-lg);
  background-color: var(--color-fondo);
}

.primer-acceso__card {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: var(--espaciado-lg);
  width: 100%;
  max-width: 440px;
  padding: var(--espaciado-3xl);
  overflow: hidden;
  background-color: var(--color-superficie);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio-md);
  box-shadow: var(--sombra-sm);
}

.primer-acceso__card::before {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 6px;
  content: '';
  background-color: var(--color-primario);
}

.primer-acceso__icono-wrapper {
  display: flex;
  align-items: center;
  justify-content: center;
  width: var(--espaciado-5xl);
  height: var(--espaciado-5xl);
  margin: 0 auto;
  background-color: var(--color-primario-10);
  border-radius: var(--radio-circulo);
}

.primer-acceso__icono {
  width: var(--icono-lg);
  height: var(--icono-lg);
  color: var(--color-primario);
}

.primer-acceso__header {
  text-align: center;
}

.primer-acceso__titulo {
  margin-bottom: var(--espaciado-xs);
  font-size: var(--fuente-titulo-2);
  font-weight: var(--peso-enfasis);
  color: var(--color-texto);
}

.primer-acceso__bienvenida {
  margin-bottom: var(--espaciado-xs);
  font-size: var(--fuente-cuerpo);
  color: var(--color-texto);
}

.primer-acceso__subtitulo {
  font-size: var(--fuente-secundario);
  line-height: var(--interlineado-base);
  color: var(--color-texto-secundario);
}

.primer-acceso__btn-cancelar {
  padding: var(--espaciado-xs);
  font-size: var(--fuente-secundario);
  color: var(--color-texto-secundario);
  text-decoration: underline;
  cursor: pointer;
  background: none;
  border: none;
  border-radius: var(--radio-xs);
}

.primer-acceso__btn-cancelar:hover {
  color: var(--color-texto);
}

.primer-acceso__btn-cancelar:focus-visible {
  outline: var(--contorno-foco);
  outline-offset: 2px;
}

@media (max-width: 767px) {
  .primer-acceso__card {
    padding: var(--espaciado-2xl) var(--espaciado-lg);
  }
}
</style>
