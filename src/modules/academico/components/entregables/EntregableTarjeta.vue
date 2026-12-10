<script setup lang="ts">
import { computed } from 'vue';
import { CalendarDays, Check, Clock, Eye, FolderTree, Pencil, Trash2 } from '@lucide/vue';
import BaseBoton from '@/shared/components/forms/BaseBoton.vue';
import EntregableEstado from './EntregableEstado.vue';

import type { Entregable } from '../../types/Entregable';
import { idsCompetencias } from '../../utils/competenciasEntregable';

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
        :class="{ 'detalle-competencia--varias': idsCompetencias(entregable).length > 1 }"
        :title="competenciaNombre || 'Competencia curricular'"
      >
        <Check :size="13" class="check-icono" aria-hidden="true" />
        <span class="competencia-etiqueta">{{
          idsCompetencias(entregable).length > 1 ? 'Competencias vinculadas:' : 'Competencia vinculada:'
        }}</span>
        <span class="competencia-nombre-extra">{{ competenciaNombre || 'Vinculada' }}</span>
      </span>
    </div>
  </article>
</template>

<style scoped>
.entregable-tarjeta {
  display: flex;
  flex-direction: column;
  gap: var(--espaciado-sm);
  padding: var(--espaciado-md) var(--espaciado-lg);
  background: var(--color-superficie);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio-md);
  box-shadow: var(--sombra-sm);
  min-width: 0;
  transition: border-color var(--transicion-hover) ease, box-shadow var(--transicion-hover) ease;
}

.entregable-tarjeta:hover {
  border-color: var(--color-borde-campo);
  box-shadow: var(--sombra-md);
}

.entregable-tarjeta--hijo {
  background: var(--color-fondo);
  border: 1px solid var(--color-borde);
  border-left: 3px solid var(--color-primario);
  padding: var(--espaciado-sm) var(--espaciado-md);
  border-radius: var(--radio-md);
  box-shadow: none;
}

.entregable-tarjeta--hijo:hover {
  background: var(--color-superficie);
  border-left-color: var(--color-secundario);
}

.tarjeta-cabecera {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: var(--espaciado-sm);
}

.tarjeta-titulos {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: var(--espaciado-sm);
}

.tarjeta-nombre {
  font-size: var(--fuente-cuerpo);
  font-weight: var(--peso-fuerte);
  color: var(--color-texto);
  margin: 0;
  overflow-wrap: anywhere;
}

.entregable-tarjeta--hijo .tarjeta-nombre {
  font-size: var(--fuente-secundario);
  font-weight: var(--peso-enfasis);
  color: var(--color-texto);
}

.descripcion {
  color: var(--color-texto-secundario);
  font-size: var(--fuente-secundario);
  line-height: var(--interlineado-base);
  overflow-wrap: anywhere;
  white-space: pre-wrap;
  margin: 0;
}

.tarjeta-chips-fila {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--espaciado-sm);
  margin-top: 2px;
}

.detalle-chip {
  display: inline-flex;
  align-items: center;
  gap: var(--espaciado-xs);
  font-size: var(--fuente-pequeno);
  padding: var(--espaciado-xs) var(--espaciado-sm);
  border-radius: var(--radio-sm);
  line-height: 1.35;
}

.detalle-chip--peso {
  background-color: var(--color-primario-10);
  color: var(--color-primario);
  border: 1px solid var(--color-primario-15);
  font-weight: var(--peso-enfasis);
}

.detalle-chip--fecha {
  background-color: var(--color-superficie-neutra);
  color: var(--color-icono-utilitario);
  border: 1px solid var(--color-borde);
}

.detalle-chip--hijos {
  background-color: var(--color-info-10);
  color: var(--color-info);
  border: 1px solid var(--color-info-15);
  font-weight: var(--peso-enfasis);
}

.detalle-chip--competencia {
  background-color: var(--color-exito-10);
  color: var(--color-exito);
  border: 1px solid var(--color-exito-15);
  font-weight: var(--peso-medio);
}

.check-icono {
  color: var(--color-exito);
  stroke-width: 2.5;
  flex-shrink: 0;
}

.competencia-etiqueta {
  color: var(--color-exito);
  font-weight: var(--peso-enfasis);
}

.competencia-nombre-extra {
  color: var(--color-exito);
  font-weight: var(--peso-normal);
  max-width: 340px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.detalle-competencia--varias {
  align-items: flex-start;
}

.detalle-competencia--varias .competencia-etiqueta {
  flex-shrink: 0;
}

.detalle-competencia--varias .competencia-nombre-extra {
  max-width: none;
  white-space: normal;
}

.acciones-tarjeta {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espaciado-xs);
  align-items: center;
  margin-left: auto;
}

@media (max-width: 600px) {
  .entregable-tarjeta {
    padding: var(--espaciado-md);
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
