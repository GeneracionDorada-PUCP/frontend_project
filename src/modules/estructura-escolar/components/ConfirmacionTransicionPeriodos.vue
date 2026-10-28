<script setup lang="ts">
import BaseBoton from '@/shared/components/forms/BaseBoton.vue';
defineProps<{ abierta: boolean; entidad: string; contexto: string; actual: string; destino: string; consecuencias: string[]; cargando?: boolean }>();
const emit = defineEmits<{ cancelar: []; confirmar: [] }>();
</script>
<template>
  <div v-if="abierta" class="transicion-modal" role="dialog" aria-modal="true" aria-labelledby="transicion-titulo">
    <div class="transicion-modal__contenido">
      <h2 id="transicion-titulo">Confirmar transición</h2>
      <dl><dt>Entidad</dt><dd>{{ entidad }}</dd><dt>Contexto</dt><dd>{{ contexto }}</dd><dt>Estado actual</dt><dd>{{ actual }}</dd><dt>Estado de destino</dt><dd>{{ destino }}</dd></dl>
      <p><strong>Consecuencias conocidas</strong></p><ul><li v-for="consecuencia in consecuencias" :key="consecuencia">{{ consecuencia }}</li></ul>
      <div class="transicion-modal__acciones"><BaseBoton variante="secundario" :deshabilitado="cargando" @click="emit('cancelar')">Cancelar</BaseBoton><BaseBoton :cargando="cargando" @click="emit('confirmar')">Confirmar</BaseBoton></div>
    </div>
  </div>
</template>
<style scoped>
.transicion-modal{position:fixed;inset:0;z-index:var(--z-modal);display:grid;place-items:center;padding:var(--espacio-xl);background:rgba(15,23,42,.45)}
.transicion-modal__contenido{width:min(520px,100%);padding:var(--espacio-xxl);background:var(--color-superficie);border-radius:var(--radio-modal);box-shadow:var(--sombra-modal)}
h2{margin-top:0}dl{display:grid;grid-template-columns:1fr 2fr;gap:var(--espacio-sm) var(--espacio-lg);margin:var(--espacio-lg) 0}dt{color:var(--color-texto-secundario)}dd{margin:0;font-weight:600}ul{padding-left:var(--espacio-xl)}.transicion-modal__acciones{display:flex;justify-content:flex-end;gap:var(--espacio-md);margin-top:var(--espacio-xl)}
</style>
