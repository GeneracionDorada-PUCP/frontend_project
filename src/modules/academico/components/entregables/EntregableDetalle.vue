<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { X } from '@lucide/vue';
import BaseBoton from '@/shared/components/forms/BaseBoton.vue';
import EntregableEstado from './EntregableEstado.vue';

import type { Entregable } from '../../types/Entregable';

interface Props {
  entregable: Entregable;
  cursoNombre: string;
  periodoNombre: string;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  cerrar: [];
}>();

const dialogo = ref<HTMLDialogElement | null>(null);

const fechaVisible = computed(() => {
  const fecha = props.entregable.fechaLimite;

  if (!fecha) {
    return 'Sin fecha límite';
  }

  const [anio, mes, dia] = fecha.slice(0, 10).split('-');

  return `${dia}/${mes}/${anio}`;
});

onMounted(() => {
  dialogo.value?.showModal();
});

onBeforeUnmount(() => {
  dialogo.value?.close();
});

function handleCerrar(): void {
  emit('cerrar');
}
</script>

<template>
  <dialog
    ref="dialogo"
    class="modal-detalle academico-modal"
    aria-labelledby="titulo-detalle"
    @cancel.prevent="handleCerrar"
  >
    <header class="modal-encabezado">
      <div>
        <h2 id="titulo-detalle">Detalle del entregable</h2>
        <p>Consulta de los datos registrados.</p>
      </div>

      <button type="button" class="boton-cerrar" aria-label="Cerrar detalle" @click="handleCerrar">
        <X :size="20" aria-hidden="true" />
      </button>
    </header>

    <div class="modal-contenido">
      <EntregableEstado :estado="entregable.estado" />

      <h3>{{ entregable.nombre }}</h3>

      <dl class="datos">
        <div>
          <dt>Curso</dt>
          <dd>{{ cursoNombre }}</dd>
        </div>

        <div>
          <dt>Periodo académico</dt>
          <dd>{{ periodoNombre }}</dd>
        </div>

        <div>
          <dt>Tipo de entregable</dt>
          <dd>
            {{ entregable.entregablePadreId ? 'Entregable hijo' : 'Entregable raíz' }}
          </dd>
        </div>

        <div>
          <dt>Peso relativo</dt>
          <dd>{{ entregable.peso }}</dd>
        </div>

        <div>
          <dt>Fecha límite</dt>
          <dd>{{ fechaVisible }}</dd>
        </div>
      </dl>

      <section class="descripcion">
        <h4>Descripción e indicaciones pedagógicas</h4>
        <p>{{ entregable.descripcion }}</p>
      </section>

      <p class="aviso">
        Consulta aquí los datos registrados. Puedes ajustar los pesos desde Configurar ponderaciones
        mientras el periodo académico esté activo.
      </p>
    </div>

    <footer class="modal-acciones">
      <BaseBoton variante="secundario" @click="handleCerrar">Cerrar</BaseBoton>
    </footer>
  </dialog>
</template>

<style src="../../styles/academico.css"></style>
