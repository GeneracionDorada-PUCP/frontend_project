<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import BaseModal from '@/shared/components/overlays/BaseModal.vue';
import BaseBoton from '@/shared/components/forms/BaseBoton.vue';
import BaseAlerta from '@/shared/components/feedback/BaseAlerta.vue';
import EntregableRuta from './EntregableRuta.vue';
import EntregableEstado from './EntregableEstado.vue';
import type { Entregable } from '../../types/Entregable';
import type { ElegibilidadPublicacion } from '../../utils/publicacionEntregables';

const props = defineProps<{
  entregable: Entregable;
  ruta: Entregable[];
  cursoNombre: string;
  seccionNombre: string;
  periodoNombre: string;
  elegibilidad: ElegibilidadPublicacion;
  compatible: boolean;
  motivoContrato: string;
  guardando: boolean;
  mensajeError: string | null;
}>();
const emit = defineEmits<{ cancelar: []; confirmar: []; navegar: [entregable: Entregable] }>();
const enviada = ref(false);
const permitido = computed(
  () => props.compatible && props.elegibilidad.elegible && !props.guardando && !enviada.value,
);
watch(
  () => props.guardando,
  (guardando, anterior) => {
    if (anterior && !guardando) enviada.value = false;
  },
);
function confirmar(): void {
  if (!permitido.value) return;
  enviada.value = true;
  emit('confirmar');
}
function cancelar(): void {
  if (!props.guardando) emit('cancelar');
}
function navegar(entregable: Entregable): void {
  if (!props.guardando) emit('navegar', entregable);
}
</script>

<template>
  <BaseModal
    :model-value="true"
    :titulo="entregable.nombre"
    :persistente="guardando"
    @update:model-value="cancelar"
  >
    <div class="publicacion-confirmacion">
      <EntregableRuta :ruta="ruta" @navegar="navegar" />
      <p>
        Confirmar publicación del
        {{ elegibilidad.esPadre ? 'entregable padre' : 'entregable hoja' }}
      </p>
      <dl>
        <dt>Curso y sección</dt>
        <dd>{{ cursoNombre }} · {{ seccionNombre }}</dd>
        <dt>Periodo</dt>
        <dd>{{ periodoNombre }}</dd>
        <dt>Peso relativo</dt>
        <dd>{{ entregable.peso }}</dd>
        <dt>Fecha límite</dt>
        <dd>{{ entregable.fechaLimite?.slice(0, 10) ?? 'Sin fecha límite' }}</dd>
        <dt>Estado actual</dt>
        <dd><EntregableEstado :estado="entregable.estado" /></dd>
        <dt>Estado de destino</dt>
        <dd>Publicado (HABILITADO)</dd>
      </dl>
      <p v-if="!elegibilidad.esPadre">
        Al publicar este entregable, quedará habilitado para el registro de notas, siempre que
        cumpla las demás condiciones de evaluación. Sus datos pedagógicos y su estructura quedarán
        bloqueados. Esta acción no podrá deshacerse desde el flujo ordinario.
      </p>
      <template v-else>
        <p>
          Al publicar este entregable padre, su estructura quedará bloqueada. No podrás agregar
          nuevos subentregables ni modificar su organización o datos pedagógicos.
        </p>
        <p>
          {{ elegibilidad.habilitados }} de {{ elegibilidad.descendientes.length }} descendientes
          publicados. El padre no recibe notas directamente; los estados de sus descendientes se
          conservan.
        </p>
        <ul aria-label="Resumen de descendientes">
          <li v-for="nodo in elegibilidad.descendientes" :key="nodo.id">
            <button type="button" :disabled="guardando" @click="navegar(nodo)">
              {{ nodo.nombre }}
            </button>
            <EntregableEstado :estado="nodo.estado" />
          </li>
        </ul>
      </template>
      <BaseAlerta v-if="!compatible" tipo="advertencia">{{ motivoContrato }}</BaseAlerta>
      <BaseAlerta v-if="elegibilidad.motivo" tipo="advertencia">{{
        elegibilidad.motivo
      }}</BaseAlerta>
      <BaseAlerta v-if="mensajeError" tipo="error">{{ mensajeError }}</BaseAlerta>
    </div>
    <template #pie>
      <BaseBoton variante="secundario" :deshabilitado="guardando" @click="cancelar"
        >Cancelar</BaseBoton
      >
      <BaseBoton :deshabilitado="!permitido" @click="confirmar">{{
        guardando ? 'Publicando...' : 'Confirmar publicación'
      }}</BaseBoton>
    </template>
  </BaseModal>
</template>

<style scoped>
.publicacion-confirmacion {
  display: grid;
  gap: var(--espacio-md);
}
dl {
  display: grid;
  grid-template-columns: auto 1fr;
  gap: var(--espacio-sm) var(--espacio-md);
}
dd {
  margin: 0;
  overflow-wrap: anywhere;
}
li {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espacio-sm);
  margin-block: var(--espacio-sm);
}
li button {
  color: var(--color-primario);
  background: transparent;
  border: 0;
  text-decoration: underline;
  cursor: pointer;
  font: inherit;
}
</style>
