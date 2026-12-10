<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, useId, watch } from 'vue';
import { ArrowLeft, Check, Eye, Pencil, Plus, Trash2, X } from '@lucide/vue';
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
    estadoPeriodo?: 'ABIERTO' | 'CERRADO' | 'POR_ABRIR' | null;
    ruta?: Entregable[];
    hijos?: Entregable[];
    puedeAgregarHijo?: boolean;
    puedeEditar?: boolean;
    puedeEliminar?: boolean;
    puedeModificarHijo?: (hijo: Entregable) => boolean;
    porcentajeEnPadre?: number | null;
    publicacion?: ElegibilidadPublicacion | null;
    publicacionCompatible?: boolean;
    motivoPublicacion?: string;
    competenciaNombre?: string | null;
  }>(),
  {
    seccionNombre: '',
    estadoPeriodo: null,
    ruta: () => [],
    hijos: () => [],
    puedeAgregarHijo: false,
    puedeEditar: false,
    puedeEliminar: false,
    puedeModificarHijo: () => false,
    porcentajeEnPadre: null,
    publicacion: null,
    publicacionCompatible: false,
    motivoPublicacion: '',
    competenciaNombre: null,
  },
);
const emit = defineEmits<{
  cerrar: [];
  navegar: [entregable: Entregable];
  agregarSubentregable: [];
  editar: [];
  eliminar: [];
  editarHijo: [entregable: Entregable];
  eliminarHijo: [entregable: Entregable];
  publicar: [];
}>();
const dialogo = ref<HTMLDialogElement | null>(null);
const tituloNodo = ref<HTMLHeadingElement | null>(null);
const contenido = ref<HTMLDivElement | null>(null);
const tituloId = useId();
const rutaVisible = computed(() => (props.ruta.length ? props.ruta : [props.entregable]));
const padre = computed(() => props.ruta[props.ruta.length - 2]);
const hijosDirectos = computed(() =>
  props.hijos.filter((hijo) => hijo.entregablePadreId === props.entregable.id),
);
const tipo = computed(() => {
  if (!hijosDirectos.value.length) {
    return 'Entregable hoja';
  }
  return props.entregable.entregablePadreId === null
    ? 'Entregable padre (tipo de entregable)'
    : 'Entregable padre';
});
const fechaVisible = computed(() => {
  if (!props.entregable.fechaLimite) {
    return 'Sin fecha límite';
  }
  const [anio, mes, dia] = props.entregable.fechaLimite.slice(0, 10).split('-');
  return `${dia}/${mes}/${anio}`;
});
watch(
  () => props.entregable.id,
  () => {
    tituloNodo.value?.focus();
    if (contenido.value) {
      contenido.value.scrollTop = 0;
    }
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
        <EntregableRuta
          v-if="rutaVisible.length > 1"
          :ruta="rutaVisible"
          @navegar="emit('navegar', $event)"
        />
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
          <div>
            <dt>Competencia curricular</dt>
            <dd>
              {{
                competenciaNombre ||
                (entregable.competenciaId ? 'Competencia asociada' : 'Sin competencia asociada')
              }}
            </dd>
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
                  : estadoPeriodo === 'POR_ABRIR'
                    ? 'Por abrir'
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
        <div v-if="padre" class="detalle-padre">
          <span class="detalle-etiqueta">Padre inmediato</span>
          <p class="padre-nombre">{{ padre.nombre }}</p>
          <BaseBoton variante="texto" :icono="ArrowLeft" @click="emit('navegar', padre)">
            Volver al padre
          </BaseBoton>
        </div>
        <p v-else class="detalle-etiqueta">Este entregable es raíz; no tiene padre.</p>
        <h4>Hijos directos ({{ hijosDirectos.length }})</h4>
        <div v-if="hijosDirectos.length" class="detalle-hijos">
          <table aria-label="Hijos directos" class="tabla-hijos">
            <thead>
              <tr>
                <th scope="col">Nombre hijo</th>
                <th scope="col">Estado</th>
                <th scope="col">Peso</th>
                <th scope="col">Acciones</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="hijo in hijosDirectos" :key="hijo.id" :data-hijo-id="hijo.id">
                <td class="hijo-nombre">{{ hijo.nombre }}</td>
                <td data-etiqueta="Estado"><EntregableEstado :estado="hijo.estado" /></td>
                <td data-etiqueta="Peso" class="hijo-peso">{{ hijo.peso }}</td>
                <td class="hijo-acciones">
                  <div class="acciones-hijo">
                    <BaseBoton
                      variante="secundario"
                      :icono="Eye"
                      :aria-label="`Visualizar ${hijo.nombre}`"
                      @click="emit('navegar', hijo)"
                      >Visualizar</BaseBoton
                    >
                    <BaseBoton
                      variante="secundario"
                      :icono="Pencil"
                      :aria-label="`Editar ${hijo.nombre}`"
                      :deshabilitado="!puedeModificarHijo(hijo)"
                      @click="puedeModificarHijo(hijo) && emit('editarHijo', hijo)"
                      >Editar</BaseBoton
                    >
                    <BaseBoton
                      variante="eliminar"
                      :icono="Trash2"
                      :aria-label="`Eliminar ${hijo.nombre}`"
                      :deshabilitado="!puedeModificarHijo(hijo)"
                      @click="puedeModificarHijo(hijo) && emit('eliminarHijo', hijo)"
                      >Eliminar</BaseBoton
                    >
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <p v-else class="detalle-etiqueta">Es una hoja, sin hijos directos.</p>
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
    </div>
    <footer class="modal-acciones">
      <BaseBoton
        v-if="
          publicacion &&
          entregable.estado === 'BORRADOR' &&
          (estadoPeriodo === 'ABIERTO' || estadoPeriodo === 'POR_ABRIR')
        "
        :deshabilitado="!publicacion.elegible || !publicacionCompatible"
        :icono="Check"
        @click="emit('publicar')"
        >Publicar</BaseBoton
      >
      <BaseBoton v-if="puedeAgregarHijo" :icono="Plus" @click="emit('agregarSubentregable')"
        >Agregar subentregable</BaseBoton
      >
      <BaseBoton
        v-if="puedeEditar && entregable.estado === 'BORRADOR' && hijosDirectos.length === 0"
        variante="secundario"
        :icono="Pencil"
        @click="emit('editar')"
        >Editar</BaseBoton
      >
      <BaseBoton variante="secundario" @click="emit('cerrar')">Cerrar</BaseBoton>
    </footer>
  </dialog>
</template>

<style src="../../styles/academico.css"></style>
<style scoped>
.modal-detalle {
  width: min(var(--modal-ancho-lg), calc(100% - 2 * var(--espaciado-lg)));
}
.detalle-cabecera {
  display: grid;
  gap: var(--espaciado-sm);
  min-width: 0;
  flex: 1;
}
.modal-detalle .detalle-titulo {
  font-size: var(--fuente-titulo-2);
  font-weight: var(--peso-enfasis);
  overflow-wrap: anywhere;
  line-height: 1.3;
}
.detalle-titulo:focus-visible {
  outline: var(--contorno-foco);
  outline-offset: 4px;
}
.detalle-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--espaciado-sm) var(--espaciado-lg);
  font-size: var(--fuente-secundario);
  color: var(--color-texto-secundario);
}
.detalle-etiqueta {
  font-size: var(--fuente-secundario);
  color: var(--color-texto-secundario);
}
.detalle-seccion {
  display: grid;
  gap: var(--espaciado-md);
  padding-bottom: var(--espaciado-lg);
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
  border: 1px solid var(--color-borde);
  border-radius: var(--radio-sm);
  overflow: hidden;
}
.tabla-hijos {
  width: 100%;
  border-collapse: collapse;
  font-size: var(--fuente-secundario);
  text-align: left;
}
.tabla-hijos th,
.tabla-hijos td {
  padding: var(--espaciado-md) var(--espaciado-lg);
  border-bottom: 1px solid var(--color-borde);
  vertical-align: middle;
}
.tabla-hijos th {
  background: var(--color-superficie-neutra);
  color: var(--color-texto-secundario);
  font-weight: var(--peso-enfasis);
}
.tabla-hijos tbody tr:last-child td {
  border-bottom: 0;
}
.hijo-nombre {
  overflow-wrap: anywhere;
  font-weight: var(--peso-medio);
}
.hijo-peso {
  font-variant-numeric: tabular-nums;
}
.hijo-acciones {
  width: 1%;
}
.acciones-hijo {
  display: flex;
  gap: var(--espaciado-sm);
}
.acciones-hijo :deep(.base-boton) {
  padding-inline: var(--espaciado-sm);
  font-size: var(--fuente-secundario);
}
.detalle-padre {
  padding: var(--espaciado-lg);
  border-radius: var(--radio-sm);
  background: var(--color-fondo);
}
.padre-nombre {
  overflow-wrap: anywhere;
  font-weight: var(--peso-enfasis);
}
.detalle-padre :deep(.base-boton) {
  justify-self: start;
  margin-top: var(--espaciado-sm);
}
@media (max-width: 720px) {
  .tabla-hijos thead {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
  }
  .tabla-hijos,
  .tabla-hijos tbody {
    display: block;
  }
  .tabla-hijos tr {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    padding: var(--espaciado-md);
    gap: var(--espaciado-md);
    border-bottom: 1px solid var(--color-borde);
  }
  .tabla-hijos tr:last-child {
    border-bottom: 0;
  }
  .tabla-hijos td {
    padding: 0;
    border: 0;
    min-width: 0;
  }
  .hijo-nombre,
  .hijo-acciones {
    grid-column: 1 / -1;
    width: auto;
  }
  .tabla-hijos td[data-etiqueta]::before {
    content: attr(data-etiqueta);
    display: block;
    margin-bottom: var(--espaciado-xs);
    color: var(--color-texto-secundario);
    font-size: var(--fuente-pequeno);
  }
  .acciones-hijo {
    flex-wrap: wrap;
  }
}
@media (max-width: 480px) {
  .modal-detalle .modal-acciones {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
  }
  .modal-detalle .modal-acciones :deep(.base-boton) {
    width: 100%;
  }
}
.relaciones > div {
  display: grid;
  gap: var(--espaciado-xs);
}
</style>
