<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { Save } from '@lucide/vue';

import BaseAlerta from '@/shared/components/feedback/BaseAlerta.vue';
import BaseBoton from '@/shared/components/forms/BaseBoton.vue';
import BaseCampo from '@/shared/components/forms/BaseCampo.vue';
import BaseInput from '@/shared/components/forms/BaseInput.vue';
import BaseSelect from '@/shared/components/forms/BaseSelect.vue';
import type { ValorSelect } from '@/shared/components/forms/tipos';
import BaseModal from '@/shared/components/overlays/BaseModal.vue';
import type { DatosEspacio, Espacio, TipoEspacio } from '../types/Espacio';
import { OPCIONES_TIPO_ESPACIO } from '../utils/tiposEspacio';

const NOMBRE_MINIMO = 2;
const NOMBRE_MAXIMO = 100;
const CAPACIDAD_MAXIMA = 500;
const DESCRIPCION_MAXIMA = 500;

const props = withDefaults(
  defineProps<{
    /** Espacio que se edita; `null` para agregar uno nuevo. */
    espacio: Espacio | null;
    guardando: boolean;
    /** Errores que devolvió el servidor, para mostrarlos bajo su campo. */
    errores?: { nombre?: string; capacidad?: string };
    /** Mensaje general cuando el servidor rechazó el guardado por otro motivo. */
    mensajeError?: string;
  }>(),
  { errores: () => ({}), mensajeError: '' },
);
const emit = defineEmits<{ cerrar: []; guardar: [datos: DatosEspacio] }>();

const nombre = ref(props.espacio?.nombre ?? '');
const tipo = ref<TipoEspacio | ''>(props.espacio?.tipo ?? '');
const capacidad = ref(props.espacio ? String(props.espacio.capacidad) : '');
const descripcion = ref(props.espacio?.descripcion ?? '');
const intento = ref(false);
// El error del servidor de un campo deja de mostrarse en cuanto se corrige ese campo; uno nuevo vuelve a
// mostrarse aunque el campo ya se hubiera corregido antes.
const verErrorServidor = ref({ nombre: true, capacidad: true });
watch(
  () => props.errores,
  () => {
    verErrorServidor.value = { nombre: true, capacidad: true };
  },
);
watch(nombre, () => {
  verErrorServidor.value.nombre = false;
});
watch(capacidad, () => {
  verErrorServidor.value.capacidad = false;
});

const tipoElegido = computed<ValorSelect>({
  get: () => tipo.value || null,
  set: (valor) => {
    tipo.value = typeof valor === 'string' ? (valor as TipoEspacio) : '';
  },
});

const capacidadValida = computed(() => {
  const numero = Number(capacidad.value);
  return (
    capacidad.value.trim() !== '' &&
    Number.isInteger(numero) &&
    numero >= 1 &&
    numero <= CAPACIDAD_MAXIMA
  );
});

/** Errores de lo escrito, que solo se muestran después del primer intento de guardar. */
const erroresLocales = computed(() => {
  if (!intento.value) {
    return {};
  }
  const largo = nombre.value.trim().length;
  return {
    nombre:
      largo < NOMBRE_MINIMO || largo > NOMBRE_MAXIMO
        ? `El nombre debe tener entre ${NOMBRE_MINIMO} y ${NOMBRE_MAXIMO} caracteres.`
        : undefined,
    tipo: tipo.value === '' ? 'Seleccione el tipo de espacio.' : undefined,
    capacidad: capacidadValida.value
      ? undefined
      : `Ingrese un número entero de 1 a ${CAPACIDAD_MAXIMA}.`,
    descripcion:
      descripcion.value.trim().length > DESCRIPCION_MAXIMA
        ? `La descripción no puede pasar de ${DESCRIPCION_MAXIMA} caracteres.`
        : undefined,
  };
});
const errorNombre = computed(
  () =>
    erroresLocales.value.nombre ??
    (verErrorServidor.value.nombre ? props.errores.nombre : undefined),
);
const errorCapacidad = computed(
  () =>
    erroresLocales.value.capacidad ??
    (verErrorServidor.value.capacidad ? props.errores.capacidad : undefined),
);

function cerrar(): void {
  if (!props.guardando) {
    emit('cerrar');
  }
}

function guardar(): void {
  if (props.guardando) {
    return;
  }
  intento.value = true;
  if (
    Object.values(erroresLocales.value).some((mensaje) => mensaje !== undefined) ||
    tipo.value === ''
  ) {
    return;
  }
  const texto = descripcion.value.trim();
  emit('guardar', {
    nombre: nombre.value.trim(),
    tipo: tipo.value,
    descripcion: texto === '' ? null : texto,
    capacidad: Number(capacidad.value),
  });
}
</script>

<template>
  <BaseModal
    :model-value="true"
    :titulo="espacio ? 'Editar espacio' : 'Agregar espacio'"
    :persistente="guardando"
    @update:model-value="cerrar"
  >
    <form id="formulario-espacio" class="formulario-espacio" novalidate @submit.prevent="guardar">
      <p class="formulario-espacio__intro">
        {{ espacio ? espacio.nombre : 'Registre un aula o sala del colegio.' }}
      </p>
      <BaseAlerta v-if="mensajeError" tipo="error">{{ mensajeError }}</BaseAlerta>
      <BaseInput
        id="espacio-nombre"
        v-model="nombre"
        etiqueta="Nombre"
        placeholder="Ej. Sala de música"
        obligatorio
        maxlength="100"
        :deshabilitado="guardando"
        :error="errorNombre"
      />
      <BaseSelect
        v-model="tipoElegido"
        etiqueta="Tipo"
        :opciones="OPCIONES_TIPO_ESPACIO"
        placeholder="-- Seleccionar --"
        obligatorio
        :deshabilitado="guardando"
        :error="erroresLocales.tipo"
      />
      <BaseInput
        id="espacio-capacidad"
        :model-value="capacidad"
        etiqueta="Capacidad"
        tipo="number"
        min="1"
        :max="CAPACIDAD_MAXIMA"
        step="1"
        inputmode="numeric"
        placeholder="Ej. 25"
        obligatorio
        :deshabilitado="guardando"
        :error="errorCapacidad"
        :ayuda="`Número entero de 1 a ${CAPACIDAD_MAXIMA}.`"
        @update:model-value="capacidad = String($event)"
      />
      <BaseCampo
        id-control="espacio-descripcion"
        etiqueta="Para qué se usa"
        :error="erroresLocales.descripcion"
        :ayuda="`Opcional. Hasta ${DESCRIPCION_MAXIMA} caracteres.`"
      >
        <textarea
          id="espacio-descripcion"
          v-model="descripcion"
          class="formulario-espacio__descripcion"
          rows="3"
          placeholder="Ej. Taller de música por turnos"
          :disabled="guardando"
        />
      </BaseCampo>
    </form>
    <template #pie>
      <BaseBoton variante="secundario" :deshabilitado="guardando" @click="cerrar">
        Cancelar
      </BaseBoton>
      <BaseBoton tipo="submit" form="formulario-espacio" :icono="Save" :cargando="guardando">
        {{ guardando ? 'Guardando…' : espacio ? 'Guardar cambios' : 'Guardar espacio' }}
      </BaseBoton>
    </template>
  </BaseModal>
</template>

<style scoped>
.formulario-espacio {
  display: grid;
  gap: var(--espacio-lg);
}

.formulario-espacio__intro {
  margin: 0;
  color: var(--color-texto-secundario);
}

.formulario-espacio__descripcion {
  width: 100%;
  padding: var(--espacio-md);
  font: inherit;
  color: var(--color-texto);
  resize: vertical;
  background: var(--color-superficie);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio);
}

.formulario-espacio__descripcion:focus-visible {
  outline: 2px solid var(--color-primario);
  outline-offset: 1px;
}
</style>
