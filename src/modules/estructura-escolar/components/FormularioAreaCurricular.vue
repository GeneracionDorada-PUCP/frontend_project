<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue';
import { Check, Plus, RotateCcw } from '@lucide/vue';

import type {
  AreaCurricular,
  CreateAreaCurricularDto,
} from '@/modules/estructura-escolar/types/AreaCurricular';
import BaseBoton from '@/shared/components/forms/BaseBoton.vue';
import BaseCampo from '@/shared/components/forms/BaseCampo.vue';
import BaseInput from '@/shared/components/forms/BaseInput.vue';

interface Props {
  /** Área curricular que se edita; si es null, se registra una nueva. */
  area?: AreaCurricular | null;
  guardando?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  area: null,
  guardando: false,
});

const emit = defineEmits<{
  guardar: [dto: CreateAreaCurricularDto];
  cancelarEdicion: [];
}>();

const LIMITE_NOMBRE = 100;
const LIMITE_DESCRIPCION = 500;

const idDescripcion = useId();
const idVigencia = useId();

const nombre = ref('');
const descripcion = ref('');
const vigencia = ref(true);
const intentoGuardar = ref(false);

const esEdicion = computed(() => props.area !== null);

function limpiar(): void {
  nombre.value = '';
  descripcion.value = '';
  vigencia.value = true;
  intentoGuardar.value = false;
}

watch(
  () => props.area,
  (areaSeleccionada) => {
    if (!areaSeleccionada) {
      limpiar();
      return;
    }
    nombre.value = areaSeleccionada.nombre;
    descripcion.value = areaSeleccionada.descripcion ?? '';
    vigencia.value = areaSeleccionada.vigencia;
    intentoGuardar.value = false;
  },
  { immediate: true },
);

const errorNombre = computed(() => {
  const texto = nombre.value.trim();
  if (texto === '') {
    return 'El nombre del área curricular es obligatorio.';
  }
  if (texto.length > LIMITE_NOMBRE) {
    return `El nombre no puede superar los ${LIMITE_NOMBRE} caracteres.`;
  }
  return '';
});

const errorDescripcion = computed(() => {
  const texto = descripcion.value.trim();
  if (texto.length > LIMITE_DESCRIPCION) {
    return `La descripción no puede superar los ${LIMITE_DESCRIPCION} caracteres.`;
  }
  return '';
});

const formularioValido = computed(() => !errorNombre.value && !errorDescripcion.value);

function handleGuardar(): void {
  intentoGuardar.value = true;
  if (!formularioValido.value) {
    return;
  }

  const dto: CreateAreaCurricularDto = {
    nombre: nombre.value.trim(),
    descripcion: descripcion.value.trim() || undefined,
    vigencia: vigencia.value,
  };

  emit('guardar', dto);
}

function handleCancelarEdicion(): void {
  emit('cancelarEdicion');
}

function handleLimpiar(): void {
  limpiar();
}

defineExpose({ limpiar });
</script>

<template>
  <form class="formulario" novalidate @submit.prevent="handleGuardar">
    <header class="formulario__cabecera">
      <h3 class="formulario__titulo">
        {{ esEdicion ? 'Editar área curricular' : 'Registro de área curricular' }}
      </h3>
      <p class="formulario__subtitulo">
        {{
          esEdicion
            ? 'Modifica los datos del área curricular seleccionada.'
            : 'Registra un área curricular de la malla oficial del MINEDU.'
        }}
      </p>
    </header>

    <div class="formulario__fila">
      <BaseInput
        v-model="nombre"
        etiqueta="Nombre del área curricular"
        obligatorio
        placeholder="Ej.: Matemática, Comunicación, Ciencias Sociales"
        :error="intentoGuardar ? errorNombre : undefined"
        :maxlength="LIMITE_NOMBRE"
        autocomplete="off"
        :deshabilitado="guardando"
      />

      <BaseCampo
        :id-control="idVigencia"
        etiqueta="Estado de vigencia"
        ayuda="Indica si el área curricular se encuentra activa en el plan de estudios."
      >
        <select
          :id="idVigencia"
          v-model="vigencia"
          class="formulario__select"
          :disabled="guardando"
        >
          <option :value="true">Vigente (Activo)</option>
          <option :value="false">No vigente (Inactivo)</option>
        </select>
      </BaseCampo>
    </div>

    <BaseCampo
      :id-control="idDescripcion"
      etiqueta="Descripción"
      ayuda="Describe brevemente el propósito pedagógico y las competencias del área curricular (opcional)."
      :error="intentoGuardar ? errorDescripcion : undefined"
    >
      <textarea
        :id="idDescripcion"
        v-model="descripcion"
        class="formulario__descripcion"
        rows="3"
        placeholder="Ej.: Desarrollo del pensamiento lógico-matemático y resolución de problemas..."
        :maxlength="LIMITE_DESCRIPCION"
        :disabled="guardando"
      ></textarea>
    </BaseCampo>

    <div class="formulario__acciones">
      <div class="formulario__grupo-botones">
        <BaseBoton
          tipo="submit"
          variante="primario"
          :icono="esEdicion ? Check : Plus"
          :deshabilitado="guardando"
        >
          {{ esEdicion ? 'Actualizar área curricular' : 'Registrar área curricular' }}
        </BaseBoton>

        <BaseBoton
          v-if="esEdicion"
          tipo="button"
          variante="secundario"
          :deshabilitado="guardando"
          @click="handleCancelarEdicion"
        >
          Cancelar edición
        </BaseBoton>

        <BaseBoton
          v-else
          tipo="button"
          variante="secundario"
          :icono="RotateCcw"
          :deshabilitado="guardando"
          @click="handleLimpiar"
        >
          Limpiar
        </BaseBoton>
      </div>
    </div>
  </form>
</template>

<style scoped>
.formulario {
  display: flex;
  flex-direction: column;
  gap: var(--espacio-lg);
  padding: var(--espacio-lg);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio);
  background: var(--color-superficie);
}

.formulario__cabecera {
  display: flex;
  flex-direction: column;
  gap: var(--espacio-xs);
}

.formulario__titulo {
  margin: 0;
  font-size: var(--texto-subtitulo);
}

.formulario__subtitulo {
  margin: 0;
  color: var(--color-texto-secundario);
  font-size: var(--texto-secundario);
}

.formulario__fila {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: var(--espacio-lg);
}

.formulario__select {
  width: 100%;
  height: var(--alto-control);
  padding: 0 var(--espacio-md);
  border: 1px solid var(--color-campo-borde);
  border-radius: var(--radio);
  background: var(--color-superficie);
  color: var(--color-texto);
  font-family: inherit;
  font-size: var(--texto-normal);
}

.formulario__select:focus {
  outline: none;
  border-color: var(--color-primario);
  box-shadow: 0 0 0 3px var(--color-primario-suave);
}

.formulario__select:disabled {
  background: var(--color-campo-deshabilitado);
  color: var(--color-texto-deshabilitado);
  cursor: not-allowed;
}

.formulario__descripcion {
  width: 100%;
  min-height: 80px;
  padding: var(--espacio-sm) var(--espacio-md);
  border: 1px solid var(--color-campo-borde);
  border-radius: var(--radio);
  color: var(--color-texto);
  background: var(--color-superficie);
  font: inherit;
  font-size: var(--texto-normal);
  resize: vertical;
}

.formulario__descripcion:focus {
  outline: none;
  border-color: var(--color-primario);
  box-shadow: 0 0 0 3px var(--color-primario-suave);
}

.formulario__descripcion:disabled {
  background: var(--color-campo-deshabilitado);
  color: var(--color-texto-deshabilitado);
  cursor: not-allowed;
}

.formulario__acciones {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--espacio-md);
}

.formulario__grupo-botones {
  display: flex;
  align-items: center;
  gap: var(--espacio-md);
}

@media (max-width: 720px) {
  .formulario__fila {
    grid-template-columns: 1fr;
  }
}
</style>
