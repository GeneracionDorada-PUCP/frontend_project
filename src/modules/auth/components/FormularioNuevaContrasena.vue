<script setup lang="ts">
import { ref } from 'vue';
import { Check, X } from '@lucide/vue';

import { useReglasContrasena } from '@/modules/auth/composables/useReglasContrasena';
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
const {
  tieneLongitud,
  tieneMayuscula,
  tieneMinuscula,
  tieneNumero,
  tieneSimbolo,
  contrasenasCoinciden,
  formularioValido,
} = useReglasContrasena(nuevaContrasena, confirmarContrasena);

function enviar(): void {
  if (!formularioValido.value) {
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

    <slot />

    <div class="formulario-contrasena__acciones">
      <BaseBoton
        tipo="submit"
        :cargando="cargando"
        :deshabilitado="!formularioValido || deshabilitado"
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

.formulario-contrasena__acciones {
  display: flex;
  flex-direction: column;
  gap: var(--espacio-sm);
  margin-top: var(--espacio-sm);
}
</style>
