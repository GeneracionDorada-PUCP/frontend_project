<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { Check, LockKeyhole } from '@lucide/vue';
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
  competenciaNombre?: string | null;
  elegibilidad: ElegibilidadPublicacion;
  compatible: boolean;
  motivoContrato: string;
  guardando: boolean;
  mensajeError: string | null;
}>();
const emit = defineEmits<{ cancelar: []; confirmar: []; navegar: [entregable: Entregable] }>();
const enviado = ref(false);
const motivoElegibilidad = computed(() => {
  if (props.guardando || enviado.value) {
    return null;
  }
  return props.elegibilidad.motivo;
});
const permitido = computed(
  () => props.compatible && props.elegibilidad.elegible && !props.guardando && !enviado.value,
);
watch(
  () => props.guardando,
  (guardando, anterior) => {
    if (anterior && !guardando) {
      enviado.value = false;
    }
  },
);
function confirmar(): void {
  if (!permitido.value) {
    return;
  }
  enviado.value = true;
  emit('confirmar');
}
function cancelar(): void {
  if (!props.guardando) {
    emit('cancelar');
  }
}
function navegar(entregable: Entregable): void {
  if (!props.guardando) {
    emit('navegar', entregable);
  }
}
</script>

<template>
  <BaseModal
    :model-value="true"
    titulo="Confirmar publicación"
    :persistente="guardando"
    @update:model-value="cancelar"
  >
    <div class="publicacion-confirmacion">
      <section class="resumen-publicacion" aria-label="Resumen del entregable">
        <dl>
          <div class="resumen-publicacion__nombre">
            <dt>Nombre</dt>
            <dd>
              <EntregableRuta
                :ruta="ruta.length ? ruta : [entregable]"
                :navegable="!guardando"
                @navegar="navegar"
              />
            </dd>
          </div>
          <div class="resumen-publicacion__contexto">
            <dt>Curso y sección</dt>
            <dd>{{ cursoNombre }} · {{ seccionNombre }}</dd>
          </div>
          <div>
            <dt>Periodo</dt>
            <dd>{{ periodoNombre }}</dd>
          </div>
          <div>
            <dt>Peso relativo</dt>
            <dd>{{ entregable.peso }}</dd>
          </div>
          <div class="resumen-publicacion__contexto">
            <dt>Fecha límite</dt>
            <dd>{{ entregable.fechaLimite?.slice(0, 10) ?? 'Sin fecha límite' }}</dd>
          </div>
          <div class="resumen-publicacion__contexto">
            <dt>Competencia curricular</dt>
            <dd>
              {{
                competenciaNombre ||
                (entregable.competenciaId ? 'Competencia vinculada' : 'Sin competencia asociada')
              }}
            </dd>
          </div>
          <div>
            <dt>Estado actual</dt>
            <dd><EntregableEstado :estado="guardando ? 'BORRADOR' : entregable.estado" /></dd>
          </div>
          <div>
            <dt>Estado de destino</dt>
            <dd><EntregableEstado estado="HABILITADO" /></dd>
          </div>
        </dl>
      </section>
      <section class="aviso-publicacion" aria-label="Efectos de la publicación">
        <LockKeyhole :size="20" aria-hidden="true" />
        <div>
          <p v-if="!elegibilidad.esPadre">
            Al publicar este entregable, quedará habilitado para el registro de notas, siempre que
            cumpla las demás condiciones de evaluación. Sus datos pedagógicos y su estructura
            quedarán bloqueados. Esta acción no podrá deshacerse desde el flujo ordinario.
          </p>
          <p v-else>
            Al publicar este entregable padre, su estructura quedará bloqueada. No podrás agregar
            nuevos subentregables ni modificar su organización o datos pedagógicos.
          </p>
        </div>
      </section>
      <section v-if="elegibilidad.esPadre" class="descendientes-publicacion">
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
      </section>
      <BaseAlerta v-if="!compatible" tipo="advertencia">{{ motivoContrato }}</BaseAlerta>
      <BaseAlerta v-if="motivoElegibilidad" tipo="advertencia">{{
        motivoElegibilidad
      }}</BaseAlerta>
      <BaseAlerta v-if="mensajeError" tipo="error">{{ mensajeError }}</BaseAlerta>
    </div>
    <template #pie>
      <BaseBoton
        class="publicacion-boton"
        variante="secundario"
        :deshabilitado="guardando"
        @click="cancelar"
        >Cancelar</BaseBoton
      >
      <BaseBoton
        class="publicacion-boton"
        :icono="Check"
        :cargando="guardando"
        :deshabilitado="!permitido"
        @click="confirmar"
        >{{ guardando ? 'Publicando...' : 'Confirmar publicación' }}</BaseBoton
      >
    </template>
  </BaseModal>
</template>

<style scoped>
.publicacion-confirmacion {
  display: grid;
  gap: var(--espacio-xl);
}
.resumen-publicacion {
  padding: var(--espacio-lg);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio);
  background: var(--color-fondo);
}
dl {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--espacio-lg) var(--espacio-xl);
  margin: 0;
}
dl > div {
  min-width: 0;
}
dt {
  color: var(--color-texto-secundario);
  font-size: var(--texto-pequeno);
  margin-bottom: var(--espacio-xs);
}
dd {
  margin: 0;
  overflow-wrap: anywhere;
  font-weight: 500;
}
.resumen-publicacion__nombre,
.resumen-publicacion__contexto {
  grid-column: 1 / -1;
}
.aviso-publicacion {
  display: flex;
  align-items: flex-start;
  gap: var(--espacio-md);
  padding: var(--espacio-lg);
  border-left: 3px solid var(--color-advertencia);
  background: color-mix(in srgb, var(--color-advertencia) 7%, transparent);
  border-radius: var(--radio);
  font-size: var(--texto-secundario);
}
.aviso-publicacion > svg {
  flex-shrink: 0;
  color: var(--color-advertencia-texto);
}
.descendientes-publicacion {
  display: grid;
  gap: var(--espacio-md);
  font-size: var(--texto-secundario);
}
.descendientes-publicacion ul {
  padding: 0;
  margin: 0;
  list-style: none;
}
li {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espacio-sm);
  padding-block: var(--espacio-sm);
  border-bottom: 1px solid var(--color-borde);
}
li button {
  color: var(--color-primario);
  background: transparent;
  border: 0;
  text-decoration: underline;
  cursor: pointer;
  font: inherit;
  text-align: left;
  overflow-wrap: anywhere;
}
li button:focus-visible {
  outline: 2px solid var(--color-primario);
  outline-offset: 2px;
}
li button:disabled {
  cursor: not-allowed;
  color: var(--color-texto-deshabilitado);
}
@media (max-width: 480px) {
  dl {
    grid-template-columns: minmax(0, 1fr);
  }
  .publicacion-boton {
    width: 100%;
  }
}
</style>
