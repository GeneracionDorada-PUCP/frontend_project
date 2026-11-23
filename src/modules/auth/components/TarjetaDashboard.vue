<script setup lang="ts">
import type { Component } from 'vue';

interface Props {
  titulo: string;
  descripcion: string;
  icono: Component;
}

defineProps<Props>();

const emit = defineEmits<{ click: [] }>();

function handleClick(): void {
  emit('click');
}
</script>

<template>
  <button type="button" class="tarjeta-dashboard" @click="handleClick">
    <div class="tarjeta-dashboard__icono-contenedor">
      <component :is="icono" class="tarjeta-dashboard__icono" aria-hidden="true" />
    </div>
    <div class="tarjeta-dashboard__cuerpo">
      <span class="tarjeta-dashboard__titulo">{{ titulo }}</span>
      <span class="tarjeta-dashboard__descripcion">{{ descripcion }}</span>
    </div>
  </button>
</template>

<style scoped>
/* 5.3.2 Tarjeta de acceso rápido (Dashboard) */
.tarjeta-dashboard {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  width: 100%;
  padding: var(--espaciado-2xl);
  text-align: left;
  cursor: pointer;
  background-color: var(--color-superficie);
  border: none;
  border-radius: var(--radio-md);
  box-shadow: var(--sombra-sm);
  transition:
    transform var(--transicion-elevacion, 200ms ease-out),
    box-shadow var(--transicion-elevacion, 200ms ease-out);
}

.tarjeta-dashboard:hover {
  box-shadow: var(--sombra-md);
  transform: translateY(var(--desplazamiento-elevacion, -2px));
}

.tarjeta-dashboard:hover .tarjeta-dashboard__icono-contenedor {
  background-color: var(--color-primario);
}

.tarjeta-dashboard:hover .tarjeta-dashboard__icono {
  color: var(--color-texto-inverso);
}

.tarjeta-dashboard:focus-visible {
  outline: var(--contorno-foco);
  outline-offset: 2px;
}

.tarjeta-dashboard__icono-contenedor {
  display: flex;
  align-items: center;
  justify-content: center;
  width: var(--icono-xl);
  height: var(--icono-xl);
  margin-bottom: var(--espaciado-md);
  background-color: var(--color-primario-10);
  border-radius: var(--radio-md);
}

.tarjeta-dashboard__icono {
  width: var(--icono-lg);
  height: var(--icono-lg);
  color: var(--color-primario);
}

.tarjeta-dashboard__cuerpo {
  display: flex;
  flex-direction: column;
  gap: var(--espaciado-xs);
}

.tarjeta-dashboard__titulo {
  display: block;
  font-size: var(--fuente-titulo-3);
  font-weight: var(--peso-enfasis);
  line-height: var(--interlineado-base);
  color: var(--color-texto);
}

.tarjeta-dashboard__descripcion {
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  overflow: hidden;
  font-size: var(--fuente-secundario);
  line-height: var(--interlineado-base);
  color: var(--color-texto-secundario);
}
</style>
