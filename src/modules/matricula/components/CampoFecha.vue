<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue';
import { Calendar } from '@lucide/vue';

import BaseCampo from '@/shared/components/forms/BaseCampo.vue';

interface Props {
  id?: string;
  etiqueta?: string;
  obligatorio?: boolean;
  ayuda?: string;
  error?: string;
  deshabilitado?: boolean;
  /** Fecha máxima permitida en formato AAAA-MM-DD. */
  maximo?: string;
  /** Fecha mínima permitida en formato AAAA-MM-DD. */
  minimo?: string;
}

defineOptions({ inheritAttrs: false });

const props = withDefaults(defineProps<Props>(), {
  id: undefined,
  etiqueta: undefined,
  obligatorio: false,
  ayuda: undefined,
  error: undefined,
  deshabilitado: false,
  maximo: undefined,
  minimo: undefined,
});

/** Fecha en formato AAAA-MM-DD, el que acepta el backend y las validaciones. */
const valor = defineModel<string>({ default: '' });

const idGenerado = useId();
const idControl = computed(() => props.id ?? idGenerado);
const inputNativoRef = ref<HTMLInputElement | null>(null);
const textoVisible = ref('');

function isoADmy(iso: string): string {
  if (!iso) {
    return '';
  }
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso.trim());
  if (!match) {
    return '';
  }
  return `${match[3]}/${match[2]}/${match[1]}`;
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
    const formateado = isoADmy(nuevoIso);
    if (formateado || !nuevoIso) {
      textoVisible.value = formateado;
    }
  },
  { immediate: true },
);

function handleInputTexto(evento: Event): void {
  const input = evento.target as HTMLInputElement;
  const digitos = input.value.replace(/\D/g, '').slice(0, 8);

  let formateado = digitos;
  if (digitos.length > 4) {
    formateado = `${digitos.slice(0, 2)}/${digitos.slice(2, 4)}/${digitos.slice(4)}`;
  } else if (digitos.length > 2) {
    formateado = `${digitos.slice(0, 2)}/${digitos.slice(2)}`;
  }

  textoVisible.value = formateado;
  input.value = formateado;

  if (digitos.length === 0) {
    valor.value = '';
    return;
  }

  if (digitos.length === 8) {
    const iso = dmyAIso(formateado);
    valor.value = iso;
  } else if (valor.value) {
    valor.value = '';
  }
}

function handleCambioNativo(evento: Event): void {
  const iso = (evento.target as HTMLInputElement).value;
  valor.value = iso;
  textoVisible.value = isoADmy(iso);
}

function abrirCalendario(): void {
  if (props.deshabilitado || !inputNativoRef.value) {
    return;
  }
  if (typeof inputNativoRef.value.showPicker === 'function') {
    inputNativoRef.value.showPicker();
  } else {
    inputNativoRef.value.focus();
    inputNativoRef.value.click();
  }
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
    <div class="campo-fecha__contenedor">
      <input
        v-bind="$attrs"
        :id="idControl"
        :value="textoVisible"
        type="text"
        inputmode="numeric"
        maxlength="10"
        placeholder="dd/mm/aaaa"
        class="campo-fecha campo-fecha--con-boton"
        :class="{ 'campo-fecha--error': error }"
        :disabled="deshabilitado"
        :required="obligatorio"
        :aria-invalid="error ? 'true' : undefined"
        :aria-describedby="error ? `${idControl}-error` : ayuda ? `${idControl}-ayuda` : undefined"
        @input="handleInputTexto"
      />
      <button
        type="button"
        class="campo-fecha__boton"
        :disabled="deshabilitado"
        aria-label="Abrir calendario"
        tabindex="-1"
        @click="abrirCalendario"
      >
        <Calendar class="campo-fecha__icono" aria-hidden="true" />
      </button>
      <input
        ref="inputNativoRef"
        type="date"
        class="campo-fecha__nativo-oculto"
        :value="valor"
        :min="minimo"
        :max="maximo"
        :disabled="deshabilitado"
        tabindex="-1"
        aria-hidden="true"
        @change="handleCambioNativo"
      />
    </div>
  </BaseCampo>
</template>

<style scoped>
.campo-fecha__contenedor {
  position: relative;
}

.campo-fecha {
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

.campo-fecha--con-boton {
  padding-right: calc(var(--alto-control) + var(--espaciado-xs));
}

.campo-fecha::placeholder {
  color: var(--color-placeholder);
}

.campo-fecha:focus {
  outline: none;
  border-color: var(--color-primario);
  box-shadow: var(--anillo-foco);
}

.campo-fecha--error {
  border-color: var(--color-error);
}

.campo-fecha--error:focus {
  border-color: var(--color-error);
  box-shadow: 0 0 0 3px var(--color-error-15);
}

.campo-fecha:disabled {
  color: var(--color-deshabilitado-texto);
  cursor: not-allowed;
  background-color: var(--color-superficie-neutra);
  border-color: var(--color-borde-campo);
}

.campo-fecha__boton {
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

.campo-fecha__boton:hover:not(:disabled) {
  color: var(--color-primario);
}

.campo-fecha__boton:disabled {
  color: var(--color-deshabilitado-texto);
  cursor: not-allowed;
}

.campo-fecha__icono {
  width: var(--icono-md);
  height: var(--icono-md);
}

.campo-fecha__nativo-oculto {
  position: absolute;
  right: 0;
  bottom: 0;
  width: 1px;
  height: 1px;
  pointer-events: none;
  opacity: 0;
}
</style>
