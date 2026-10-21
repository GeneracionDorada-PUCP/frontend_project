<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { ArrowRight, X } from '@lucide/vue';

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
const peso = ref(props.valoresIniciales?.peso ?? 1);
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

  if (!Number.isInteger(peso.value) || peso.value <= 0) {
    errorFormulario.value = 'El peso debe ser un número entero positivo.';
    return;
  }

  emit('continuar', {
    nombre: nombre.value.trim(),
    descripcion: descripcion.value.trim(),
    fechaLimite: fechaLimite.value || null,
    peso: peso.value,
  });
}
</script>

<template>
  <dialog
    ref="dialogo"
    class="modal-entregable"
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
            <label for="entregable-peso"> Peso relativo <span class="obligatorio">*</span> </label>

            <input
              id="entregable-peso"
              v-model.number="peso"
              type="number"
              min="1"
              step="1"
              required
            />
          </div>
        </div>

        <div class="informacion-peso">
          <strong>¿Qué significa el peso?</strong>
          <p>
            Determina la importancia relativa del entregable en el promedio ponderado del curso. El
            valor inicial es 1.
          </p>
        </div>

        <p v-if="errorFormulario" class="error" role="alert">
          {{ errorFormulario }}
        </p>
      </div>

      <footer class="modal-acciones">
        <button type="button" class="boton-secundario" @click="handleCancelar">Cancelar</button>

        <button type="submit" class="boton-primario">
          Continuar
          <ArrowRight :size="17" aria-hidden="true" />
        </button>
      </footer>
    </form>
  </dialog>
</template>

<style scoped>
.modal-entregable {
  width: min(680px, calc(100% - 2rem));
  max-height: calc(100vh - 2rem);
  margin: auto;
  padding: 0;
  border: 1px solid var(--color-borde, #dce4ef);
  border-radius: 0.75rem;
  background: var(--color-superficie, #fff);
  color: inherit;
  overflow-y: auto;
}

.modal-entregable::backdrop {
  background: rgba(15, 23, 42, 0.58);
}

.modal-encabezado,
.modal-contenido,
.modal-acciones {
  padding: 1.5rem;
}

.modal-encabezado {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 1rem;
  border-bottom: 1px solid var(--color-borde, #dce4ef);
}

.modal-encabezado h2 {
  margin: 0;
  font-size: 1.4rem;
}

.modal-encabezado p {
  margin: 0.5rem 0 0;
  color: var(--color-texto-secundario, #64748b);
}

.modal-contenido {
  display: grid;
  gap: 1.25rem;
}

.contexto-curso {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  padding: 0.9rem;
  border-radius: 0.5rem;
  background: var(--color-fondo, #f1f5f9);
  font-size: 0.875rem;
}

.campo {
  display: grid;
  gap: 0.5rem;
}

.campo label {
  font-size: 0.875rem;
  font-weight: 600;
}

.campo input,
.campo textarea {
  width: 100%;
  min-width: 0;
  padding: 0.75rem;
  border: 1px solid var(--color-borde, #cbd5e1);
  border-radius: 0.4rem;
  font: inherit;
  background: var(--color-superficie, #fff);
  color: inherit;
}

.campos-dobles {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 1rem;
}

.obligatorio,
.error {
  color: var(--color-error, #b91c1c);
}

.informacion-peso {
  padding: 1rem;
  border-radius: 0.5rem;
  background: var(--color-fondo, #f1f5f9);
  font-size: 0.875rem;
}

.informacion-peso p {
  margin: 0.35rem 0 0;
  line-height: 1.5;
}

.modal-acciones {
  display: flex;
  justify-content: flex-end;
  gap: 0.75rem;
  border-top: 1px solid var(--color-borde, #dce4ef);
}

.boton-primario,
.boton-secundario,
.boton-cerrar {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  padding: 0.75rem 1rem;
  border-radius: 0.375rem;
  font: inherit;
  cursor: pointer;
}

.boton-primario {
  border: 0;
  background: var(--color-primario, #2344b4);
  color: #fff;
}

.boton-secundario {
  background: transparent;
  border: 1px solid var(--color-borde, #dce4ef);
  color: inherit;
}

.boton-cerrar {
  padding: 0.3rem;
  background: transparent;
  border: 0;
  color: inherit;
}

@media (max-width: 600px) {
  .campos-dobles {
    grid-template-columns: 1fr;
  }

  .modal-encabezado,
  .modal-contenido,
  .modal-acciones {
    padding: 1rem;
  }
}
</style>
