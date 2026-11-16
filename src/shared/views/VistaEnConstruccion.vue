<script setup lang="ts">
import { computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ArrowLeft } from '@lucide/vue';

import BaseAlerta from '@/shared/components/feedback/BaseAlerta.vue';
import BaseBoton from '@/shared/components/forms/BaseBoton.vue';
import type { MetaRuta } from '@/shared/router/tipos';

const route = useRoute();
const router = useRouter();

const meta = computed(() => route.meta as MetaRuta);
const titulo = computed(() => meta.value.titulo ?? 'Módulo');

function handleVolver(): void {
  router.push({ name: 'inicio' });
}
</script>

<template>
  <section class="vista-construccion">
    <header class="vista-construccion__encabezado">
      <h1 class="vista-construccion__titulo">{{ titulo }}</h1>
      <p class="vista-construccion__subtitulo">Sección institucional en proceso de desarrollo</p>
    </header>

    <BaseAlerta tipo="info" titulo="Módulo en construcción" class="vista-construccion__alerta">
      Esta funcionalidad se encuentra en desarrollo y estará disponible en las próximas entregas del
      sistema educativo.
    </BaseAlerta>

    <div class="vista-construccion__acciones">
      <BaseBoton variante="secundario" :icono="ArrowLeft" @click="handleVolver">
        Volver al inicio
      </BaseBoton>
    </div>
  </section>
</template>

<style scoped>
.vista-construccion {
  display: flex;
  flex-direction: column;
  gap: var(--espacio-xl);
  max-width: 900px;
}

.vista-construccion__encabezado {
  display: flex;
  flex-direction: column;
  gap: var(--espacio-xs);
}

.vista-construccion__titulo {
  font-size: var(--texto-titulo);
  font-weight: 700;
  line-height: 1.3;
  color: var(--color-texto);
}

.vista-construccion__subtitulo {
  font-size: var(--texto-subtitulo);
  font-weight: 400;
  color: var(--color-texto-secundario);
}

.vista-construccion__alerta {
  margin-top: var(--espacio-xs);
}

.vista-construccion__acciones {
  display: flex;
  margin-top: var(--espacio-sm);
}
</style>
