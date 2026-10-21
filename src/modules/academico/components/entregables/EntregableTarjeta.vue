
<script setup lang="ts">
import { computed } from 'vue';
import { CalendarDays, Scale } from '@lucide/vue';

import type { Entregable } from '../../types/Entregable';


import { Eye } from '@lucide/vue';

const emit = defineEmits<{
  verDetalle: [entregable: Entregable];
}>();

function handleVerDetalle(): void {
  emit('verDetalle', props.entregable);
}


interface Props {
  entregable: Entregable;
}

const props = defineProps<Props>();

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
      <h3>{{ entregable.nombre }}</h3>

      <span class="estado">
        {{ entregable.estado === 'PUBLICADO' ? 'Publicado' : entregable.estado }}
      </span>
    </div>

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
    </div>
        
    <button
        type="button"
        class="boton-detalle"
        @click="handleVerDetalle"
    >
    <Eye :size="17" aria-hidden="true" />
    Ver detalle
    </button>


  </article>
</template>

<style scoped>
.boton-detalle {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  margin-top: 1rem;
  padding: 0.65rem 1rem;
  border: 1px solid var(--color-borde, #dce4ef);
  border-radius: 0.375rem;
  background: var(--color-superficie, #fff);
  color: var(--color-primario, #2344b4);
  font: inherit;
  cursor: pointer;
}

.entregable-tarjeta {
  padding: 1.25rem;
  background: var(--color-superficie, #fff);
  border: 1px solid var(--color-borde, #dce4ef);
  border-radius: 0.625rem;
}

.tarjeta-encabezado {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 1rem;
}

.tarjeta-encabezado h3 {
  margin: 0;
  font-size: 1.125rem;
}

.estado {
  padding: 0.3rem 0.65rem;
  border-radius: 1rem;
  background: #dcfce7;
  color: #166534;
  font-size: 0.75rem;
  font-weight: 600;
}

.descripcion {
  margin: 0.75rem 0;
  color: var(--color-texto-secundario, #64748b);
  line-height: 1.5;
}

.tarjeta-detalles {
  display: flex;
  flex-wrap: wrap;
  gap: 1.25rem;
  font-size: 0.875rem;
}

.detalle {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
}
</style>
