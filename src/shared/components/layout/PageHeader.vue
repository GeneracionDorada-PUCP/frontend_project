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
  margin-bottom: var(--espaciado-2xl);
}

.page-header__migas {
  margin-bottom: var(--espaciado-sm);
}

.page-header__lista {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espaciado-xs);
  align-items: center;
  padding: 0;
  margin: 0;
  font-size: var(--fuente-secundario);
  color: var(--color-texto-secundario);
  list-style: none;
}

.page-header__miga {
  display: flex;
  gap: var(--espaciado-xs);
  align-items: center;
}

.page-header__miga [aria-current='page'] {
  font-weight: var(--peso-enfasis);
  color: var(--color-texto);
}

.page-header__enlace {
  color: var(--color-primario);
  text-decoration: none;
}

.page-header__enlace:hover {
  text-decoration: underline;
}

.page-header__enlace:focus-visible {
  outline: none;
  border-radius: var(--radio-xs);
  box-shadow: var(--anillo-foco);
}

.page-header__separador {
  width: var(--icono-sm);
  height: var(--icono-sm);
  color: var(--color-deshabilitado-texto);
}

.page-header__fila {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espaciado-lg);
  align-items: center;
  justify-content: space-between;
}

.page-header__textos {
  min-width: 0;
}

.page-header__titulo-fila {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espaciado-md);
  align-items: center;
}

.page-header__titulo {
  margin: var(--espaciado-lg) 0;
  font-size: var(--fuente-titulo-1);
  font-weight: var(--peso-fuerte);
  line-height: var(--interlineado-base);
  color: var(--color-texto);
}

.page-header__subtitulo {
  margin-top: -6px;
  margin-bottom: var(--espaciado-md);
  font-size: var(--fuente-titulo-3);
  font-weight: var(--peso-enfasis);
  line-height: var(--interlineado-base);
  color: var(--color-texto-secundario);
}

.page-header__acciones {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espaciado-sm);
  align-items: center;
}
</style>
