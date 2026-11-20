<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue';
import { Calendar, Eye, EyeOff } from '@lucide/vue';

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

// Contraseña
const esContrasena = computed(() => props.tipo === 'password');
const contrasenaVisible = ref(false);

// Fecha con máscara dd/mm/aaaa (guarda AAAA-MM-DD en v-model)
const esFecha = computed(() => props.tipo === 'date');
const inputFechaNativoRef = ref<HTMLInputElement | null>(null);
const textoFecha = ref('');

function isoADmy(iso: string): string {
  if (!iso) {
    return '';
  }
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso.trim());
  return match ? `${match[3]}/${match[2]}/${match[1]}` : '';
}

function dmyAIso(dmy: string): string {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(dmy.trim());
  if (!match) {
    return '';
  }
  const dia = Number(match[1]);
  const mes = Number(match[2]);
  const anio = Number(match[3]);
  if (mes < 1 || mes > 12 || dia < 1 || dia > 31 || anio < 1900) {
    return '';
  }
  const fecha = new Date(Date.UTC(anio, mes - 1, dia));
  if (
    fecha.getUTCFullYear() !== anio ||
    fecha.getUTCMonth() !== mes - 1 ||
    fecha.getUTCDate() !== dia
  ) {
    return '';
  }
  return `${match[3]}-${match[2]}-${match[1]}`;
}

watch(
  valor,
  (nuevoIso) => {
    if (!esFecha.value) {
      return;
    }
    const formateado = isoADmy(nuevoIso);
    if (formateado || !nuevoIso) {
      textoFecha.value = formateado;
    }
  },
  { immediate: true },
);

function handleInputFecha(evento: Event): void {
  const input = evento.target as HTMLInputElement;
  const digitos = input.value.replace(/\D/g, '').slice(0, 8);

  let formateado = digitos;
  if (digitos.length > 4) {
    formateado = `${digitos.slice(0, 2)}/${digitos.slice(2, 4)}/${digitos.slice(4)}`;
  } else if (digitos.length > 2) {
    formateado = `${digitos.slice(0, 2)}/${digitos.slice(2)}`;
  }

  textoFecha.value = formateado;
  input.value = formateado;

  if (digitos.length === 0) {
    valor.value = '';
    return;
  }

  if (digitos.length === 8) {
    valor.value = dmyAIso(formateado);
  } else if (valor.value) {
    valor.value = '';
  }
}

function handleCambioFechaNativo(evento: Event): void {
  const iso = (evento.target as HTMLInputElement).value;
  valor.value = iso;
  textoFecha.value = isoADmy(iso);
}

function abrirCalendario(): void {
  if (props.deshabilitado || !inputFechaNativoRef.value) {
    return;
  }
  if (typeof inputFechaNativoRef.value.showPicker === 'function') {
    inputFechaNativoRef.value.showPicker();
  } else {
    inputFechaNativoRef.value.focus();
    inputFechaNativoRef.value.click();
  }
}

const tipoActual = computed(() => {
  if (esFecha.value) {
    return 'text';
  }
  return esContrasena.value && contrasenaVisible.value ? 'text' : props.tipo;
});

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
        v-if="esFecha"
        v-bind="$attrs"
        :id="idControl"
        :value="textoFecha"
        type="text"
        inputmode="numeric"
        maxlength="10"
        class="base-input base-input--con-boton"
        :class="{ 'base-input--error': error }"
        :placeholder="placeholder ?? 'dd/mm/aaaa'"
        :disabled="deshabilitado"
        :required="obligatorio"
        :aria-invalid="error ? 'true' : undefined"
        :aria-describedby="idDescripcion"
        @input="handleInputFecha"
      />
      <input
        v-else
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

      <template v-if="esFecha">
        <button
          type="button"
          class="base-input__ver"
          aria-label="Abrir calendario"
          tabindex="-1"
          :disabled="deshabilitado"
          @click="abrirCalendario"
        >
          <Calendar class="base-input__icono" aria-hidden="true" />
        </button>
        <input
          ref="inputFechaNativoRef"
          type="date"
          class="base-input__fecha-nativa"
          :value="valor"
          :disabled="deshabilitado"
          tabindex="-1"
          aria-hidden="true"
          @change="handleCambioFechaNativo"
        />
      </template>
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
  padding: 0 var(--espacio-md);
  font-size: var(--texto-normal);
  color: var(--color-texto);
  background-color: var(--color-superficie);
  border: 1px solid var(--color-campo-borde);
  border-radius: var(--radio);
}

.base-input--con-boton {
  padding-right: calc(var(--alto-control) + var(--espacio-xs));
}

.base-input::placeholder {
  color: var(--color-placeholder);
}

.base-input:focus {
  outline: none;
  border-color: var(--color-primario);
  box-shadow: 0 0 0 3px var(--color-primario-suave);
}

.base-input--error,
.base-input--error:focus {
  border-color: var(--color-error);
}

.base-input:disabled {
  color: var(--color-texto-deshabilitado);
  cursor: not-allowed;
  background-color: var(--color-campo-deshabilitado);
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
  border-radius: var(--radio);
}

.base-input__ver:hover:not(:disabled) {
  color: var(--color-primario);
}

.base-input__ver:focus-visible {
  outline: 2px solid var(--color-primario);
  outline-offset: -2px;
}

.base-input__ver:disabled {
  color: var(--color-texto-deshabilitado);
  cursor: not-allowed;
}

.base-input__icono {
  width: var(--tamano-icono);
  height: var(--tamano-icono);
}

.base-input__fecha-nativa {
  position: absolute;
  right: 0;
  bottom: 0;
  width: 1px;
  height: 1px;
  opacity: 0;
  pointer-events: none;
}
</style>
