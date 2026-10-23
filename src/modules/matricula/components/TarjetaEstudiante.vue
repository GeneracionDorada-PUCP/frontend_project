<script setup lang="ts">
interface Props {
  nombre: string;
  dni: string;
  grado?: string | null;
}

withDefaults(defineProps<Props>(), { grado: null });
</script>

<template>
  <dl class="tarjeta-estudiante">
    <div>
      <dt>Estudiante:</dt>
      <dd>{{ nombre }}</dd>
    </div>
    <div>
      <dt>DNI:</dt>
      <dd>{{ dni }}</dd>
    </div>
    <div v-if="grado">
      <dt>Grado:</dt>
      <dd>{{ grado }}</dd>
    </div>
  </dl>
</template>

<style scoped>
.tarjeta-estudiante {
  display: flex;
  flex-direction: column;
  gap: var(--espacio-sm);
  padding: var(--espacio-xl);
  margin: 0;
  font-size: var(--texto-subtitulo);
  background-color: var(--color-superficie);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio-modal);
  box-shadow: var(--sombra-tarjeta);
}

.tarjeta-estudiante div {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espacio-xs);
}

.tarjeta-estudiante dt {
  font-weight: 700;
}

.tarjeta-estudiante dd {
  margin: 0;
}
</style>
