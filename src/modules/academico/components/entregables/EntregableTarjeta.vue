<script setup lang="ts">
import { computed } from 'vue';
import { CalendarDays, Check, Clock, Eye, FolderTree, Pencil, Trash2 } from '@lucide/vue';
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
  nivel?: number;
}

const props = withDefaults(defineProps<Props>(), {
  gestionable: true,
  esHoja: true,
  publicable: false,
  competenciaNombre: null,
  cantidadHijos: 0,
  nivel: 1,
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
  <article
    class="entregable-tarjeta"
    :class="{ 'entregable-tarjeta--hijo': nivel > 1 }"
  >
    <div class="tarjeta-cabecera">
      <div class="tarjeta-titulos">
        <h3 class="tarjeta-nombre">{{ entregable.nombre }}</h3>
        <EntregableEstado :estado="entregable.estado" />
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

    <!-- Fila unificada de metadatos tipo chip/pill -->
    <div class="tarjeta-chips-fila">
      <span class="detalle-chip detalle-chip--peso">
        <Clock :size="13" aria-hidden="true" />
        <span>Peso: {{ entregable.peso }}</span>
      </span>

      <span class="detalle-chip detalle-chip--fecha">
        <CalendarDays :size="13" aria-hidden="true" />
        <span>Fecha límite: {{ fechaVisible }}</span>
      </span>

      <span
        v-if="cantidadHijos && cantidadHijos > 0"
        class="detalle-chip detalle-chip--hijos tarjeta-conteo-hijos"
      >
        <FolderTree :size="13" aria-hidden="true" />
        <span>{{ String(cantidadHijos).padStart(2, '0') }} Subentregable(s)</span>
      </span>

      <span
        v-if="entregable.competenciaId"
        class="detalle-chip detalle-chip--competencia detalle-competencia"
        :title="competenciaNombre || 'Competencia curricular'"
      >
        <Check :size="13" class="check-icono" aria-hidden="true" />
        <span class="competencia-etiqueta">Competencia vinculada:</span>
        <span class="competencia-nombre-extra">{{ competenciaNombre || 'Vinculada' }}</span>
      </span>
    </div>
  </article>
</template>

<style scoped>
.entregable-tarjeta {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 14px 18px;
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 10px;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.03);
  min-width: 0;
  transition: border-color 0.15s ease, box-shadow 0.15s ease;
}

.entregable-tarjeta:hover {
  border-color: #cbd5e1;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.05);
}

.entregable-tarjeta--hijo {
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-left: 3px solid #3b82f6;
  padding: 11px 15px;
  border-radius: 8px;
  box-shadow: none;
}

.entregable-tarjeta--hijo:hover {
  background: #ffffff;
  border-left-color: #2563eb;
}

.tarjeta-cabecera {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
}

.tarjeta-titulos {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.tarjeta-nombre {
  font-size: 15px;
  font-weight: 700;
  color: #0f172a;
  margin: 0;
  overflow-wrap: anywhere;
}

.entregable-tarjeta--hijo .tarjeta-nombre {
  font-size: 14px;
  font-weight: 600;
  color: #1e293b;
}

.descripcion {
  color: #64748b;
  font-size: 13px;
  line-height: 1.45;
  overflow-wrap: anywhere;
  white-space: pre-wrap;
  margin: 0;
}

.tarjeta-chips-fila {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-top: 2px;
}

.detalle-chip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 12px;
  padding: 3px 9px;
  border-radius: 6px;
  line-height: 1.35;
}

.detalle-chip--peso {
  background-color: #eff6ff;
  color: #1d4ed8;
  border: 1px solid #dbeafe;
  font-weight: 600;
}

.detalle-chip--fecha {
  background-color: #f1f5f9;
  color: #475569;
  border: 1px solid #e2e8f0;
}

.detalle-chip--hijos {
  background-color: #f0f9ff;
  color: #0369a1;
  border: 1px solid #bae6fd;
  font-weight: 600;
}

.detalle-chip--competencia {
  background-color: #f0fdf4;
  color: #15803d;
  border: 1px solid #bbf7d0;
  font-weight: 500;
}

.check-icono {
  color: #15803d;
  stroke-width: 2.5;
  flex-shrink: 0;
}

.competencia-etiqueta {
  color: #15803d;
  font-weight: 600;
}

.competencia-nombre-extra {
  color: #166534;
  font-weight: 400;
  max-width: 340px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.acciones-tarjeta {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espacio-xs, 6px);
  align-items: center;
  margin-left: auto;
}

@media (max-width: 600px) {
  .entregable-tarjeta {
    padding: 12px;
  }
  .acciones-tarjeta {
    width: 100%;
    justify-content: flex-start;
  }
  .competencia-nombre-extra {
    max-width: 100%;
  }
}
</style>
