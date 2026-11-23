<script setup lang="ts">
import { BookOpen, CalendarDays, GraduationCap, Users } from '@lucide/vue';

defineProps<{
  nombre: string;
  grado: string;
  seccion: string;
  anio: number;
  area?: string;
  estudiantes?: number;
  aforo?: number;
}>();
</script>

<template>
  <article class="curso-academico">
    <div class="curso-academico__contenido">
      <div class="curso-academico__cabecera">
        <span class="curso-academico__icono"><BookOpen :size="22" aria-hidden="true" /></span>
        <p class="curso-academico__area">{{ area || 'Curso asignado' }}</p>
      </div>
      <h2>{{ nombre }}</h2>
      <p class="curso-academico__seccion">
        <GraduationCap :size="18" aria-hidden="true" /> {{ grado }} · Sección {{ seccion }}
      </p>
      <div class="curso-academico__datos">
        <span><CalendarDays :size="16" aria-hidden="true" /> Año escolar {{ anio }}</span>
        <span v-if="estudiantes !== undefined"
          ><Users :size="16" aria-hidden="true" /> {{ estudiantes }} estudiantes</span
        >
        <span v-else-if="aforo !== undefined"
          ><Users :size="16" aria-hidden="true" /> Aforo: {{ aforo }}</span
        >
      </div>
      <p v-if="$slots.default" class="curso-academico__ayuda"><slot /></p>
    </div>
    <footer class="curso-academico__acciones"><slot name="acciones" /></footer>
  </article>
</template>

<style scoped>
.curso-academico {
  display: flex;
  flex-direction: column;
  min-width: 0;
  overflow: hidden;
  border: none;
  border-top: var(--espacio-xs) solid var(--color-primario);
  border-radius: var(--radio-md);
  background: var(--color-superficie);
  box-shadow: var(--sombra-sm);
  transition:
    transform var(--transicion-elevacion, 200ms ease-out),
    box-shadow var(--transicion-elevacion, 200ms ease-out);
}
.curso-academico:hover,
.curso-academico:focus-within {
  box-shadow: var(--sombra-md);
  transform: translateY(var(--desplazamiento-elevacion, -2px));
}
.curso-academico__contenido {
  display: grid;
  gap: var(--espacio-lg);
  padding: var(--espacio-xxl);
  flex: 1;
}
.curso-academico__cabecera {
  display: flex;
  align-items: center;
  gap: var(--espacio-md);
}
.curso-academico__icono {
  display: grid;
  place-items: center;
  width: var(--alto-control);
  height: var(--alto-control);
  flex-shrink: 0;
  background: var(--color-primario-10);
  border-radius: var(--radio-md);
  color: var(--color-primario);
}
.curso-academico__area {
  font-size: var(--fuente-pequeno);
  font-weight: var(--peso-fuerte);
  color: var(--color-primario);
  overflow-wrap: anywhere;
}
.curso-academico h2 {
  font-size: var(--fuente-titulo-3);
  line-height: 1.4;
  overflow-wrap: anywhere;
}
.curso-academico__seccion,
.curso-academico__datos span {
  display: flex;
  align-items: center;
  gap: var(--espacio-sm);
}
.curso-academico__seccion svg,
.curso-academico__datos svg {
  flex-shrink: 0;
}
.curso-academico__seccion,
.curso-academico__datos,
.curso-academico__ayuda {
  color: var(--color-texto-secundario);
  font-size: var(--fuente-secundario);
}
.curso-academico__datos {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espacio-md);
}
.curso-academico__acciones {
  display: flex;
  justify-content: flex-end;
  padding: var(--espacio-lg) var(--espacio-xxl);
  border-top: 1px solid var(--color-borde-suave);
  background: var(--color-superficie);
}
@media (max-width: 600px) {
  .curso-academico__contenido {
    padding: var(--espacio-lg);
  }
  .curso-academico__acciones {
    padding: var(--espacio-lg);
  }
  .curso-academico__acciones :deep(button) {
    width: 100%;
  }
}
</style>
