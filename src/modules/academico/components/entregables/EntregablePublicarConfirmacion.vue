<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, useId } from 'vue';
import { Check, X } from '@lucide/vue';
import BaseBoton from '@/shared/components/forms/BaseBoton.vue';
import BaseAlerta from '@/shared/components/feedback/BaseAlerta.vue';
import EntregableEstado from './EntregableEstado.vue';
import EntregableRuta from './EntregableRuta.vue';
import type { Entregable } from '../../types/Entregable';

interface Props {
  entregable: Entregable;
  ruta?: Entregable[];
  cursoNombre: string;
  periodoNombre: string;
  guardando: boolean;
  mensajeError: string | null;
}

const props = withDefaults(defineProps<Props>(), {
  ruta: () => [],
});

const emit = defineEmits<{
  confirmar: [];
  cancelar: [];
}>();

const dialogo = ref<HTMLDialogElement | null>(null);
const tituloId = useId();
const explicacionId = useId();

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

function handleConfirmar(): void {
  if (!props.guardando && props.entregable.estado === 'BORRADOR') {
    emit('confirmar');
  }
}
</script>

<template>
  <dialog
    ref="dialogo"
    class="modal-publicar-entregable academico-modal"
    role="alertdialog"
    :aria-labelledby="tituloId"
    :aria-describedby="explicacionId"
    @cancel.prevent="handleCancelar"
  >
    <header class="modal-encabezado">
      <div>
        <h2 :id="tituloId">Publicar entregable</h2>
        <p>Confirma la publicación del entregable.</p>
      </div>
      <button
        type="button"
        class="boton-cerrar"
        aria-label="Cerrar confirmación de publicación"
        :disabled="guardando"
        @click="handleCancelar"
      >
        <X :size="20" aria-hidden="true" />
      </button>
    </header>

    <div class="modal-contenido">
      <div class="contexto-curso">
        <strong>Curso:</strong> {{ cursoNombre }} <span>·</span> <strong>Periodo:</strong>
        {{ periodoNombre }}
      </div>

      <section class="resumen">
        <h3>{{ entregable.nombre }}</h3>
        <div><EntregableEstado :estado="entregable.estado" /></div>
        <template v-if="ruta?.length">
          <EntregableRuta :ruta="ruta" :navegable="false" />
          <p>
            Nivel {{ ruta.length }} · Padre:
            {{ ruta[ruta.length - 2]?.nombre ?? 'Sin padre (entregable raíz)' }}
          </p>
        </template>
      </section>

      <BaseAlerta tipo="advertencia">
        <div :id="explicacionId" class="publicacion-aviso">
          <p>
            Al publicar, el entregable pasará a estado <strong>Publicado</strong>.
          </p>
          <p>
            Sus datos pedagógicos (título, descripción, fecha límite) y su estructura jerárquica
            quedarán bloqueados y ya no podrán ser editados ni eliminados.
          </p>
          <p>
            Se habilitará el registro de calificaciones para los estudiantes en este entregable.
            <strong>Esta acción es irreversible y no se puede revertir a borrador.</strong>
          </p>
        </div>
      </BaseAlerta>

      <BaseAlerta v-if="mensajeError" tipo="error">{{ mensajeError }}</BaseAlerta>
    </div>

    <footer class="modal-acciones">
      <BaseBoton
        variante="secundario"
        autofocus
        :deshabilitado="guardando"
        @click="handleCancelar"
      >
        Cancelar
      </BaseBoton>
      <BaseBoton
        variante="primario"
        :icono="Check"
        :cargando="guardando"
        :deshabilitado="entregable.estado !== 'BORRADOR'"
        @click="handleConfirmar"
      >
        {{ guardando ? 'Publicando...' : 'Confirmar publicación' }}
      </BaseBoton>
    </footer>
  </dialog>
</template>

<style src="../../styles/academico.css"></style>
<style scoped>
h3 {
  overflow-wrap: anywhere;
}
.publicacion-aviso {
  display: flex;
  flex-direction: column;
  gap: var(--espacio-xs);
}
</style>
