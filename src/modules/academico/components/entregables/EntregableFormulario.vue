<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { ArrowRight, Save, X } from '@lucide/vue';
import BaseBoton from '@/shared/components/forms/BaseBoton.vue';
import BaseAlerta from '@/shared/components/feedback/BaseAlerta.vue';

import type { DatosFormularioEntregable, EditarEntregablePayload } from '../../types/Entregable';

interface Props {
  valoresIniciales: DatosFormularioEntregable | null;
  cursoNombre: string;
  seccionNombre: string;
  periodoNombre: string;
  modo?: 'crear' | 'editar';
  guardando?: boolean;
  mensajeError?: string | null;
}

const props = withDefaults(defineProps<Props>(), {
  modo: 'crear',
  guardando: false,
  mensajeError: null,
});

const emit = defineEmits<{
  continuar: [datos: DatosFormularioEntregable];
  guardar: [datos: EditarEntregablePayload];
  cancelar: [datos?: DatosFormularioEntregable];
}>();

const dialogo = ref<HTMLDialogElement | null>(null);
const campoNombre = ref<HTMLInputElement | null>(null);

const nombre = ref(props.valoresIniciales?.nombre ?? '');
const descripcion = ref(props.valoresIniciales?.descripcion ?? '');
const fechaLimite = ref(props.valoresIniciales?.fechaLimite?.slice(0, 10) ?? '');
const errorFormulario = ref<string | null>(null);

onMounted(() => {
  dialogo.value?.showModal();
  campoNombre.value?.focus();
});

onBeforeUnmount(() => {
  dialogo.value?.close();
});

function handleCancelar(): void {
  if (props.guardando) return;
  if (props.modo === 'editar') {
    emit('cancelar', {
      nombre: nombre.value,
      descripcion: descripcion.value,
      fechaLimite: fechaLimite.value || null,
      peso: props.valoresIniciales?.peso ?? 1,
    });
  } else emit('cancelar');
}

function handleContinuar(): void {
  if (props.guardando) return;
  errorFormulario.value = null;

  if (!nombre.value.trim()) {
    errorFormulario.value = 'Ingresa el nombre del entregable.';
    return;
  }

  if (!descripcion.value.trim()) {
    errorFormulario.value = 'Ingresa la descripción del entregable.';
    return;
  }

  const datos = {
    nombre: nombre.value.trim(),
    descripcion: descripcion.value.trim(),
    fechaLimite: fechaLimite.value || null,
  };
  if (props.modo === 'editar') emit('guardar', datos);
  else emit('continuar', { ...datos, peso: 1 });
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
          <h2 id="titulo-crear-entregable">
            {{ modo === 'editar' ? 'Editar entregable' : 'Crear entregable' }}
          </h2>
          <p>Configura los datos pedagógicos del entregable.</p>
        </div>

        <button
          type="button"
          class="boton-cerrar"
          aria-label="Cerrar formulario"
          :disabled="guardando"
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
            :disabled="guardando"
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
            :disabled="guardando"
          />
        </div>

        <div class="campos-dobles">
          <div class="campo">
            <label for="entregable-fecha"> Fecha límite (opcional) </label>

            <input id="entregable-fecha" v-model="fechaLimite" type="date" :disabled="guardando" />
          </div>

          <div class="campo">
            <span>{{ modo === 'editar' ? 'Peso relativo actual' : 'Peso relativo inicial' }}</span>
            <strong>{{ modo === 'editar' ? valoresIniciales?.peso : 1 }}</strong>
          </div>
        </div>

        <BaseAlerta tipo="info" class="informacion-peso">
          <strong>¿Qué significa el peso?</strong>
          <p v-if="modo === 'crear'">
            Determina la importancia relativa del entregable en el promedio ponderado del curso. El
            valor inicial es 1. Podrás ajustarlo en Configurar ponderaciones tras crear el
            entregable.
          </p>
          <p v-else>
            El peso se ajusta desde Configurar ponderaciones. Aquí solo se guardan los datos
            pedagógicos del borrador.
          </p>
        </BaseAlerta>

        <BaseAlerta v-if="errorFormulario" tipo="error">
          {{ errorFormulario }}
        </BaseAlerta>
        <BaseAlerta v-if="mensajeError" tipo="error">{{ mensajeError }}</BaseAlerta>
      </div>

      <footer class="modal-acciones">
        <BaseBoton variante="secundario" :deshabilitado="guardando" @click="handleCancelar"
          >Cancelar</BaseBoton
        >

        <BaseBoton
          tipo="submit"
          :icono="modo === 'editar' ? Save : ArrowRight"
          posicion-icono="derecha"
          :cargando="guardando"
        >
          {{ modo === 'editar' ? (guardando ? 'Guardando...' : 'Guardar cambios') : 'Continuar' }}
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
