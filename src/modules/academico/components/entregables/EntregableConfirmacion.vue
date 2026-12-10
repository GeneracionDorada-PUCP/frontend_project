<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { ArrowLeft, Check, X } from '@lucide/vue';
import BaseBoton from '@/shared/components/forms/BaseBoton.vue';
import BaseAlerta from '@/shared/components/feedback/BaseAlerta.vue';

import type { ContextoPadreEntregable, DatosFormularioEntregable } from '../../types/Entregable';

interface Props {
  datos: DatosFormularioEntregable;
  cursoNombre: string;
  seccionNombre: string;
  periodoNombre: string;
  guardando: boolean;
  mensajeError: string | null;
  padre?: ContextoPadreEntregable | null;
  competenciaNombre?: string | null;
  /** Nombre del tipo existente elegido en el formulario. */
  tipoNombre?: string | null;
}

const props = withDefaults(defineProps<Props>(), {
  padre: null,
  competenciaNombre: null,
  tipoNombre: null,
});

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
    class="modal-confirmacion academico-modal"
    aria-labelledby="titulo-confirmacion"
    @cancel.prevent="handleCancelar"
  >
    <header class="modal-encabezado">
      <div>
        <h2 id="titulo-confirmacion">Revisar y guardar borrador</h2>

        <p>Revisa los datos antes de guardar el entregable como borrador.</p>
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

          <div v-if="datos.competenciaId">
            <dt>
              {{
                (datos.competenciasIds?.length ?? 0) > 1
                  ? 'Competencias curriculares'
                  : 'Competencia curricular'
              }}
            </dt>
            <dd>{{ competenciaNombre || 'Competencia seleccionada' }}</dd>
          </div>
          <div v-else-if="padre?.competenciaId">
            <dt>Competencia curricular</dt>
            <dd>Asociada al entregable padre ({{ padre.competenciaNombre || 'Competencia del padre' }})</dd>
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
            <dd>
              {{
                padre
                  ? padre.nivelHijo
                  : datos.tipoNuevo || tipoNombre
                    ? 2
                    : 'Entregable raíz (sin padre)'
              }}
            </dd>
          </div>

          <div v-if="datos.tipoNuevo || tipoNombre">
            <dt>Tipo de entregable</dt>
            <dd v-if="datos.tipoNuevo">
              {{ datos.tipoNuevo.nombre }} (nuevo, peso {{ datos.tipoNuevo.peso }} en el curso)
            </dd>
            <dd v-else>{{ tipoNombre }}</dd>
          </div>

          <div v-if="padre">
            <dt>Padre</dt>
            <dd>{{ padre.nombre }}</dd>
          </div>

          <div>
            <dt>Estado inicial</dt>
            <dd>Borrador (BORRADOR)</dd>
          </div>

          <div>
            <dt>Peso relativo</dt>
            <dd>{{ datos.peso }}</dd>
          </div>
        </dl>

        <p v-if="padre" class="nota">
          El peso pertenece al grupo de hermanos; el nuevo hijo no agrega un segmento a la barra
          principal.
        </p>
        <p v-else class="nota">
          El peso podrá ajustarse durante el periodo activo mediante la configuración de
          ponderaciones.
        </p>
      </section>

      <BaseAlerta tipo="info">
        El entregable se guardará como borrador y todavía no estará disponible para registrar notas.
      </BaseAlerta>

      <BaseAlerta v-if="mensajeError" tipo="error">
        {{ mensajeError }}
      </BaseAlerta>
    </div>

    <footer class="modal-acciones">
      <BaseBoton
        variante="secundario"
        :icono="ArrowLeft"
        :deshabilitado="guardando"
        @click="handleVolverEditar"
      >
        Volver a editar
      </BaseBoton>

      <BaseBoton :icono="Check" :cargando="guardando" @click="handleConfirmar">
        {{ guardando ? 'Guardando...' : 'Guardar borrador' }}
      </BaseBoton>
    </footer>
  </dialog>
</template>

<style src="../../styles/academico.css"></style>
