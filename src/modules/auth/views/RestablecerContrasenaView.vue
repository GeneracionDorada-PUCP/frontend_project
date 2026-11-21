<script setup lang="ts">
import { Check, ShieldCheck } from '@lucide/vue';
import { onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';

import MarcoAuth from '@/modules/auth/components/MarcoAuth.vue';
import FormularioNuevaContrasena from '@/modules/auth/components/FormularioNuevaContrasena.vue';
import { useAuthStore } from '@/modules/auth/stores/authStore';
import BaseAlerta from '@/shared/components/feedback/BaseAlerta.vue';
import BaseLoader from '@/shared/components/feedback/BaseLoader.vue';
import BaseBoton from '@/shared/components/forms/BaseBoton.vue';
import { useErrorApi } from '@/shared/composables/useErrorApi';

type Estado = 'validando' | 'formulario' | 'exito' | 'invalido';

const route = useRoute();
const router = useRouter();
const authStore = useAuthStore();
const { categoria, mensaje, manejarError, limpiarError, tipoAlerta } = useErrorApi();

// El token se guarda solo en memoria: se lee una vez y se quita de la barra de direcciones.
const tokenEnlace = typeof route.query.token === 'string' ? route.query.token : '';
const estado = ref<Estado>('validando');
const cargando = ref(false);

async function validarEnlace(): Promise<void> {
  if (tokenEnlace === '') {
    estado.value = 'invalido';
    return;
  }
  try {
    estado.value = (await authStore.validarEnlace(tokenEnlace)) ? 'formulario' : 'invalido';
  } catch (error: unknown) {
    manejarError(error);
    estado.value = 'invalido';
  }
}

onMounted(async () => {
  await router.replace({ name: 'restablecer-contrasena' });
  await validarEnlace();
});

/**
 * Tras un rechazo del servidor se vuelve a consultar el enlace: si ya no sirve (venció o se usó mientras
 * se escribía) se pasa al aviso de enlace no válido; si sirve, el error es de la contraseña y se queda
 * en el formulario con lo escrito.
 */
async function revalidarEnlace(): Promise<void> {
  try {
    if (!(await authStore.validarEnlace(tokenEnlace))) {
      limpiarError();
      estado.value = 'invalido';
    }
  } catch {
    // Sin respuesta para revalidar: se conserva el error original del cambio, ya visible en el formulario.
  }
}

async function handleEnviar(contrasena: string): Promise<void> {
  limpiarError();
  cargando.value = true;
  try {
    await authStore.restablecerContrasena(tokenEnlace, contrasena);
    estado.value = 'exito';
  } catch (error: unknown) {
    manejarError(error);
    if (categoria.value === 'validacion') {
      await revalidarEnlace();
    }
  } finally {
    cargando.value = false;
  }
}

async function handleIrALogin(): Promise<void> {
  await router.push({ name: 'login' });
}

async function handleSolicitarNuevo(): Promise<void> {
  await router.push({ name: 'recuperar-contrasena' });
}
</script>

<template>
  <MarcoAuth>
    <div class="restablecer">
      <h1 v-if="estado !== 'exito'" class="restablecer__titulo">Crear nueva contraseña</h1>

      <BaseLoader v-if="estado === 'validando'" tamano="grande" texto="Validando el enlace…" />

      <template v-else-if="estado === 'formulario'">
        <p class="restablecer__texto">Defina una nueva contraseña para su cuenta.</p>
        <FormularioNuevaContrasena
          texto-boton="Cambiar contraseña"
          :cargando="cargando"
          @enviar="handleEnviar"
        >
          <BaseAlerta v-if="mensaje" :tipo="tipoAlerta">
            {{ mensaje }}
          </BaseAlerta>
        </FormularioNuevaContrasena>
      </template>

      <div v-else-if="estado === 'exito'" class="restablecer__contenido restablecer__exito">
        <span class="restablecer__sello">
          <ShieldCheck class="restablecer__icono-sello" aria-hidden="true" />
        </span>
        <h1 class="restablecer__exito-titulo" role="status">Contraseña cambiada</h1>
        <ul class="restablecer__resumen">
          <li>
            <Check class="restablecer__icono-punto" aria-hidden="true" />Contraseña actualizada
          </li>
          <li>
            <Check class="restablecer__icono-punto" aria-hidden="true" />Demás sesiones cerradas
          </li>
          <li>
            <Check class="restablecer__icono-punto" aria-hidden="true" />El enlace ya no se puede
            reutilizar
          </li>
        </ul>
        <BaseBoton bloque @click="handleIrALogin">Ir a iniciar sesión</BaseBoton>
      </div>

      <div v-else class="restablecer__contenido">
        <BaseAlerta tipo="error" titulo="El enlace no es válido">
          El enlace venció o ya fue utilizado. Solicite uno nuevo para restablecer su contraseña.
        </BaseAlerta>
        <BaseAlerta v-if="mensaje" :tipo="tipoAlerta">
          {{ mensaje }}
        </BaseAlerta>
        <BaseBoton @click="handleSolicitarNuevo">Solicitar un nuevo enlace</BaseBoton>
        <RouterLink class="restablecer__enlace" to="/login">Volver a iniciar sesión</RouterLink>
      </div>
    </div>
  </MarcoAuth>
</template>

<style scoped>
.restablecer {
  display: flex;
  flex-direction: column;
  gap: var(--espaciado-lg);
}

.restablecer__titulo {
  font-size: var(--fuente-titulo-2);
  font-weight: var(--peso-enfasis);
  color: var(--color-texto);
  text-align: center;
}

.restablecer__texto {
  font-size: var(--fuente-secundario);
  color: var(--color-texto-secundario);
  text-align: center;
}

.restablecer__contenido {
  display: flex;
  flex-direction: column;
  gap: var(--espaciado-lg);
}

.restablecer__exito {
  align-items: center;
}

.restablecer__sello {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 80px;
  height: 80px;
  color: var(--color-exito);
  background-color: var(--color-exito-10);
  border-radius: var(--radio-circulo);
}

.restablecer__icono-sello {
  width: var(--icono-xl);
  height: var(--icono-xl);
}

.restablecer__exito-titulo {
  font-size: var(--fuente-titulo-2);
  font-weight: var(--peso-enfasis);
  color: var(--color-texto);
}

.restablecer__resumen {
  display: flex;
  flex-direction: column;
  gap: var(--espaciado-sm);
  width: 100%;
  padding: 0;
  margin: 0;
  font-size: var(--fuente-secundario);
  color: var(--color-texto);
  list-style: none;
}

.restablecer__resumen li {
  display: flex;
  gap: var(--espaciado-sm);
  align-items: center;
}

.restablecer__icono-punto {
  flex-shrink: 0;
  width: var(--icono-sm);
  height: var(--icono-sm);
  color: var(--color-exito);
}

.restablecer__enlace {
  font-size: var(--fuente-secundario);
  color: var(--color-primario);
  text-align: center;
  text-decoration: none;
  border-radius: var(--radio-xs);
}

.restablecer__enlace:hover {
  text-decoration: underline;
}

.restablecer__enlace:focus-visible {
  outline: var(--contorno-foco);
  outline-offset: 2px;
}
</style>
