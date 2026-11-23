<script setup lang="ts">
import { computed } from 'vue';
import { Clock, UserCheck, Users, UserX } from '@lucide/vue';

import BaseCardKPI from '@/shared/components/data/BaseCardKPI.vue';
import type { TotalesAsistencia } from '@/modules/asistencia/types/Asistencia';

interface Props {
  totales: TotalesAsistencia;
}

const props = defineProps<Props>();

// Los porcentajes ya vienen con un decimal como máximo, así que `12.5` y `75` se muestran tal cual.
const tarjetas = computed(() => [
  {
    clave: 'total',
    etiqueta: 'Total alumnos',
    cantidad: props.totales.alumnos,
    porcentaje: props.totales.alumnos > 0 ? 100 : 0,
    icono: Users,
  },
  {
    clave: 'presentes',
    etiqueta: 'Presentes',
    cantidad: props.totales.presentes,
    porcentaje: props.totales.porcentajePresentes,
    icono: UserCheck,
  },
  {
    clave: 'tardanzas',
    etiqueta: 'Tardanzas',
    cantidad: props.totales.tardanzas,
    porcentaje: props.totales.porcentajeTardanzas,
    icono: Clock,
  },
  {
    clave: 'inasistencias',
    etiqueta: 'Inasistencias',
    cantidad: props.totales.ausentes,
    porcentaje: props.totales.porcentajeAusentes,
    icono: UserX,
  },
]);
</script>

<template>
  <div class="tarjetas-resumen" aria-label="Resumen de asistencia">
    <BaseCardKPI
      v-for="tarjeta in tarjetas"
      :key="tarjeta.clave"
      class="tarjetas-resumen__tarjeta"
      :class="`tarjetas-resumen__tarjeta--${tarjeta.clave}`"
      :etiqueta="tarjeta.etiqueta"
      :valor="tarjeta.cantidad"
      :pie="`${tarjeta.porcentaje}%`"
      :icono="tarjeta.icono"
      :tono-icono="
        tarjeta.clave === 'tardanzas'
          ? 'advertencia'
          : tarjeta.clave === 'inasistencias'
            ? 'error'
            : 'primario'
      "
    />
  </div>
</template>

<style scoped>
.tarjetas-resumen {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: var(--espacio-lg);
  padding: 0;
  margin: 0 0 var(--espacio-xl);
  list-style: none;
}

.tarjetas-resumen__tarjeta {
  --tarjeta-color: var(--color-texto-secundario);
  --tarjeta-texto: var(--color-texto);
  --tarjeta-fondo: var(--color-superficie-neutra);

  display: grid;
  grid-template-areas:
    'icono etiqueta porcentaje'
    'icono cantidad porcentaje';
  grid-template-columns: auto 1fr auto;
  column-gap: var(--espacio-md);
  align-items: center;
  padding: var(--espacio-lg);
  background-color: var(--color-superficie);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio);
  box-shadow: var(--sombra-tarjeta);
}

.tarjetas-resumen__tarjeta--presentes {
  --tarjeta-color: var(--color-exito);
  --tarjeta-texto: var(--color-exito-texto);
  --tarjeta-fondo: var(--color-exito-15);
}

.tarjetas-resumen__tarjeta--tardanzas {
  --tarjeta-color: var(--color-advertencia);
  --tarjeta-texto: var(--color-advertencia-texto);
  --tarjeta-fondo: var(--color-advertencia-15);
}

.tarjetas-resumen__tarjeta--inasistencias {
  --tarjeta-color: var(--color-error);
  --tarjeta-texto: var(--color-error);
  --tarjeta-fondo: var(--color-error-15);
}

.tarjetas-resumen__icono {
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

.tarjetas-resumen__icono svg {
  width: var(--tamano-icono);
  height: var(--tamano-icono);
}

.tarjetas-resumen__etiqueta {
  grid-area: etiqueta;
  font-size: var(--texto-secundario);
  color: var(--color-texto-secundario);
}

.tarjetas-resumen__cantidad {
  grid-area: cantidad;
  font-size: var(--texto-seccion);
  font-weight: 700;
  line-height: 1.2;
  color: var(--color-texto);
}

.tarjetas-resumen__porcentaje {
  grid-area: porcentaje;
  align-self: start;
  font-size: var(--texto-pequeno);
  font-weight: 500;
  color: var(--tarjeta-texto);
}

@media (max-width: 899px) {
  .tarjetas-resumen {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
