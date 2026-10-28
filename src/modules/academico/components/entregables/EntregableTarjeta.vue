<script setup lang="ts">
import { computed } from 'vue';
import { CalendarDays, Check, Clock, Eye, Pencil, Trash2 } from '@lucide/vue';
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
  cantidadHijos?: number;
}

const props = withDefaults(defineProps<Props>(), {
  gestionable: true,
  esHoja: true,
  publicable: false,
  competenciaNombre: null,
  cantidadHijos: 0,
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
    <div class="tarjeta-cabecera">
      <div class="tarjeta-titulos">
        <h3 class="tarjeta-nombre">{{ entregable.nombre }}</h3>
        <EntregableEstado :estado="entregable.estado" />
        <span class="tarjeta-categoria">
          Categoria: {{ entregable.entregablePadreId ? 'Subentregable' : 'Unidad' }}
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
    </div>

    <p v-if="entregable.descripcion" class="descripcion">
      {{ entregable.descripcion }}
    </p>

    <div class="tarjeta-detalles">
      <span class="detalle detalle-peso">
        <Clock :size="16" aria-hidden="true" />
        Peso: {{ entregable.peso }}
      </span>

      <span class="detalle detalle-fecha">
        <CalendarDays :size="16" aria-hidden="true" />
        Fecha límite: {{ fechaVisible }}
      </span>
    </div>

    <div class="tarjeta-conteo-hijos">
      {{ String(cantidadHijos ?? 0).padStart(2, '0') }} Subentregable(s)
    </div>

    <div
      v-if="entregable.competenciaId"
      class="tarjeta-competencia-vinculada detalle-competencia"
      :title="competenciaNombre || 'Competencia curricular'"
    >
      <Check :size="16" class="check-icono" aria-hidden="true" />
      <span>Competencias pedagógicas vinculadas (1)</span>
      <span class="competencia-nombre-extra"
        >: {{ competenciaNombre || 'Competencia vinculada' }}</span
      >
    </div>
  </article>
</template>

<style scoped>
.entregable-tarjeta {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 20px 24px;
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.04);
  min-width: 0;
}
.tarjeta-cabecera {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
}
.tarjeta-titulos {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
}
.tarjeta-nombre {
  font-size: 17px;
  font-weight: 700;
  color: #0f172a;
  margin: 0;
  overflow-wrap: anywhere;
}
.tarjeta-categoria {
  background-color: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 6px;
  padding: 2px 8px;
  font-size: 12px;
  font-weight: 500;
  color: #475569;
}
.descripcion {
  color: var(--color-texto-secundario);
  font-size: var(--texto-secundario);
  overflow-wrap: anywhere;
  white-space: pre-wrap;
  margin: 0;
}
.tarjeta-detalles {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 20px;
  font-size: 14px;
}
.detalle {
  display: flex;
  align-items: center;
  gap: 6px;
}
.detalle-peso {
  color: #1e40af;
  font-weight: 600;
}
.detalle-fecha {
  color: #64748b;
}
.tarjeta-conteo-hijos {
  font-size: 13px;
  color: #64748b;
  font-weight: 500;
}
.tarjeta-competencia-vinculada {
  display: flex;
  align-items: center;
  gap: 6px;
  color: #15803d;
  font-size: 13px;
  font-weight: 500;
  background-color: #f0fdf4;
  border: 1px solid #bbf7d0;
  border-radius: 6px;
  padding: 6px 12px;
  width: fit-content;
}
.check-icono {
  color: #15803d;
  stroke-width: 2.5;
}
.competencia-nombre-extra {
  color: #166534;
  font-weight: 400;
}
.acciones-tarjeta {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espacio-sm);
  align-items: center;
  margin-left: auto;
}
@media (max-width: 600px) {
  .entregable-tarjeta {
    padding: var(--espacio-lg);
  }
  .acciones-tarjeta {
    width: 100%;
    justify-content: flex-start;
  }
}
</style>
