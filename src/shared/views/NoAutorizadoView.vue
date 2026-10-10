<script setup lang="ts">
import { useRouter } from 'vue-router';

import BaseBoton from '@/shared/components/forms/BaseBoton.vue';

const router = useRouter();

function handleVolver(): void {
  router.push('/');
}
</script>

<template>
  <main class="estado-pantalla">
    <div class="estado-pantalla__tarjeta">
      <h1 class="estado-pantalla__titulo">No tiene permisos</h1>
      <p class="estado-pantalla__mensaje">Su cuenta no tiene acceso a esta sección.</p>
      <BaseBoton @click="handleVolver">Volver al inicio</BaseBoton>
    </div>
  </main>
</template>

<style scoped>
.estado-pantalla {
  display: flex;
  min-height: 100vh;
  align-items: center;
  justify-content: center;
  padding: var(--espacio-lg);
  background-color: var(--color-fondo);
}

.estado-pantalla__tarjeta {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--espacio-md);
  width: 100%;
  max-width: 440px;
  padding: var(--espacio-xl);
  text-align: center;
  background-color: var(--color-superficie);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.08);
}

.estado-pantalla__titulo {
  font-size: var(--texto-titulo);
  color: var(--color-texto);
}

.estado-pantalla__mensaje {
  font-size: var(--texto-normal);
  color: var(--color-texto-secundario);
}
</style>
