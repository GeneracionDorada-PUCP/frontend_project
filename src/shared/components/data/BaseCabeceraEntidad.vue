<script setup lang="ts">
import { type Component } from 'vue';

import BaseAvatar from './BaseAvatar.vue';
import BaseBadgeEstado from './BaseBadgeEstado.vue';
import type { EstadoBadge } from './estados';

export interface MetadatoEntidadItem {
  icono?: Component;
  texto: string;
}

interface Props {
  nombre: string;
  avatarUrl?: string;
  iniciales?: string;
  estado?: EstadoBadge;
  estadoEtiqueta?: string;
  metadatos?: MetadatoEntidadItem[];
}

withDefaults(defineProps<Props>(), {
  avatarUrl: undefined,
  iniciales: undefined,
  estado: undefined,
  estadoEtiqueta: undefined,
  metadatos: () => [],
});
</script>

<template>
  <div class="base-cabecera-entidad">
    <!-- Zona superior tintada de 80 px -->
    <div class="base-cabecera-entidad__banda">
      <div class="base-cabecera-entidad__avatar-posicion">
        <slot name="avatar">
          <BaseAvatar
            tamano="xl"
            :nombre="nombre"
            :iniciales="iniciales"
            :src="avatarUrl"
            class="base-cabecera-entidad__avatar"
          />
        </slot>
      </div>
    </div>

    <!-- Cuerpo de la cabecera (padding 24 px) -->
    <div class="base-cabecera-entidad__cuerpo">
      <div class="base-cabecera-entidad__fila-principal">
        <div class="base-cabecera-entidad__titulos-grupo">
          <slot name="nombre">
            <h2 class="base-cabecera-entidad__nombre">{{ nombre }}</h2>
          </slot>

          <slot name="estado">
            <BaseBadgeEstado
              v-if="estado"
              :estado="estado"
              :etiqueta="estadoEtiqueta"
              class="base-cabecera-entidad__estado"
            />
          </slot>
        </div>

        <div v-if="$slots.acciones" class="base-cabecera-entidad__acciones">
          <slot name="acciones" />
        </div>
      </div>

      <!-- Fila de metadatos (hasta 4 elementos en línea) -->
      <slot name="metadatos">
        <div v-if="metadatos.length > 0" class="base-cabecera-entidad__metadatos">
          <div
            v-for="(meta, idx) in metadatos.slice(0, 4)"
            :key="idx"
            class="base-cabecera-entidad__meta-item"
          >
            <component
              :is="meta.icono"
              v-if="meta.icono"
              class="base-cabecera-entidad__meta-icono"
              aria-hidden="true"
            />
            <span class="base-cabecera-entidad__meta-texto">{{ meta.texto }}</span>
          </div>
        </div>
      </slot>

      <!-- Slot para contenido adicional dentro del cuerpo -->
      <slot />
    </div>
  </div>
</template>

<style scoped>
/* Anexo v4.1 §4.3.2: Cabecera de entidad (BaseCabeceraEntidad) */
.base-cabecera-entidad {
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background-color: var(--color-superficie);
  border: none;
  border-radius: var(--radio-md);
  box-shadow: var(--sombra-sm);
}

.base-cabecera-entidad__banda {
  position: relative;
  height: var(--alto-cabecera-entidad, 80px);
  background-color: var(--color-primario-5);
}

.base-cabecera-entidad__avatar-posicion {
  position: absolute;
  bottom: -32px;
  left: var(--espaciado-xl);
  z-index: 1;
}

.base-cabecera-entidad__avatar {
  border-radius: var(--radio-circulo);
  box-shadow: 0 0 0 4px var(--color-superficie);
}

.base-cabecera-entidad__cuerpo {
  display: flex;
  flex-direction: column;
  padding: 44px var(--espaciado-xl) var(--espaciado-xl);
}

.base-cabecera-entidad__fila-principal {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espaciado-md);
  align-items: center;
  justify-content: space-between;
}

.base-cabecera-entidad__titulos-grupo {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espaciado-md);
  align-items: center;
  min-width: 0;
}

.base-cabecera-entidad__nombre {
  margin: 0;
  font-family: var(--fuente-base);
  font-size: var(--fuente-titulo-2);
  font-weight: var(--peso-enfasis);
  line-height: var(--interlineado-encabezados);
  color: var(--color-texto);
}

.base-cabecera-entidad__estado {
  flex-shrink: 0;
}

.base-cabecera-entidad__acciones {
  display: flex;
  align-items: center;
  gap: var(--espaciado-sm);
}

.base-cabecera-entidad__metadatos {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espaciado-lg);
  align-items: center;
  margin-top: var(--espaciado-md);
}

.base-cabecera-entidad__meta-item {
  display: flex;
  align-items: center;
  gap: var(--espaciado-xs);
  font-family: var(--fuente-base);
  font-size: var(--fuente-secundario);
  color: var(--color-texto-secundario);
}

.base-cabecera-entidad__meta-icono {
  width: var(--icono-sm);
  height: var(--icono-sm);
  color: var(--color-icono-utilitario);
  flex-shrink: 0;
}

.base-cabecera-entidad__meta-texto {
  white-space: nowrap;
}

@media (max-width: 768px) {
  .base-cabecera-entidad__metadatos {
    flex-direction: column;
    align-items: flex-start;
    gap: var(--espaciado-sm);
  }

  .base-cabecera-entidad__acciones {
    width: 100%;
    margin-top: var(--espaciado-md);
  }
}
</style>
