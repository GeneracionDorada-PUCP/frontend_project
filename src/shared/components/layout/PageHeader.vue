<script setup lang="ts">
import { ChevronRight } from '@lucide/vue';

import type { MigaPan } from './tipos';

interface Props {
  titulo: string;
  subtitulo?: string;
  /** Ruta de navegación `Inicio > Módulo > Pantalla`; el último tramo es la pantalla actual. */
  migas?: MigaPan[];
}

withDefaults(defineProps<Props>(), {
  subtitulo: undefined,
  migas: () => [],
});
</script>

<template>
  <header class="page-header">
    <nav v-if="migas.length" class="page-header__migas" aria-label="Ruta de navegación">
      <ol class="page-header__lista">
        <li v-for="(miga, indice) in migas" :key="indice" class="page-header__miga">
          <span v-if="indice === migas.length - 1" aria-current="page">{{ miga.etiqueta }}</span>
          <RouterLink v-else-if="miga.destino" class="page-header__enlace" :to="miga.destino">
            {{ miga.etiqueta }}
          </RouterLink>
          <span v-else>{{ miga.etiqueta }}</span>
          <ChevronRight
            v-if="indice < migas.length - 1"
            class="page-header__separador"
            aria-hidden="true"
          />
        </li>
      </ol>
    </nav>

    <div class="page-header__fila">
      <div class="page-header__textos">
        <div class="page-header__titulo-fila">
          <h1 class="page-header__titulo">{{ titulo }}</h1>
          <slot name="badge" />
        </div>
        <p v-if="subtitulo" class="page-header__subtitulo">{{ subtitulo }}</p>
      </div>

      <div v-if="$slots.acciones" class="page-header__acciones">
        <slot name="acciones" />
      </div>
    </div>
  </header>
</template>

<style scoped>
.page-header {
  display: flex;
  flex-direction: column;
  gap: var(--espacio-sm);
  margin-bottom: var(--espacio-xxl);
}

.page-header__lista {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espacio-xs);
  align-items: center;
  padding: 0;
  margin: 0;
  font-size: var(--texto-secundario);
  color: var(--color-texto-secundario);
  list-style: none;
}

.page-header__miga {
  display: flex;
  gap: var(--espacio-xs);
  align-items: center;
}

.page-header__enlace {
  color: inherit;
  text-decoration: none;
}

.page-header__enlace:hover {
  color: var(--color-primario);
  text-decoration: underline;
}

.page-header__enlace:focus-visible {
  outline: 2px solid var(--color-primario);
  outline-offset: 2px;
}

.page-header__separador {
  width: 16px;
  height: 16px;
}

.page-header__fila {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espacio-lg);
  align-items: flex-start;
  justify-content: space-between;
}

.page-header__textos {
  min-width: 0;
}

.page-header__titulo-fila {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espacio-md);
  align-items: center;
}

.page-header__titulo {
  font-size: var(--texto-titulo);
  font-weight: 700;
  line-height: 1.3;
  color: var(--color-texto);
}

.page-header__subtitulo {
  margin-top: var(--espacio-xs);
  font-size: var(--texto-subtitulo);
  color: var(--color-texto-secundario);
}

.page-header__acciones {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espacio-sm);
  align-items: center;
}
</style>
