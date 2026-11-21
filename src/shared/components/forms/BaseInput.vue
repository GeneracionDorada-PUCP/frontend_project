<script setup lang="ts">
import { computed, ref, useId } from 'vue';
import { Eye, EyeOff } from '@lucide/vue';

import BaseCampo from './BaseCampo.vue';

interface Props {
  id?: string;
  tipo?: 'text' | 'password' | 'email' | 'number' | 'tel' | 'search' | 'date' | 'time';
  etiqueta?: string;
  obligatorio?: boolean;
  placeholder?: string;
  ayuda?: string;
  error?: string;
  deshabilitado?: boolean;
}

// Los atributos que no son props (name, autocomplete, maxlength...) van al <input>, no al contenedor.
defineOptions({ inheritAttrs: false });

const props = withDefaults(defineProps<Props>(), {
  id: undefined,
  tipo: 'text',
  etiqueta: undefined,
  obligatorio: false,
  placeholder: undefined,
  ayuda: undefined,
  error: undefined,
  deshabilitado: false,
});

const valor = defineModel<string>({ default: '' });

const idGenerado = useId();
const idControl = computed(() => props.id ?? idGenerado);

const idDescripcion = computed(() => {
  if (props.error) {
    return `${idControl.value}-error`;
  }
  return props.ayuda ? `${idControl.value}-ayuda` : undefined;
});

// En los campos de contraseña, un botón junto al campo alterna entre ocultar y mostrar el texto.
const esContrasena = computed(() => props.tipo === 'password');
const contrasenaVisible = ref(false);
const tipoActual = computed(() =>
  esContrasena.value && contrasenaVisible.value ? 'text' : props.tipo,
);

function handleAlternarVisibilidad(): void {
  contrasenaVisible.value = !contrasenaVisible.value;
}
</script>

<template>
  <BaseCampo
    :id-control="idControl"
    :etiqueta="etiqueta"
    :obligatorio="obligatorio"
    :ayuda="ayuda"
    :error="error"
  >
    <div class="base-input__contenedor">
      <input
        v-bind="$attrs"
        :id="idControl"
        v-model="valor"
        class="base-input"
        :class="{ 'base-input--error': error, 'base-input--con-boton': esContrasena }"
        :type="tipoActual"
        :placeholder="placeholder"
        :disabled="deshabilitado"
        :required="obligatorio"
        :aria-invalid="error ? 'true' : undefined"
        :aria-describedby="idDescripcion"
      />
      <button
        v-if="esContrasena"
        type="button"
        class="base-input__ver"
        :aria-label="contrasenaVisible ? 'Ocultar contraseña' : 'Mostrar contraseña'"
        :aria-pressed="contrasenaVisible"
        :disabled="deshabilitado"
        @click="handleAlternarVisibilidad"
      >
        <EyeOff v-if="contrasenaVisible" class="base-input__icono" aria-hidden="true" />
        <Eye v-else class="base-input__icono" aria-hidden="true" />
      </button>
    </div>
  </BaseCampo>
</template>

<style scoped>
.base-input__contenedor {
  position: relative;
}

.base-input {
  width: 100%;
  height: var(--alto-control);
  padding: 0 var(--espaciado-md);
  font-family: var(--fuente-base);
  font-size: var(--fuente-cuerpo);
  color: var(--color-texto);
  background-color: var(--color-superficie);
  border: 1px solid var(--color-borde-campo);
  border-radius: var(--radio-sm);
  transition:
    border-color var(--transicion-foco) ease-out,
    box-shadow var(--transicion-foco) ease-out;
}

.base-input--con-boton {
  padding-right: calc(var(--alto-control) + var(--espaciado-xs));
}

.base-input::placeholder {
  color: var(--color-placeholder);
}

.base-input:focus {
  outline: none;
  border-color: var(--color-primario);
  box-shadow: var(--anillo-foco);
}

.base-input--error {
  border-color: var(--color-error);
}

.base-input--error:focus {
  border-color: var(--color-error);
  box-shadow: 0 0 0 3px var(--color-error-15);
}

.base-input:disabled {
  color: var(--color-deshabilitado-texto);
  cursor: not-allowed;
  background-color: var(--color-superficie-neutra);
  border-color: var(--color-borde-campo);
}

.base-input:disabled::placeholder {
  color: var(--color-deshabilitado-texto);
}

.base-input__ver {
  position: absolute;
  top: 0;
  right: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  width: var(--alto-control);
  height: var(--alto-control);
  padding: 0;
  color: var(--color-texto-secundario);
  cursor: pointer;
  background: none;
  border: none;
  border-radius: var(--radio-sm);
}

.base-input__ver:hover:not(:disabled) {
  color: var(--color-primario);
}

.base-input__ver:focus-visible {
  outline: var(--contorno-foco);
  outline-offset: -2px;
}

.base-input__ver:disabled {
  color: var(--color-deshabilitado-texto);
  cursor: not-allowed;
}

.base-input__icono {
  width: var(--icono-md);
  height: var(--icono-md);
}

@media (prefers-reduced-motion: reduce) {
  .base-input {
    transition: none;
  }
}
</style>
