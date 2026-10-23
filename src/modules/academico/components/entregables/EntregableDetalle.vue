<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, useId, watch } from 'vue';
import { Check, Pencil, Plus, Trash2, X } from '@lucide/vue';
import BaseBoton from '@/shared/components/forms/BaseBoton.vue';
import EntregableEstado from './EntregableEstado.vue';
import EntregableRuta from './EntregableRuta.vue';
import type { Entregable } from '../../types/Entregable';
import type { ElegibilidadPublicacion } from '../../utils/publicacionEntregables';

const props = withDefaults(
  defineProps<{
    entregable: Entregable;
    cursoNombre: string;
    seccionNombre?: string;
    periodoNombre: string;
    estadoPeriodo?: 'ABIERTO' | 'CERRADO' | null;
    ruta?: Entregable[];
    hijos?: Entregable[];
    puedeAgregarHijo?: boolean;
    puedeEditar?: boolean;
    puedeEliminar?: boolean;
    porcentajeEnPadre?: number | null;
    publicacion?: ElegibilidadPublicacion | null;
    publicacionCompatible?: boolean;
    motivoPublicacion?: string;
  }>(),
  {
    seccionNombre: '',
    estadoPeriodo: null,
    ruta: () => [],
    hijos: () => [],
    puedeAgregarHijo: false,
    puedeEditar: false,
    puedeEliminar: false,
    porcentajeEnPadre: null,
    publicacion: null,
    publicacionCompatible: false,
    motivoPublicacion: '',
  },
);
const emit = defineEmits<{
  cerrar: [];
  navegar: [entregable: Entregable];
  agregarSubentregable: [];
  editar: [];
  eliminar: [];
  publicar: [];
}>();
const dialogo = ref<HTMLDialogElement | null>(null);
const tituloNodo = ref<HTMLHeadingElement | null>(null);
const contenido = ref<HTMLDivElement | null>(null);
const tituloId = useId();
const rutaVisible = computed(() => (props.ruta.length ? props.ruta : [props.entregable]));
const padre = computed(() => props.ruta[props.ruta.length - 2]);
const tipo = computed(() => (props.hijos.length ? 'Entregable padre' : 'Entregable hoja'));
const fechaVisible = computed(() => {
  if (!props.entregable.fechaLimite) return 'Sin fecha límite';
  const [anio, mes, dia] = props.entregable.fechaLimite.slice(0, 10).split('-');
  return `${dia}/${mes}/${anio}`;
});
watch(
  () => props.entregable.id,
  () => {
    tituloNodo.value?.focus();
    if (contenido.value) contenido.value.scrollTop = 0;
  },
  { flush: 'post' },
);
onMounted(() => dialogo.value?.showModal());
onBeforeUnmount(() => dialogo.value?.close());
</script>

<template>
  <dialog
    ref="dialogo"
    class="modal-detalle academico-modal"
    :aria-labelledby="tituloId"
    @cancel.prevent="emit('cerrar')"
  >
    <header class="modal-encabezado">
      <div class="detalle-cabecera">
        <EntregableRuta :ruta="rutaVisible" @navegar="emit('navegar', $event)" />
        <p class="detalle-etiqueta">Detalle del entregable</p>
        <h2 :id="tituloId" ref="tituloNodo" class="detalle-titulo" tabindex="-1">
          {{ entregable.nombre }}
        </h2>
        <div class="detalle-meta">
          <EntregableEstado :estado="entregable.estado" /><span>Nivel {{ ruta.length || 1 }}</span
          ><span v-if="!entregable.entregablePadreId">Raíz</span><span>{{ tipo }}</span>
        </div>
      </div>
      <button
        type="button"
        class="boton-cerrar"
        aria-label="Cerrar detalle"
        @click="emit('cerrar')"
      >
        <X :size="20" aria-hidden="true" />
      </button>
    </header>
    <div ref="contenido" class="modal-contenido">
      <section class="detalle-seccion">
        <h3>Información general</h3>
        <p class="detalle-descripcion">{{ entregable.descripcion || 'Sin descripción' }}</p>
        <dl>
          <div>
            <dt>Fecha límite</dt>
            <dd>{{ fechaVisible }}</dd>
          </div>
        </dl>
      </section>
      <section class="detalle-seccion">
        <h3>Contexto académico</h3>
        <dl>
          <div>
            <dt>Curso y sección</dt>
            <dd>
              {{ cursoNombre }}<template v-if="seccionNombre"> · {{ seccionNombre }}</template>
            </dd>
          </div>
          <div>
            <dt>Periodo académico</dt>
            <dd>
              {{ periodoNombre }} ·
              {{
                estadoPeriodo === 'ABIERTO'
                  ? 'Abierto'
                  : estadoPeriodo === 'CERRADO'
                    ? 'Cerrado'
                    : 'No disponible'
              }}
            </dd>
          </div>
        </dl>
      </section>
      <section class="detalle-seccion relaciones">
        <h3>Jerarquía</h3>
        <div v-if="padre">
          <span class="detalle-etiqueta">Padre inmediato</span
          ><button type="button" class="enlace-nodo" @click="emit('navegar', padre)">
            Volver a {{ padre.nombre }}
          </button>
        </div>
        <p v-else class="detalle-etiqueta">Este entregable es raíz; no tiene padre.</p>
        <h4>Hijos directos ({{ hijos.length }})</h4>
        <ul v-if="hijos.length" class="detalle-hijos">
          <li v-for="hijo in hijos" :key="hijo.id">
            <button type="button" class="enlace-nodo" @click="emit('navegar', hijo)">
              {{ hijo.nombre }}
            </button>
            <div class="detalle-meta">
              <EntregableEstado :estado="hijo.estado" /><span>Peso: {{ hijo.peso }}</span>
            </div>
          </li>
        </ul>
        <p v-else class="detalle-etiqueta">Es una hoja, sin hijos directos.</p>
        <p v-if="hijos.length" class="detalle-etiqueta">
          Abre un hijo para consultar y navegar por sus descendientes.
        </p>
      </section>
      <section class="detalle-seccion">
        <h3>Ponderación</h3>
        <dl>
          <div>
            <dt>Peso relativo</dt>
            <dd>{{ entregable.peso }}</dd>
          </div>
          <div v-if="porcentajeEnPadre !== null">
            <dt>Participación dentro del padre</dt>
            <dd>{{ porcentajeEnPadre }} %</dd>
          </div>
        </dl>
        <p class="detalle-etiqueta">El peso se administra en Configurar ponderaciones.</p>
      </section>
      <section
        v-if="publicacion && entregable.estado === 'BORRADOR'"
        class="detalle-seccion"
        aria-label="Elegibilidad de publicación"
      >
        <h3>Publicación</h3>
        <p v-if="publicacion.esPadre">
          {{ publicacion.habilitados }} de {{ publicacion.descendientes.length }} descendientes
          publicados.
        </p>
        <p role="status">
          {{ publicacion.motivo ?? 'Cumple las condiciones del entregable para publicarse.' }}
        </p>
        <ul v-if="publicacion.bloqueantes.length">
          <li v-for="nodo in publicacion.bloqueantes" :key="nodo.id">
            <button type="button" class="enlace-nodo" @click="emit('navegar', nodo)">
              {{ nodo.nombre }}
            </button>
            <EntregableEstado :estado="nodo.estado" />
          </li>
        </ul>
        <p v-if="!publicacionCompatible" class="detalle-etiqueta">{{ motivoPublicacion }}</p>
      </section>
    </div>
    <footer class="modal-acciones">
      <BaseBoton
        v-if="publicacion && entregable.estado === 'BORRADOR' && estadoPeriodo === 'ABIERTO'"
        :deshabilitado="!publicacion.elegible || !publicacionCompatible"
        :icono="Check"
        @click="emit('publicar')"
        >Publicar</BaseBoton
      >
      <BaseBoton v-if="puedeEditar" variante="secundario" :icono="Pencil" @click="emit('editar')"
        >Editar</BaseBoton
      >
      <BaseBoton v-if="puedeEliminar" variante="eliminar" :icono="Trash2" @click="emit('eliminar')"
        >Eliminar</BaseBoton
      >
      <BaseBoton v-if="puedeAgregarHijo" :icono="Plus" @click="emit('agregarSubentregable')"
        >Agregar subentregable</BaseBoton
      >
      <BaseBoton variante="secundario" @click="emit('cerrar')">Cerrar</BaseBoton>
    </footer>
  </dialog>
</template>

<style src="../../styles/academico.css"></style>
<style scoped>
.modal-detalle {
  width: min(780px, calc(100% - 2 * var(--espacio-lg)));
}
.detalle-cabecera {
  display: grid;
  gap: var(--espacio-sm);
  min-width: 0;
  flex: 1;
}
.modal-detalle .detalle-titulo {
  font-size: clamp(1.35rem, 3vw, 1.85rem);
  font-weight: 700;
  overflow-wrap: anywhere;
  line-height: 1.2;
}
.detalle-titulo:focus-visible {
  outline: 2px solid var(--color-primario);
  outline-offset: 4px;
}
.detalle-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--espacio-sm) var(--espacio-lg);
  font-size: var(--texto-secundario);
  color: var(--color-texto-secundario);
}
.detalle-etiqueta {
  font-size: var(--texto-secundario);
  color: var(--color-texto-secundario);
}
.detalle-seccion {
  display: grid;
  gap: var(--espacio-md);
  padding-bottom: var(--espacio-lg);
  border-bottom: 1px solid var(--color-borde);
}
.detalle-seccion:last-child {
  padding-bottom: 0;
  border-bottom: 0;
}
.detalle-descripcion {
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
.detalle-hijos {
  display: grid;
  gap: var(--espacio-sm);
  list-style: none;
  padding: 0;
  margin: 0;
}
.detalle-hijos li {
  display: grid;
  gap: var(--espacio-sm);
  padding: var(--espacio-md);
  background: var(--color-fondo);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio);
  min-width: 0;
}
.enlace-nodo {
  font: inherit;
  color: var(--color-primario);
  background: transparent;
  border: 0;
  padding: var(--espacio-xs);
  text-align: start;
  text-decoration: underline;
  cursor: pointer;
  overflow-wrap: anywhere;
  min-width: 0;
}
.enlace-nodo:focus-visible {
  outline: 2px solid var(--color-primario);
  outline-offset: 2px;
}
.relaciones > div {
  display: grid;
  gap: var(--espacio-xs);
}
</style>
