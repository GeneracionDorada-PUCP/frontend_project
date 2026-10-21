
<script setup lang="ts">
import {
  computed,
  onBeforeUnmount,
  onMounted,
  ref,
} from 'vue';
import { X } from '@lucide/vue';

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
    class="modal-detalle"
    aria-labelledby="titulo-detalle"
    @cancel.prevent="handleCerrar"
  >
    <header class="encabezado">
      <div>
        <h2 id="titulo-detalle">Detalle del entregable</h2>
        <p>Consulta de los datos registrados.</p>
      </div>

      <button
        type="button"
        class="boton-cerrar"
        aria-label="Cerrar detalle"
        @click="handleCerrar"
      >
        <X :size="20" aria-hidden="true" />
      </button>
    </header>

    <div class="contenido">
      <div class="estado">
        {{ entregable.estado }}
      </div>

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
            {{ entregable.entregablePadreId
              ? 'Entregable hijo'
              : 'Entregable raíz' }}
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
        Los datos pedagógicos de los entregables publicados
        no pueden modificarse. La configuración de pesos
        se implementará en AC10.
      </p>
    </div>

    <footer class="acciones">
      <button
        type="button"
        class="boton-cerrar-detalle"
        @click="handleCerrar"
      >
        Cerrar
      </button>
    </footer>
  </dialog>
</template>

<style scoped>
.modal-detalle {
  width: min(650px, calc(100% - 2rem));
  max-height: calc(100vh - 2rem);
  margin: auto;
  padding: 0;
  border: 1px solid var(--color-borde, #dce4ef);
  border-radius: 0.75rem;
  background: var(--color-superficie, #fff);
  color: inherit;
  overflow-y: auto;
}

.modal-detalle::backdrop {
  background: rgba(15, 23, 42, 0.58);
}

.encabezado,
.contenido,
.acciones {
  padding: 1.5rem;
}

.encabezado {
  display: flex;
  justify-content: space-between;
  gap: 1rem;
  border-bottom: 1px solid var(--color-borde, #dce4ef);
}

.encabezado h2,
.contenido h3 {
  margin: 0;
}

.encabezado p {
  color: var(--color-texto-secundario, #64748b);
}

.contenido {
  display: grid;
  gap: 1.25rem;
}

.estado {
  width: fit-content;
  padding: 0.4rem 0.8rem;
  border-radius: 1rem;
  background: #dcfce7;
  color: #166534;
  font-size: 0.8rem;
  font-weight: 600;
}

.datos {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 1rem;
  margin: 0;
}

.datos dt {
  font-size: 0.8rem;
  color: var(--color-texto-secundario, #64748b);
}

.datos dd {
  margin: 0.35rem 0 0;
  font-weight: 600;
}

.descripcion {
  padding: 1rem;
  border: 1px solid var(--color-borde, #dce4ef);
  border-radius: 0.5rem;
}

.descripcion h4 {
  margin: 0 0 0.75rem;
}

.descripcion p {
  margin: 0;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.aviso {
  padding: 0.75rem;
  background: var(--color-fondo, #f1f5f9);
  border-radius: 0.375rem;
  font-size: 0.875rem;
}

.acciones {
  display: flex;
  justify-content: flex-end;
  border-top: 1px solid var(--color-borde, #dce4ef);
}

.boton-cerrar,
.boton-cerrar-detalle {
  padding: 0.65rem 1rem;
  cursor: pointer;
  font: inherit;
}

.boton-cerrar {
  border: 0;
  background: transparent;
}

.boton-cerrar-detalle {
  border: 1px solid var(--color-borde, #dce4ef);
  border-radius: 0.375rem;
  background: transparent;
  color: inherit;
}

@media (max-width: 600px) {
  .datos {
    grid-template-columns: 1fr;
  }
}
</style>
