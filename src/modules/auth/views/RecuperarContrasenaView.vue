<script setup lang="ts">
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';

import MarcoAuth from '@/modules/auth/components/MarcoAuth.vue';
import { useAuthStore } from '@/modules/auth/stores/authStore';
import BaseAlerta from '@/shared/components/feedback/BaseAlerta.vue';
import BaseBoton from '@/shared/components/forms/BaseBoton.vue';
import BaseInput from '@/shared/components/forms/BaseInput.vue';
import { useErrorApi } from '@/shared/composables/useErrorApi';

const router = useRouter();
const authStore = useAuthStore();
const { mensaje, manejarError, limpiarError, tipoAlerta } = useErrorApi();

const correoAcceso = ref('');
const cargando = ref(false);
const enviado = ref(false);
// El correo al que se pidió el enlace, tal como se envió: es el que muestra el aviso.
const correoEnviado = ref('');
const sinCorreo = computed(() => correoAcceso.value.trim() === '');

/**
 * Pide el enlace. El aviso de «Revise su correo» es el mismo exista o no la cuenta: el servidor responde
 * igual en ambos casos, así que la pantalla tampoco revela qué correos están registrados.
 */
async function handleSubmit(): Promise<void> {
  limpiarError();
  cargando.value = true;
  try {
    const correo = correoAcceso.value.trim();
    await authStore.solicitarRecuperacion(correo);
    correoEnviado.value = correo;
    enviado.value = true;
  } catch (error: unknown) {
    manejarError(error);
  } finally {
    cargando.value = false;
  }
}

function handleSolicitarOtro(): void {
  enviado.value = false;
}

async function handleVolverALogin(): Promise<void> {
  await router.push({ name: 'login' });
}
</script>

<template>
  <MarcoAuth>
    <div class="recuperar">
      <h1 class="recuperar__titulo">¿Olvidó su contraseña?</h1>

      <div v-if="enviado" class="recuperar__contenido">
        <BaseAlerta tipo="exito" titulo="Revise su correo">
          Si <strong>{{ correoEnviado }}</strong> está registrado, le enviamos un enlace para
          restablecer su contraseña. El enlace tiene vigencia limitada y solo puede usarse una vez.
        </BaseAlerta>
        <p class="recuperar__ayuda">
          ¿No le llegó? Revise la carpeta de correo no deseado o solicite otro enlace.
        </p>
        <BaseBoton @click="handleVolverALogin"> Volver a iniciar sesión </BaseBoton>
        <button type="button" class="recuperar__enlace" @click="handleSolicitarOtro">
          Solicitar otro enlace
        </button>
      </div>

      <form v-else class="recuperar__contenido" @submit.prevent="handleSubmit">
        <p class="recuperar__subtitulo">
          Ingrese el correo de su cuenta institucional. Si está registrado, le enviaremos un enlace
          para restablecer su contraseña.
        </p>

        <BaseInput
          v-model="correoAcceso"
          etiqueta="Correo de acceso"
          tipo="email"
          placeholder="usuario@colegio.edu.pe"
          obligatorio
          :deshabilitado="cargando"
        />

        <BaseAlerta v-if="mensaje" :tipo="tipoAlerta">
          {{ mensaje }}
        </BaseAlerta>

        <BaseBoton tipo="submit" :cargando="cargando" :deshabilitado="sinCorreo">
          Enviar enlace
        </BaseBoton>
        <RouterLink class="recuperar__enlace" to="/login"> Volver a iniciar sesión </RouterLink>
      </form>
    </div>
  </MarcoAuth>
</template>

<style scoped>
.recuperar {
  display: flex;
  flex-direction: column;
  gap: var(--espaciado-lg);
}

.recuperar__titulo {
  font-size: var(--fuente-titulo-2);
  font-weight: var(--peso-enfasis);
  color: var(--color-texto);
  text-align: center;
}

.recuperar__contenido {
  display: flex;
  flex-direction: column;
  gap: var(--espaciado-lg);
}

.recuperar__subtitulo {
  font-size: var(--fuente-secundario);
  color: var(--color-texto-secundario);
  text-align: center;
}

.recuperar__ayuda {
  font-size: var(--fuente-secundario);
  color: var(--color-texto-secundario);
  text-align: center;
}

.recuperar__enlace {
  display: inline-flex;
  gap: var(--espaciado-xs);
  align-items: center;
  justify-content: center;
  padding: 0;
  font-size: var(--fuente-secundario);
  color: var(--color-primario);
  text-align: center;
  text-decoration: none;
  cursor: pointer;
  background: none;
  border: none;
  border-radius: var(--radio-xs);
}

.recuperar__enlace:hover {
  text-decoration: underline;
}

.recuperar__enlace:focus-visible {
  outline: var(--contorno-foco);
  outline-offset: 2px;
}
</style>
