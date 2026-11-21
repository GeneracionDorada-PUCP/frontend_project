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
  gap: var(--espaciado-sm);
  padding: var(--espaciado-2xl);
  margin: 0;
  font-size: var(--fuente-titulo-3);
  background-color: var(--color-superficie);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio-md);
  box-shadow: var(--sombra-sm);
}

.tarjeta-estudiante div {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espaciado-xs);
}

.tarjeta-estudiante dt {
  font-weight: var(--peso-enfasis);
  color: var(--color-texto);
}

.tarjeta-estudiante dd {
  margin: 0;
  color: var(--color-texto);
}
</style>
