<script setup lang="ts">
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import { Check, ShieldCheck, X } from '@lucide/vue';

import { useAuthStore } from '@/modules/auth/stores/authStore';
import { recargarEnLogin } from '@/modules/auth/utils/recargarEnLogin';
import BaseAlerta from '@/shared/components/feedback/BaseAlerta.vue';
import BaseBoton from '@/shared/components/forms/BaseBoton.vue';
import BaseInput from '@/shared/components/forms/BaseInput.vue';
import { useErrorApi } from '@/shared/composables/useErrorApi';

const router = useRouter();
const authStore = useAuthStore();
const { mensaje, manejarError, limpiarError, tipoAlerta } = useErrorApi();

const nuevaContrasena = ref('');
const confirmarContrasena = ref('');
const cargando = ref(false);
const exitoMensaje = ref<string | null>(null);

// Reglas de validación en tiempo real
const tieneLongitud = computed(() => nuevaContrasena.value.length >= 8);
const tieneMayuscula = computed(() => /[A-Z]/.test(nuevaContrasena.value));
const tieneMinuscula = computed(() => /[a-z]/.test(nuevaContrasena.value));
const tieneNumero = computed(() => /\d/.test(nuevaContrasena.value));
const tieneSimbolo = computed(() =>
  /[!@#$%^&*()_+\-=[\]{}|;:,.<>?]/.test(nuevaContrasena.value),
);
const contrasenasCoinciden = computed(
  () =>
    nuevaContrasena.value.length > 0 &&
    nuevaContrasena.value === confirmarContrasena.value,
);

const formularioValido = computed(() => {
  return (
    tieneLongitud.value &&
    tieneMayuscula.value &&
    tieneMinuscula.value &&
    tieneNumero.value &&
    tieneSimbolo.value &&
    contrasenasCoinciden.value
  );
});

async function handleSubmit(): Promise<void> {
  if (!formularioValido.value) {
    return;
  }
  limpiarError();
  exitoMensaje.value = null;
  cargando.value = true;

  try {
    const res = await authStore.cambiarPasswordInicial(nuevaContrasena.value);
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
          Por su seguridad, debe establecer una contraseña definitiva antes de ingresar
          al sistema por primera vez.
        </p>
      </header>

      <form class="primer-acceso__form" @submit.prevent="handleSubmit">
        <BaseInput
          v-model="nuevaContrasena"
          etiqueta="Nueva contraseña"
          tipo="password"
          obligatorio
          :deshabilitado="cargando || Boolean(exitoMensaje)"
          placeholder="Ingrese su nueva contraseña"
        />

        <BaseInput
          v-model="confirmarContrasena"
          etiqueta="Confirmar nueva contraseña"
          tipo="password"
          obligatorio
          :deshabilitado="cargando || Boolean(exitoMensaje)"
          placeholder="Repita la nueva contraseña"
        />

        <!-- Lista de requisitos de contraseña -->
        <div class="requisitos" aria-live="polite">
          <p class="requisitos__titulo">Requisitos de seguridad:</p>
          <ul class="requisitos__lista">
            <li :class="{ 'requisitos__item--cumplido': tieneLongitud }">
              <component :is="tieneLongitud ? Check : X" class="requisitos__icono" />
              Mínimo 8 caracteres
            </li>
            <li :class="{ 'requisitos__item--cumplido': tieneMayuscula }">
              <component :is="tieneMayuscula ? Check : X" class="requisitos__icono" />
              Al menos una letra mayúscula
            </li>
            <li :class="{ 'requisitos__item--cumplido': tieneMinuscula }">
              <component :is="tieneMinuscula ? Check : X" class="requisitos__icono" />
              Al menos una letra minúscula
            </li>
            <li :class="{ 'requisitos__item--cumplido': tieneNumero }">
              <component :is="tieneNumero ? Check : X" class="requisitos__icono" />
              Al menos un número
            </li>
            <li :class="{ 'requisitos__item--cumplido': tieneSimbolo }">
              <component :is="tieneSimbolo ? Check : X" class="requisitos__icono" />
              Al menos un símbolo especial (!@#$%...)
            </li>
            <li
              v-if="confirmarContrasena.length > 0"
              :class="{ 'requisitos__item--cumplido': contrasenasCoinciden }"
            >
              <component :is="contrasenasCoinciden ? Check : X" class="requisitos__icono" />
              Las contraseñas coinciden
            </li>
          </ul>
        </div>

        <BaseAlerta v-if="exitoMensaje" tipo="exito">
          {{ exitoMensaje }}
        </BaseAlerta>

        <BaseAlerta v-else-if="mensaje" :tipo="tipoAlerta">
          {{ mensaje }}
        </BaseAlerta>

        <div class="primer-acceso__acciones">
          <BaseBoton
            tipo="submit"
            :cargando="cargando"
            :deshabilitado="!formularioValido || Boolean(exitoMensaje)"
          >
            Activar Cuenta y Continuar
          </BaseBoton>

          <button
            type="button"
            class="primer-acceso__btn-cancelar"
            :disabled="cargando"
            @click="handleCerrarSesion"
          >
            Cerrar sesión
          </button>
        </div>
      </form>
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

.primer-acceso__form {
  display: flex;
  flex-direction: column;
  gap: var(--espacio-md);
}

.requisitos {
  padding: var(--espacio-md);
  background-color: var(--color-superficie-variante, #f8fafc);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio-sm, 6px);
}

.requisitos__titulo {
  font-size: var(--texto-xs, 0.75rem);
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: var(--color-texto-secundario);
  margin-bottom: var(--espacio-xs);
}

.requisitos__lista {
  list-style: none;
  padding: 0;
  margin: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.requisitos__lista li {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: var(--texto-sm, 0.85rem);
  color: var(--color-texto-secundario);
  transition: color 0.2s ease;
}

.requisitos__icono {
  width: 14px;
  height: 14px;
  flex-shrink: 0;
  color: var(--color-error, #ef4444);
}

.requisitos__item--cumplido {
  color: var(--color-exito, #16a34a) !important;
  font-weight: 500;
}

.requisitos__item--cumplido .requisitos__icono {
  color: var(--color-exito, #16a34a);
}

.primer-acceso__acciones {
  display: flex;
  flex-direction: column;
  gap: var(--espacio-sm);
  margin-top: var(--espacio-sm);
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
