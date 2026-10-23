<script setup lang="ts">
import BaseBadgeEstado from '@/shared/components/data/BaseBadgeEstado.vue';
import type { Entregable } from '../../types/Entregable';

defineProps<{ estado: Entregable['estado'] }>();
</script>

<template>
  <BaseBadgeEstado
    :estado="estado === 'HABILITADO' ? 'activo' : estado === 'BORRADOR' ? 'pendiente' : 'inactivo'"
    :etiqueta="
      estado === 'HABILITADO' ? 'Publicado' : estado === 'BORRADOR' ? 'Borrador' : 'Cerrado'
    "
  />
</template>
