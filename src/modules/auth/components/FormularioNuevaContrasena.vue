<script setup lang="ts">
import { ref } from 'vue';

import { useReglasContrasena } from '@/modules/auth/composables/useReglasContrasena';
import RequisitosContrasena from '@/modules/auth/components/RequisitosContrasena.vue';
import BaseBoton from '@/shared/components/forms/BaseBoton.vue';
import BaseInput from '@/shared/components/forms/BaseInput.vue';

/**
 * Formulario de contraseña nueva: dos campos, la lista de requisitos en vivo y el botón de envío. Lo usan el
 * primer acceso y el restablecimiento. El espacio `default` queda entre los requisitos y el botón (para
 * avisos) y el espacio `acciones`, bajo el botón.
 */
interface Props {
  /** Texto del botón de envío. */
  textoBoton: string;
  /** Hay un envío en curso: bloquea los campos y muestra el botón ocupado. */
  cargando?: boolean;
  /** Bloquea los campos y el botón (por ejemplo, tras un envío correcto). */
  deshabilitado?: boolean;
}

withDefaults(defineProps<Props>(), { cargando: false, deshabilitado: false });
const emit = defineEmits<{ enviar: [contrasena: string] }>();

const nuevaContrasena = ref('');
const confirmarContrasena = ref('');
const reglas = useReglasContrasena(nuevaContrasena, confirmarContrasena);

function enviar(): void {
  if (!reglas.formularioValido.value) {
    return;
  }
  emit('enviar', nuevaContrasena.value);
}
</script>

<template>
  <form class="formulario-contrasena" @submit.prevent="enviar">
    <BaseInput
      v-model="nuevaContrasena"
      etiqueta="Nueva contraseña"
      tipo="password"
      obligatorio
      :deshabilitado="cargando || deshabilitado"
      placeholder="Ingrese su nueva contraseña"
    />

    <BaseInput
      v-model="confirmarContrasena"
      etiqueta="Confirmar nueva contraseña"
      tipo="password"
      obligatorio
      :deshabilitado="cargando || deshabilitado"
      placeholder="Repita la nueva contraseña"
    />

    <RequisitosContrasena :reglas="reglas" :mostrar-coincidencia="confirmarContrasena.length > 0" />

    <slot />

    <div class="formulario-contrasena__acciones">
      <BaseBoton
        tipo="submit"
        bloque
        :cargando="cargando"
        :deshabilitado="!reglas.formularioValido.value || deshabilitado"
      >
        {{ textoBoton }}
      </BaseBoton>
      <slot name="acciones" />
    </div>
  </form>
</template>

<style scoped>
.formulario-contrasena {
  display: flex;
  flex-direction: column;
  gap: var(--espaciado-lg);
}

.formulario-contrasena__acciones {
  display: flex;
  flex-direction: column;
  gap: var(--espaciado-sm);
  margin-top: var(--espaciado-xs);
}
</style>
