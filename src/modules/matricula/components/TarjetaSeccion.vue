<script setup lang="ts">
interface Props {
  titulo: string;
  descripcion?: string;
  /** Número del paso cuando la tarjeta forma parte de un formulario por pasos. */
  paso?: number;
}

withDefaults(defineProps<Props>(), { descripcion: undefined, paso: undefined });
</script>

<template>
  <section class="tarjeta-seccion">
    <header class="tarjeta-seccion__encabezado">
      <span v-if="paso" class="tarjeta-seccion__paso" aria-hidden="true">{{ paso }}</span>
      <div class="tarjeta-seccion__textos">
        <h2 class="tarjeta-seccion__titulo">{{ titulo }}</h2>
        <p v-if="descripcion" class="tarjeta-seccion__descripcion">{{ descripcion }}</p>
      </div>
      <div class="tarjeta-seccion__acciones"><slot name="acciones" /></div>
    </header>
    <div class="tarjeta-seccion__cuerpo"><slot /></div>
  </section>
</template>

<style scoped>
.tarjeta-seccion {
  display: flex;
  flex-direction: column;
  gap: var(--espacio-lg);
  padding: var(--espacio-xl);
  background-color: var(--color-superficie);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio-modal);
  box-shadow: var(--sombra-tarjeta);
}

.tarjeta-seccion__encabezado {
  display: flex;
  gap: var(--espacio-md);
  align-items: flex-start;
}

.tarjeta-seccion__paso {
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  font-size: var(--texto-secundario);
  font-weight: 700;
  color: var(--color-texto-inverso);
  background-color: var(--color-primario);
  border-radius: 50%;
}

.tarjeta-seccion__textos {
  flex: 1;
  min-width: 0;
}

.tarjeta-seccion__titulo {
  font-size: var(--texto-subtitulo);
  font-weight: 500;
  color: var(--color-texto);
}

.tarjeta-seccion__descripcion {
  margin-top: var(--espacio-xs);
  font-size: var(--texto-secundario);
  color: var(--color-texto-secundario);
}

.tarjeta-seccion__acciones {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espacio-sm);
}

.tarjeta-seccion__cuerpo {
  display: flex;
  flex-direction: column;
  gap: var(--espacio-lg);
}
</style>
