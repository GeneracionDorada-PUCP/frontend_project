<script setup lang="ts">
interface Props {
  titulo: string;
  subtitulo?: string | null;
}

withDefaults(defineProps<Props>(), {
  subtitulo: undefined,
});
</script>

<template>
  <header class="page-header">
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
  gap: var(--espaciado-sm);
}

.page-header__fila {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espaciado-lg);
  align-items: center;
  justify-content: space-between;
}

.page-header__textos {
  display: flex;
  flex-direction: column;
  gap: var(--espaciado-xs);
  min-width: 0;
}

.page-header__titulo-fila {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espaciado-md);
  align-items: center;
}

.page-header__titulo {
  margin: 0;
  font-size: var(--fuente-titulo-1);
  font-weight: var(--peso-fuerte);
  line-height: var(--interlineado-base);
  color: var(--color-texto);
}

.page-header__subtitulo {
  margin: 0;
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
