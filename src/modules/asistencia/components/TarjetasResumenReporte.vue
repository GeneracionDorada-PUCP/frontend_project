<script setup lang="ts">
import { computed } from 'vue';
import { CircleCheck, Clock, UserX } from '@lucide/vue';

import BaseCardKPI from '@/shared/components/data/BaseCardKPI.vue';
import type { ResumenSeccion } from '@/modules/asistencia/types/Asistencia';

interface Props {
  resumen: ResumenSeccion;
}

const props = defineProps<Props>();

// El porcentaje ya llega con un decimal como máximo; sin incidencias no hay base y se muestra un guion.
const tarjetas = computed(() => {
  const { resumen } = props;
  return [
    {
      clave: 'inasistencias',
      etiqueta: 'Total inasistencias',
      valor: String(resumen.totalInasistencias),
      detalle: `${resumen.inasistenciasSinJustificar} sin justificar`,
      icono: UserX,
    },
    {
      clave: 'tardanzas',
      etiqueta: 'Total tardanzas',
      valor: String(resumen.totalTardanzas),
      detalle: `${resumen.tardanzasSinJustificar} sin justificar`,
      icono: Clock,
    },
    {
      clave: 'justificadas',
      etiqueta: '% justificadas',
      valor: resumen.porcentajeJustificadas === null ? '—' : `${resumen.porcentajeJustificadas}%`,
      detalle: `${resumen.justificadas} de ${resumen.incidencias} registros`,
      icono: CircleCheck,
    },
  ];
});
</script>

<template>
  <div class="tarjetas-reporte" aria-label="Resumen del reporte">
    <BaseCardKPI
      v-for="tarjeta in tarjetas"
      :key="tarjeta.clave"
      class="tarjetas-reporte__tarjeta"
      :class="`tarjetas-reporte__tarjeta--${tarjeta.clave}`"
      :etiqueta="tarjeta.etiqueta"
      :valor="tarjeta.valor"
      :pie="tarjeta.detalle"
      :icono="tarjeta.icono"
      :tono-icono="
        tarjeta.clave === 'inasistencias'
          ? 'error'
          : tarjeta.clave === 'tardanzas'
            ? 'advertencia'
            : 'primario'
      "
    />
  </div>
</template>

<style scoped>
.tarjetas-reporte {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: var(--espacio-lg);
  padding: 0;
  margin: 0 0 var(--espacio-xl);
  list-style: none;
}

.tarjetas-reporte__tarjeta {
  --tarjeta-color: var(--color-texto-secundario);
  --tarjeta-fondo: var(--color-superficie-neutra);

  display: grid;
  grid-template-areas:
    'icono etiqueta'
    'icono valor'
    'icono detalle';
  grid-template-columns: auto 1fr;
  column-gap: var(--espacio-md);
  align-items: center;
  padding: var(--espacio-lg);
  background-color: var(--color-superficie);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio);
  box-shadow: var(--sombra-tarjeta);
}

.tarjetas-reporte__tarjeta--inasistencias {
  --tarjeta-color: var(--color-error);
  --tarjeta-fondo: var(--color-error-15);
}

.tarjetas-reporte__tarjeta--tardanzas {
  --tarjeta-color: var(--color-advertencia);
  --tarjeta-fondo: var(--color-advertencia-15);
}

.tarjetas-reporte__tarjeta--justificadas {
  --tarjeta-color: var(--color-exito);
  --tarjeta-fondo: var(--color-exito-15);
}

.tarjetas-reporte__icono {
  display: flex;
  grid-area: icono;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  color: var(--tarjeta-color);
  background-color: var(--tarjeta-fondo);
  border-radius: var(--radio);
}

.tarjetas-reporte__icono svg {
  width: var(--tamano-icono);
  height: var(--tamano-icono);
}

.tarjetas-reporte__etiqueta {
  grid-area: etiqueta;
  font-size: var(--texto-secundario);
  color: var(--color-texto-secundario);
}

.tarjetas-reporte__valor {
  grid-area: valor;
  font-size: var(--texto-seccion);
  font-weight: 700;
  line-height: 1.2;
  color: var(--color-texto);
}

.tarjetas-reporte__detalle {
  grid-area: detalle;
  font-size: var(--texto-pequeno);
  color: var(--color-texto-secundario);
}

@media (max-width: 899px) {
  .tarjetas-reporte {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
