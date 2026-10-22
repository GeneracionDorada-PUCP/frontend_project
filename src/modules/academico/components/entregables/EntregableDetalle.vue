<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { Plus, X } from '@lucide/vue';
import BaseBoton from '@/shared/components/forms/BaseBoton.vue';
import EntregableEstado from './EntregableEstado.vue';

import type { Entregable } from '../../types/Entregable';

interface Props {
  entregable: Entregable;
  cursoNombre: string;
  periodoNombre: string;
  ruta?: Entregable[];
  hijos?: Entregable[];
  puedeAgregarHijo?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  ruta: () => [],
  hijos: () => [],
  puedeAgregarHijo: false,
});

const emit = defineEmits<{
  cerrar: [];
  navegar: [entregable: Entregable];
  agregarSubentregable: [];
}>();

const dialogo = ref<HTMLDialogElement | null>(null);
const tituloNodo = ref<HTMLHeadingElement | null>(null);

watch(
  () => props.entregable.id,
  () => tituloNodo.value?.focus(),
  { flush: 'post' },
);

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
      <nav v-if="ruta.length > 1" aria-label="Ruta del entregable">
        <ol class="ruta-entregable">
          <li v-for="(ancestro, indice) in ruta" :key="ancestro.id">
            <span v-if="indice" aria-hidden="true">/ </span>
            <span v-if="ancestro.id === entregable.id" aria-current="page">{{
              ancestro.nombre
            }}</span>
            <button v-else type="button" class="enlace-nodo" @click="emit('navegar', ancestro)">
              {{ ancestro.nombre }}
            </button>
          </li>
        </ol>
      </nav>
      <EntregableEstado :estado="entregable.estado" />

      <h3 ref="tituloNodo" tabindex="-1">{{ entregable.nombre }}</h3>

      <dl class="datos">
        <div>
          <dt>Nivel en la jerarquía</dt>
          <dd>{{ ruta.length || 1 }}</dd>
        </div>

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

      <section v-if="ruta.length > 1" class="relaciones">
        <h4>Entregable padre</h4>
        <button type="button" class="enlace-nodo" @click="emit('navegar', ruta[ruta.length - 2]!)">
          Volver a {{ ruta[ruta.length - 2]!.nombre }}
        </button>
      </section>
      <section v-if="hijos.length" class="relaciones">
        <h4>Hijos directos ({{ hijos.length }})</h4>
        <ul>
          <li v-for="hijo in hijos" :key="hijo.id">
            <button type="button" class="enlace-nodo" @click="emit('navegar', hijo)">
              {{ hijo.nombre }}
            </button>
            <EntregableEstado :estado="hijo.estado" />
            <span>Peso: {{ hijo.peso }}</span>
          </li>
        </ul>
      </section>

      <section class="descripcion">
        <h4>Descripción e indicaciones pedagógicas</h4>
        <p>{{ entregable.descripcion }}</p>
      </section>

      <p v-if="!entregable.entregablePadreId" class="aviso">
        Consulta aquí los datos registrados. Puedes ajustar los pesos desde Configurar ponderaciones
        mientras el periodo académico esté activo.
      </p>
    </div>

    <footer class="modal-acciones">
      <BaseBoton v-if="puedeAgregarHijo" :icono="Plus" @click="emit('agregarSubentregable')"
        >Agregar subentregable</BaseBoton
      >
      <BaseBoton variante="secundario" @click="handleCerrar">Cerrar</BaseBoton>
    </footer>
  </dialog>
</template>

<style src="../../styles/academico.css"></style>
<style scoped>
.ruta-entregable {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espacio-sm);
  padding: 0;
  list-style: none;
  font-size: var(--texto-secundario);
}
.enlace-nodo {
  font: inherit;
  color: var(--color-primario);
  background: none;
  border: 0;
  padding: var(--espacio-xs);
  text-align: start;
  text-decoration: underline;
  cursor: pointer;
  overflow-wrap: anywhere;
}
.enlace-nodo:focus-visible {
  outline: 2px solid var(--color-primario);
  outline-offset: 2px;
}
.relaciones ul {
  display: grid;
  gap: var(--espacio-sm);
  padding-inline-start: var(--espacio-lg);
}
.relaciones li {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: var(--espacio-sm);
}
</style>
