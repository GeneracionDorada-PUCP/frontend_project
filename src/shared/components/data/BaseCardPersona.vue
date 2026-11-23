<script setup lang="ts">
import { inject, type Component } from 'vue';
import { ChevronRight } from '@lucide/vue';
import { routerKey } from 'vue-router';

import BaseAvatar from './BaseAvatar.vue';
import BaseBadgeEstado from './BaseBadgeEstado.vue';
import type { EstadoBadge } from './estados';

export interface DatoPersonaItem {
  icono?: Component;
  texto: string;
}

interface Props {
  nombre: string;
  datoComplementario?: string;
  avatarUrl?: string;
  iniciales?: string;
  estado?: EstadoBadge;
  estadoEtiqueta?: string;
  datos?: DatoPersonaItem[];
  textoAccion?: string;
  clicable?: boolean;
  to?: string | Record<string, unknown>;
  href?: string;
}

const props = withDefaults(defineProps<Props>(), {
  datoComplementario: undefined,
  avatarUrl: undefined,
  iniciales: undefined,
  estado: undefined,
  estadoEtiqueta: undefined,
  datos: () => [],
  textoAccion: 'Ver detalle',
  clicable: true,
  to: undefined,
  href: undefined,
});

const emit = defineEmits<{
  click: [evento: MouseEvent | KeyboardEvent];
}>();

const router = inject(routerKey, null);

function handleClick(evento: MouseEvent | KeyboardEvent): void {
  if (!props.clicable) {
    return;
  }
  emit('click', evento);
  if (props.to && router) {
    void router.push(props.to as any);
  } else if (props.href) {
    window.location.href = props.href;
  }
}
</script>

<template>
  <article
    class="base-card-persona"
    :class="{ 'base-card-persona--clicable': clicable }"
    :role="clicable ? 'button' : undefined"
    :tabindex="clicable ? 0 : undefined"
    @click="handleClick"
    @keydown.enter.prevent="handleClick"
    @keydown.space.prevent="handleClick"
  >
    <!-- Encabezado de la tarjeta: Avatar, Identificación y Badge de estado -->
    <div class="base-card-persona__encabezado">
      <div class="base-card-persona__identidad">
        <slot name="avatar">
          <BaseAvatar
            tamano="lg"
            :nombre="nombre"
            :iniciales="iniciales"
            :src="avatarUrl"
            class="base-card-persona__avatar"
          />
        </slot>
        <div class="base-card-persona__titulos">
          <slot name="nombre">
            <h3 class="base-card-persona__nombre" :title="nombre">{{ nombre }}</h3>
          </slot>
          <p v-if="datoComplementario" class="base-card-persona__subtitulo">
            {{ datoComplementario }}
          </p>
        </div>
      </div>

      <div v-if="estado || $slots.estado" class="base-card-persona__estado">
        <slot name="estado">
          <BaseBadgeEstado
            v-if="estado"
            :estado="estado"
            :etiqueta="estadoEtiqueta"
          />
        </slot>
      </div>
    </div>

    <!-- Separador suave -->
    <div class="base-card-persona__separador" role="separator" />

    <!-- Datos secundarios (hasta 3 items con icono de 16 px) -->
    <slot name="datos">
      <div v-if="datos.length > 0" class="base-card-persona__datos">
        <div
          v-for="(item, idx) in datos.slice(0, 3)"
          :key="idx"
          class="base-card-persona__dato-item"
        >
          <component
            :is="item.icono"
            v-if="item.icono"
            class="base-card-persona__dato-icono"
            aria-hidden="true"
          />
          <span class="base-card-persona__dato-texto">{{ item.texto }}</span>
        </div>
      </div>
    </slot>

    <!-- Contenido libre adicional -->
    <slot />

    <!-- Pie de tarjeta: Acción "Ver detalle" -->
    <div class="base-card-persona__pie">
      <slot name="accion">
        <span class="base-card-persona__accion">
          <span>{{ textoAccion }}</span>
          <ChevronRight class="base-card-persona__accion-icono" aria-hidden="true" />
        </span>
      </slot>
    </div>
  </article>
</template>

<style scoped>
/* Anexo v4.1 §4.2.3: Tarjeta de persona (BaseCardPersona) */
.base-card-persona {
  display: flex;
  flex-direction: column;
  padding: var(--espaciado-xl);
  background-color: var(--color-superficie);
  border: none;
  border-radius: var(--radio-md);
  box-shadow: var(--sombra-sm);
  transition:
    transform var(--transicion-elevacion, 200ms ease-out),
    box-shadow var(--transicion-elevacion, 200ms ease-out);
}

.base-card-persona--clicable {
  cursor: pointer;
}

.base-card-persona--clicable:hover {
  box-shadow: var(--sombra-md);
  transform: translateY(var(--desplazamiento-elevacion, -2px));
}

.base-card-persona--clicable:focus-visible {
  outline: none;
  box-shadow: var(--anillo-foco), var(--sombra-md);
  transform: translateY(var(--desplazamiento-elevacion, -2px));
}

.base-card-persona--clicable:active {
  box-shadow: var(--sombra-sm);
  transform: translateY(0);
}

.base-card-persona__encabezado {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--espaciado-md);
}

.base-card-persona__identidad {
  display: flex;
  align-items: center;
  gap: var(--espaciado-lg);
  min-width: 0;
  flex: 1;
}

.base-card-persona__avatar {
  flex-shrink: 0;
}

.base-card-persona__titulos {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.base-card-persona__nombre {
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  overflow: hidden;
  margin: 0;
  font-family: var(--fuente-base);
  font-size: var(--fuente-titulo-3);
  font-weight: var(--peso-enfasis);
  line-height: var(--interlineado-encabezados);
  color: var(--color-texto);
}

.base-card-persona__subtitulo {
  margin: 0;
  font-family: var(--fuente-base);
  font-size: var(--fuente-secundario);
  font-weight: var(--peso-normal);
  line-height: var(--interlineado-base);
  color: var(--color-texto-secundario);
}

.base-card-persona__estado {
  flex-shrink: 0;
}

.base-card-persona__separador {
  height: 1px;
  margin: var(--espaciado-lg) 0;
  background-color: var(--color-borde-suave);
  border: none;
}

.base-card-persona__datos {
  display: flex;
  flex-direction: column;
  gap: var(--espaciado-sm);
}

.base-card-persona__dato-item {
  display: flex;
  align-items: center;
  gap: var(--espaciado-sm);
  font-family: var(--fuente-base);
  font-size: var(--fuente-secundario);
  color: var(--color-texto);
}

.base-card-persona__dato-icono {
  width: var(--icono-sm);
  height: var(--icono-sm);
  color: var(--color-icono-utilitario);
  flex-shrink: 0;
}

.base-card-persona__dato-texto {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.base-card-persona__pie {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  margin-top: var(--espaciado-lg);
}

.base-card-persona__accion {
  display: inline-flex;
  align-items: center;
  gap: var(--espaciado-xs);
  font-family: var(--fuente-base);
  font-size: var(--fuente-secundario);
  font-weight: var(--peso-enfasis);
  color: var(--color-primario);
}

.base-card-persona__accion-icono {
  width: var(--icono-sm);
  height: var(--icono-sm);
  color: currentColor;
}
</style>
