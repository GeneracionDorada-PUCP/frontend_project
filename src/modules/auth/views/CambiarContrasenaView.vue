<script setup lang="ts">
import { computed, ref } from 'vue';
import { onBeforeRouteLeave, useRouter } from 'vue-router';
import { ArrowLeft, Check, X } from '@lucide/vue';

import RequisitosContrasena from '@/modules/auth/components/RequisitosContrasena.vue';
import { useReglasContrasena } from '@/modules/auth/composables/useReglasContrasena';
import { useAuthStore } from '@/modules/auth/stores/authStore';
import BaseAlerta from '@/shared/components/feedback/BaseAlerta.vue';
import BaseBoton from '@/shared/components/forms/BaseBoton.vue';
import BaseInput from '@/shared/components/forms/BaseInput.vue';
import PageHeader from '@/shared/components/layout/PageHeader.vue';
import { useErrorApi } from '@/shared/composables/useErrorApi';
import { useToast } from '@/shared/composables/useToast';

const router = useRouter();
const authStore = useAuthStore();
const toast = useToast();
const { mensaje, manejarError, limpiarError, tipoAlerta } = useErrorApi();

const contrasenaActual = ref('');
const nuevaContrasena = ref('');
const confirmacion = ref('');
const cargando = ref(false);
// Se activa cuando el servidor ya aceptó el cambio: evita un segundo envío mientras se vuelve al perfil.
const terminado = ref(false);

const reglas = useReglasContrasena(nuevaContrasena, confirmacion, contrasenaActual);
const puedeEnviar = computed(
  () => !terminado.value && contrasenaActual.value.length > 0 && reglas.formularioValido.value,
);

// Mientras el cambio está en curso no se puede salir de la página: si se saliera, un error del servidor
// (como la contraseña actual incorrecta) no lo vería nadie y, al terminar, se llevaría de vuelta al perfil.
onBeforeRouteLeave(() => !cargando.value);

async function volverAlPerfil(): Promise<void> {
  await router.push({ name: 'mi-perfil' });
}

/**
 * Cambia la contraseña. El store guarda el token nuevo que entrega el servidor, así que la sesión sigue
 * abierta; un error (como la contraseña actual incorrecta) se muestra aquí sin perder lo escrito. Un 401
 * (cuenta bloqueada) no se trata aquí: lo resuelve el interceptor de la API llevando al login.
 */
async function handleSubmit(): Promise<void> {
  if (!puedeEnviar.value || cargando.value) {
    return;
  }
  limpiarError();
  cargando.value = true;
  try {
    await authStore.cambiarContrasena(contrasenaActual.value, nuevaContrasena.value);
    terminado.value = true;
    toast.exito('Contraseña cambiada correctamente. Se cerraron sus demás sesiones.');
  } catch (error: unknown) {
    manejarError(error);
  } finally {
    cargando.value = false;
  }
  if (terminado.value) {
    await volverAlPerfil();
  }
}
</script>

<template>
  <section class="cambiar-contrasena">
    <RouterLink
      class="cambiar-contrasena__volver"
      :class="{ 'cambiar-contrasena__volver--deshabilitado': cargando }"
      :to="{ name: 'mi-perfil' }"
      :aria-disabled="cargando ? 'true' : undefined"
      :tabindex="cargando ? -1 : undefined"
    >
      <ArrowLeft class="cambiar-contrasena__flecha" aria-hidden="true" />
      Volver a Mi Perfil
    </RouterLink>

    <PageHeader
      titulo="Cambiar contraseña"
      subtitulo="Ingrese su contraseña actual y defina una nueva. Al cambiarla se cerrarán sus demás sesiones abiertas; esta sesión continúa."
    />

    <form
      class="cambiar-contrasena__tarjeta"
      data-testid="form-cambiar-contrasena"
      @submit.prevent="handleSubmit"
    >
      <div class="cambiar-contrasena__columnas">
        <div class="cambiar-contrasena__campos">
          <BaseInput
            v-model="contrasenaActual"
            etiqueta="Contraseña actual"
            tipo="password"
            obligatorio
            :deshabilitado="cargando"
            placeholder="Ingrese su contraseña actual"
          />
          <BaseInput
            v-model="nuevaContrasena"
            etiqueta="Nueva contraseña"
            tipo="password"
            obligatorio
            :deshabilitado="cargando"
            placeholder="Ingrese su nueva contraseña"
          />
          <BaseInput
            v-model="confirmacion"
            etiqueta="Confirmar nueva contraseña"
            tipo="password"
            obligatorio
            :deshabilitado="cargando"
            placeholder="Repita la nueva contraseña"
          />
        </div>

        <div class="cambiar-contrasena__lateral">
          <RequisitosContrasena
            :reglas="reglas"
            :mostrar-coincidencia="confirmacion.length > 0"
            mostrar-distinta-de-la-actual
          />
          <BaseAlerta tipo="info" titulo="Cinco intentos fallidos bloquean su cuenta">
            Si se equivoca 5 veces con su contraseña actual, su cuenta se bloquea por 15 minutos.
          </BaseAlerta>
        </div>
      </div>

      <BaseAlerta v-if="mensaje" :tipo="tipoAlerta">
        {{ mensaje }}
      </BaseAlerta>

      <div class="cambiar-contrasena__acciones">
        <BaseBoton
          tipo="button"
          variante="cancelar"
          :icono="X"
          :deshabilitado="cargando"
          @click="volverAlPerfil"
        >
          Cancelar
        </BaseBoton>
        <BaseBoton tipo="submit" :icono="Check" :cargando="cargando" :deshabilitado="!puedeEnviar">
          Cambiar contraseña
        </BaseBoton>
      </div>
    </form>
  </section>
</template>

<style scoped>
.cambiar-contrasena {
  display: flex;
  flex-direction: column;
  gap: var(--espaciado-lg);
}

.cambiar-contrasena__volver {
  display: inline-flex;
  gap: var(--espaciado-sm);
  align-items: center;
  align-self: flex-start;
  font-size: var(--fuente-secundario);
  color: var(--color-primario);
  text-decoration: none;
  border-radius: var(--radio-xs);
}

.cambiar-contrasena__volver--deshabilitado {
  pointer-events: none;
  cursor: not-allowed;
  opacity: 0.5;
}

.cambiar-contrasena__volver:hover {
  text-decoration: underline;
}

.cambiar-contrasena__volver:focus-visible {
  outline: var(--contorno-foco);
  outline-offset: 2px;
}

.cambiar-contrasena__flecha {
  width: var(--icono-sm);
  height: var(--icono-sm);
}

.cambiar-contrasena__tarjeta {
  display: flex;
  flex-direction: column;
  gap: var(--espaciado-2xl);
  padding: var(--espaciado-2xl);
  background-color: var(--color-superficie);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio-md);
  box-shadow: var(--sombra-sm);
}

.cambiar-contrasena__columnas {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--espaciado-2xl);
  align-items: start;
}

.cambiar-contrasena__campos,
.cambiar-contrasena__lateral {
  display: flex;
  flex-direction: column;
  gap: var(--espaciado-lg);
}

.cambiar-contrasena__acciones {
  display: flex;
  gap: var(--espaciado-sm);
  justify-content: flex-end;
}

@media (max-width: 767px) {
  .cambiar-contrasena__columnas {
    grid-template-columns: 1fr;
  }

  .cambiar-contrasena__tarjeta {
    padding: var(--espaciado-lg);
  }
}
</style>
