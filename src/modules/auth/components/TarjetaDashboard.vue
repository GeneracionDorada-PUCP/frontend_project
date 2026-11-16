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
.tarjeta-dashboard {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  width: 100%;
  padding: var(--espacio-xl);
  text-align: left;
  cursor: pointer;
  background-color: var(--color-superficie);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio);
  box-shadow: var(--sombra-tarjeta);
  transition:
    transform 0.15s ease,
    border-color 0.15s ease,
    box-shadow 0.15s ease;
}

.tarjeta-dashboard:hover {
  border-color: var(--color-primario);
  box-shadow:
    0 10px 15px -3px rgba(0, 0, 0, 0.1),
    0 4px 6px -4px rgba(0, 0, 0, 0.1);
  transform: translateY(-2px);
}

.tarjeta-dashboard:focus-visible {
  outline: 2px solid var(--color-primario);
  outline-offset: 2px;
}

.tarjeta-dashboard__icono-contenedor {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  margin-bottom: var(--espacio-md);
  background-color: var(--color-primario-suave);
  border-radius: var(--radio);
}

.tarjeta-dashboard__icono {
  width: var(--tamano-icono);
  height: var(--tamano-icono);
  color: var(--color-primario);
}

.tarjeta-dashboard__cuerpo {
  display: flex;
  flex-direction: column;
  gap: var(--espacio-xs);
}

.tarjeta-dashboard__titulo {
  display: block;
  font-size: var(--texto-subtitulo);
  font-weight: 600;
  line-height: 1.4;
  color: var(--color-texto);
}

.tarjeta-dashboard__descripcion {
  display: block;
  font-size: var(--texto-secundario);
  line-height: 1.5;
  color: var(--color-texto-secundario);
}
</style>
