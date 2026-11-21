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
/* 5.3.1 Tarjeta base de sección */
.tarjeta-seccion {
  display: flex;
  flex-direction: column;
  gap: var(--espaciado-lg);
  padding: var(--espaciado-2xl);
  background-color: var(--color-superficie);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio-md);
  box-shadow: var(--sombra-sm);
}

.tarjeta-seccion__encabezado {
  display: flex;
  gap: var(--espaciado-md);
  align-items: flex-start;
}

.tarjeta-seccion__paso {
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: var(--alto-control-sm);
  height: var(--alto-control-sm);
  font-size: var(--fuente-secundario);
  font-weight: var(--peso-enfasis);
  color: var(--color-texto-inverso);
  background-color: var(--color-primario);
  border-radius: var(--radio-circulo);
}

.tarjeta-seccion__textos {
  flex: 1;
  min-width: 0;
}

.tarjeta-seccion__titulo {
  font-size: var(--fuente-titulo-3);
  font-weight: var(--peso-enfasis);
  color: var(--color-texto);
}

.tarjeta-seccion__descripcion {
  margin-top: var(--espaciado-xs);
  font-size: var(--fuente-secundario);
  color: var(--color-texto-secundario);
}

.tarjeta-seccion__acciones {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espaciado-sm);
}

.tarjeta-seccion__cuerpo {
  display: flex;
  flex-direction: column;
  gap: var(--espaciado-lg);
}
</style>
