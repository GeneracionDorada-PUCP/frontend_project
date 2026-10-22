<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { ArrowRight, X } from '@lucide/vue';
import BaseBoton from '@/shared/components/forms/BaseBoton.vue';
import BaseAlerta from '@/shared/components/feedback/BaseAlerta.vue';

import type { DatosFormularioEntregable } from '../../types/Entregable';

interface Props {
  valoresIniciales: DatosFormularioEntregable | null;
  cursoNombre: string;
  seccionNombre: string;
  periodoNombre: string;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  continuar: [datos: DatosFormularioEntregable];
  cancelar: [];
}>();

const dialogo = ref<HTMLDialogElement | null>(null);
const campoNombre = ref<HTMLInputElement | null>(null);

const nombre = ref(props.valoresIniciales?.nombre ?? '');
const descripcion = ref(props.valoresIniciales?.descripcion ?? '');
const fechaLimite = ref(props.valoresIniciales?.fechaLimite ?? '');
const errorFormulario = ref<string | null>(null);

onMounted(() => {
  dialogo.value?.showModal();
  campoNombre.value?.focus();
});

onBeforeUnmount(() => {
  dialogo.value?.close();
});

function handleCancelar(): void {
  emit('cancelar');
}

function handleContinuar(): void {
  errorFormulario.value = null;

  if (!nombre.value.trim()) {
    errorFormulario.value = 'Ingresa el nombre del entregable.';
    return;
  }

  if (!descripcion.value.trim()) {
    errorFormulario.value = 'Ingresa la descripción del entregable.';
    return;
  }

  emit('continuar', {
    nombre: nombre.value.trim(),
    descripcion: descripcion.value.trim(),
    fechaLimite: fechaLimite.value || null,
    peso: 1,
  });
}
</script>

<template>
  <dialog
    ref="dialogo"
    class="modal-entregable academico-modal"
    aria-labelledby="titulo-crear-entregable"
    @cancel.prevent="handleCancelar"
  >
    <form @submit.prevent="handleContinuar">
      <header class="modal-encabezado">
        <div>
          <h2 id="titulo-crear-entregable">Crear entregable</h2>
          <p>Configura los datos pedagógicos del entregable.</p>
        </div>

        <button
          type="button"
          class="boton-cerrar"
          aria-label="Cerrar formulario"
          @click="handleCancelar"
        >
          <X :size="20" aria-hidden="true" />
        </button>
      </header>

      <div class="modal-contenido">
        <div class="contexto-curso">
          <strong>Curso:</strong> {{ cursoNombre }}
          <span>·</span>
          <strong>Sección:</strong> {{ seccionNombre }}
          <span>·</span>
          <strong>Periodo:</strong> {{ periodoNombre }}
        </div>

        <div class="campo">
          <label for="entregable-nombre">
            Nombre del entregable <span class="obligatorio">*</span>
          </label>

          <input
            id="entregable-nombre"
            ref="campoNombre"
            v-model="nombre"
            type="text"
            placeholder="Ej. Unidad 1 — Genética"
            required
            maxlength="150"
          />
        </div>

        <div class="campo">
          <label for="entregable-descripcion">
            Descripción e indicaciones pedagógicas
            <span class="obligatorio">*</span>
          </label>

          <textarea
            id="entregable-descripcion"
            v-model="descripcion"
            rows="4"
            placeholder="Describe el contenido y las indicaciones..."
            required
          />
        </div>

        <div class="campos-dobles">
          <div class="campo">
            <label for="entregable-fecha"> Fecha límite (opcional) </label>

            <input id="entregable-fecha" v-model="fechaLimite" type="date" />
          </div>

          <div class="campo">
            <span>Peso relativo inicial</span>
            <strong>1</strong>
          </div>
        </div>

        <BaseAlerta tipo="info" class="informacion-peso">
          <strong>¿Qué significa el peso?</strong>
          <p>
            Determina la importancia relativa del entregable en el promedio ponderado del curso. El
            valor inicial es 1. Podrás ajustarlo en Configurar ponderaciones tras crear el
            entregable.
          </p>
        </BaseAlerta>

        <BaseAlerta v-if="errorFormulario" tipo="error">
          {{ errorFormulario }}
        </BaseAlerta>
      </div>

      <footer class="modal-acciones">
        <BaseBoton variante="secundario" @click="handleCancelar">Cancelar</BaseBoton>

        <BaseBoton tipo="submit" :icono="ArrowRight" posicion-icono="derecha">
          Continuar
        </BaseBoton>
      </footer>
    </form>
  </dialog>
</template>

<style src="../../styles/academico.css"></style>
<style scoped>
.campo {
  display: grid;
  gap: var(--espacio-sm);
}
.campo label,
.campo > span {
  font-size: var(--texto-secundario);
  font-weight: 500;
}
.campo input,
.campo textarea {
  width: 100%;
  min-width: 0;
  padding: var(--espacio-sm) var(--espacio-md);
  border: 1px solid var(--color-campo-borde);
  border-radius: var(--radio);
  background: var(--color-superficie);
  color: var(--color-texto);
}
.campo input {
  height: var(--alto-control);
}
.campo textarea {
  resize: vertical;
  min-height: 120px;
}
.campo input:focus,
.campo textarea:focus {
  outline: none;
  border-color: var(--color-primario);
  box-shadow: 0 0 0 3px var(--color-primario-suave);
}
.campos-dobles {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--espacio-lg);
}
.obligatorio {
  color: var(--color-error);
}
@media (max-width: 600px) {
  .campos-dobles {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
