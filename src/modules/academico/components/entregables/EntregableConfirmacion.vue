<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { ArrowLeft, Check, X } from '@lucide/vue';

import type { DatosFormularioEntregable } from '../../types/Entregable';

interface Props {
  datos: DatosFormularioEntregable;
  cursoNombre: string;
  seccionNombre: string;
  periodoNombre: string;
  guardando: boolean;
  mensajeError: string | null;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  confirmar: [];
  volverEditar: [];
  cancelar: [];
}>();

const dialogo = ref<HTMLDialogElement | null>(null);

const fechaVisible = computed(() => {
  if (!props.datos.fechaLimite) {
    return 'Sin fecha límite';
  }

  const [anio, mes, dia] = props.datos.fechaLimite.split('-');
  return `${dia}/${mes}/${anio}`;
});

onMounted(() => {
  dialogo.value?.showModal();
});

onBeforeUnmount(() => {
  dialogo.value?.close();
});

function handleCancelar(): void {
  if (!props.guardando) {
    emit('cancelar');
  }
}

function handleVolverEditar(): void {
  if (!props.guardando) {
    emit('volverEditar');
  }
}

function handleConfirmar(): void {
  if (!props.guardando) {
    emit('confirmar');
  }
}
</script>

<template>
  <dialog
    ref="dialogo"
    class="modal-confirmacion"
    aria-labelledby="titulo-confirmacion"
    @cancel.prevent="handleCancelar"
  >
    <header class="modal-encabezado">
      <div>
        <h2 id="titulo-confirmacion">¿Confirmar y publicar el entregable?</h2>

        <p>Revisa los datos antes de registrar el entregable.</p>
      </div>

      <button
        type="button"
        class="boton-cerrar"
        aria-label="Cerrar confirmación"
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

      <section class="resumen">
        <h3>Datos generales y pedagógicos</h3>

        <dl>
          <div>
            <dt>Nombre</dt>
            <dd>{{ datos.nombre }}</dd>
          </div>

          <div>
            <dt>Fecha límite</dt>
            <dd>{{ fechaVisible }}</dd>
          </div>

          <div class="fila-completa">
            <dt>Descripción</dt>
            <dd>{{ datos.descripcion }}</dd>
          </div>
        </dl>
      </section>

      <section class="resumen">
        <h3>Jerarquía y ponderación</h3>

        <dl>
          <div>
            <dt>Nivel</dt>
            <dd>Entregable raíz (sin padre)</dd>
          </div>

          <div>
            <dt>Peso relativo</dt>
            <dd>{{ datos.peso }}</dd>
          </div>
        </dl>

        <p class="nota">
          El peso podrá ajustarse durante el periodo activo mediante la configuración de
          ponderaciones.
        </p>
      </section>

      <p class="aviso-demo">
        Modo demostración: el registro será temporal y no se guardará todavía en el backend.
      </p>

      <p v-if="mensajeError" class="error" role="alert">
        {{ mensajeError }}
      </p>
    </div>

    <footer class="modal-acciones">
      <button
        type="button"
        class="boton-secundario"
        :disabled="guardando"
        @click="handleVolverEditar"
      >
        <ArrowLeft :size="17" aria-hidden="true" />
        Volver a editar
      </button>

      <button type="button" class="boton-primario" :disabled="guardando" @click="handleConfirmar">
        <Check :size="17" aria-hidden="true" />
        {{ guardando ? 'Guardando...' : 'Confirmar y publicar' }}
      </button>
    </footer>
  </dialog>
</template>

<style scoped>
.modal-confirmacion {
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

.modal-confirmacion::backdrop {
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

.resumen {
  padding: 1.25rem;
  border: 1px solid var(--color-borde, #dce4ef);
  border-radius: 0.5rem;
}

.resumen h3 {
  margin: 0 0 1rem;
  font-size: 0.9rem;
}

.resumen dl {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 1rem;
  margin: 0;
}

.resumen dt {
  color: var(--color-texto-secundario, #64748b);
  font-size: 0.8rem;
}

.resumen dd {
  margin: 0.35rem 0 0;
  font-weight: 600;
  overflow-wrap: anywhere;
}

.fila-completa {
  grid-column: 1 / -1;
}

.nota {
  margin: 1rem 0 0;
  color: var(--color-texto-secundario, #64748b);
  font-size: 0.875rem;
  line-height: 1.5;
}

.aviso-demo {
  padding: 0.75rem;
  border-radius: 0.375rem;
  background: var(--color-fondo, #f1f5f9);
  font-size: 0.875rem;
}

.error {
  color: var(--color-error, #b91c1c);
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
  justify-content: center;
  align-items: center;
  gap: 0.5rem;
  padding: 0.75rem 1rem;
  border-radius: 0.375rem;
  font: inherit;
  cursor: pointer;
}

.boton-primario {
  background: var(--color-primario, #2344b4);
  color: #fff;
  border: 0;
}

.boton-secundario {
  background: transparent;
  border: 1px solid var(--color-borde, #dce4ef);
  color: inherit;
}

.boton-cerrar {
  padding: 0.3rem;
  border: 0;
  background: transparent;
  color: inherit;
}

button:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

@media (max-width: 600px) {
  .resumen dl {
    grid-template-columns: 1fr;
  }

  .modal-acciones {
    flex-direction: column;
  }
}
</style>
