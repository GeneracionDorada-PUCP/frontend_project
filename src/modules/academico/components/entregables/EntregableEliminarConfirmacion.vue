<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, useId } from 'vue';
import { Trash2, X } from '@lucide/vue';
import BaseBoton from '@/shared/components/forms/BaseBoton.vue';
import BaseAlerta from '@/shared/components/feedback/BaseAlerta.vue';
import EntregableEstado from './EntregableEstado.vue';
import EntregableRuta from './EntregableRuta.vue';
import type { Entregable } from '../../types/Entregable';

const props = defineProps<{
  entregable: Entregable;
  ruta?: Entregable[];
  cursoNombre: string;
  periodoNombre: string;
  guardando: boolean;
  mensajeError: string | null;
}>();
const emit = defineEmits<{ confirmar: []; cancelar: [] }>();
const dialogo = ref<HTMLDialogElement | null>(null);
const tituloId = useId();
const advertenciaId = useId();
onMounted(() => {
  dialogo.value?.showModal();
});
onBeforeUnmount(() => {
  dialogo.value?.close();
});
function cancelar(): void {
  if (!props.guardando) {
    emit('cancelar');
  }
}
function confirmar(): void {
  if (!props.guardando && props.entregable.estado === 'BORRADOR') {
    emit('confirmar');
  }
}
</script>

<template>
  <dialog
    ref="dialogo"
    class="modal-eliminar-entregable academico-modal"
    role="alertdialog"
    :aria-labelledby="tituloId"
    :aria-describedby="advertenciaId"
    @cancel.prevent="cancelar"
  >
    <header class="modal-encabezado">
      <div>
        <h2 :id="tituloId">Eliminar entregable</h2>
        <p>Confirma la eliminación del borrador.</p>
      </div>
      <button
        type="button"
        class="boton-cerrar"
        aria-label="Cerrar confirmación de eliminación"
        :disabled="guardando"
        @click="cancelar"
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
        <p :id="advertenciaId">
          Se realizará un borrado lógico: el entregable dejará de aparecer entre los entregables
          activos del curso y periodo. No se eliminarán sus descendientes automáticamente.
        </p>
        <p>
          Si tiene evidencias vinculadas o subentregables activos, el servidor impedirá la
          eliminación.
        </p>
      </BaseAlerta>
      <BaseAlerta v-if="mensajeError" tipo="error">{{ mensajeError }}</BaseAlerta>
    </div>
    <footer class="modal-acciones">
      <BaseBoton variante="secundario" autofocus :deshabilitado="guardando" @click="cancelar"
        >Cancelar</BaseBoton
      >
      <BaseBoton
        variante="eliminar"
        :icono="Trash2"
        :cargando="guardando"
        :deshabilitado="entregable.estado !== 'BORRADOR'"
        @click="confirmar"
        >{{ guardando ? 'Eliminando...' : 'Confirmar eliminación' }}</BaseBoton
      >
    </footer>
  </dialog>
</template>

<style src="../../styles/academico.css"></style>
<style scoped>
h3 {
  overflow-wrap: anywhere;
}
</style>
