<script setup lang="ts">
import { computed } from 'vue';
import { Award, CalendarDays, Check, Eye, FileText, Pencil, Scale, Trash2 } from '@lucide/vue';
import BaseBoton from '@/shared/components/forms/BaseBoton.vue';
import EntregableEstado from './EntregableEstado.vue';

import type { Entregable } from '../../types/Entregable';

const emit = defineEmits<{
  verDetalle: [entregable: Entregable];
  editar: [entregable: Entregable];
  eliminar: [entregable: Entregable];
  publicar: [entregable: Entregable];
}>();

function handleVerDetalle(): void {
  emit('verDetalle', props.entregable);
}

function handleEditar(): void {
  emit('editar', props.entregable);
}

function handleEliminar(): void {
  emit('eliminar', props.entregable);
}

function handlePublicar(): void {
  emit('publicar', props.entregable);
}

interface Props {
  entregable: Entregable;
  gestionable?: boolean;
  esHoja?: boolean;
  publicable?: boolean;
  competenciaNombre?: string | null;
}

const props = withDefaults(defineProps<Props>(), {
  gestionable: true,
  esHoja: true,
  publicable: false,
  competenciaNombre: null,
});

const fechaVisible = computed(() => {
  const fecha = props.entregable.fechaLimite;

  if (!fecha) {
    return 'Sin fecha límite';
  }

  const [anio, mes, dia] = fecha.slice(0, 10).split('-');
  return `${dia}/${mes}/${anio}`;
});
</script>

<template>
  <article class="entregable-tarjeta">
    <div class="tarjeta-encabezado">
      <span class="tipo-entregable"
        ><FileText :size="18" aria-hidden="true" />{{
          entregable.entregablePadreId ? 'Subentregable' : 'Entregable raíz'
        }}</span
      >
      <EntregableEstado :estado="entregable.estado" />
    </div>

    <h3>{{ entregable.nombre }}</h3>

    <p class="descripcion">
      {{ entregable.descripcion }}
    </p>

    <div class="tarjeta-detalles">
      <span class="detalle">
        <Scale :size="16" aria-hidden="true" />
        Peso: {{ entregable.peso }}
      </span>

      <span class="detalle">
        <CalendarDays :size="16" aria-hidden="true" />
        {{ fechaVisible }}
      </span>

      <span
        v-if="entregable.competenciaId"
        class="detalle detalle-competencia"
        :title="competenciaNombre || 'Competencia curricular'"
      >
        <Award :size="16" aria-hidden="true" />
        {{ competenciaNombre || 'Competencia vinculada' }}
      </span>
    </div>

    <footer class="acciones-tarjeta">
      <BaseBoton variante="secundario" :icono="Eye" @click="handleVerDetalle"
        >Ver detalle</BaseBoton
      >
      <BaseBoton
        v-if="gestionable && entregable.estado === 'BORRADOR'"
        variante="secundario"
        :icono="Pencil"
        @click="handleEditar"
        >Editar</BaseBoton
      >
      <BaseBoton
        v-if="gestionable && entregable.estado === 'BORRADOR'"
        variante="eliminar"
        :icono="Trash2"
        @click="handleEliminar"
        >Eliminar</BaseBoton
      >
      <BaseBoton
        v-if="publicable && entregable.estado === 'BORRADOR'"
        variante="primario"
        :icono="Check"
        @click="handlePublicar"
        >Publicar</BaseBoton
      >
    </footer>
  </article>
</template>

<style scoped>
.entregable-tarjeta {
  display: flex;
  flex-direction: column;
  gap: var(--espacio-lg);
  padding: var(--espacio-xxl);
  background: var(--color-superficie);
  border: 1px solid var(--color-borde);
  border-top: var(--espacio-xs) solid var(--color-primario);
  border-radius: var(--radio-modal);
  min-width: 0;
}
.tarjeta-encabezado {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: var(--espacio-sm);
}
.tipo-entregable {
  display: flex;
  align-items: center;
  gap: var(--espacio-sm);
  color: var(--color-primario);
  font-size: var(--texto-pequeno);
  font-weight: 500;
}
h3 {
  font-size: var(--texto-subtitulo);
  overflow-wrap: anywhere;
}
.descripcion {
  color: var(--color-texto-secundario);
  font-size: var(--texto-secundario);
  overflow-wrap: anywhere;
  white-space: pre-wrap;
}
.tarjeta-detalles {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espacio-lg);
  font-size: var(--texto-secundario);
}
.detalle {
  display: flex;
  align-items: center;
  gap: var(--espacio-sm);
}
.detalle svg {
  flex-shrink: 0;
  color: var(--color-texto-secundario);
}
.detalle-competencia {
  color: var(--color-primario);
  font-weight: 500;
}
.detalle-competencia svg {
  color: var(--color-primario);
}
.acciones-tarjeta {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espacio-sm);
  justify-content: flex-end;
  padding-top: var(--espacio-lg);
  margin-top: auto;
  border-top: 1px solid var(--color-borde);
}
@media (max-width: 600px) {
  .entregable-tarjeta {
    padding: var(--espacio-lg);
  }
  .acciones-tarjeta :deep(button) {
    width: 100%;
  }
}
</style>
