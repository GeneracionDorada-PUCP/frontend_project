<script setup lang="ts">
import { useSlots, type Component } from 'vue';

import BaseBadgeEstado from './BaseBadgeEstado.vue';
import type { EstadoBadge } from './estados';

export interface TendenciaKPI {
  estado: EstadoBadge;
  etiqueta: string;
}

interface Props {
  /**
   * Variantes oficiales de tarjeta según Sección 5.3:
   * - `base`: Tarjeta contenedora estándar (padding 24 px, título 18 px / 600)
   * - `acceso`: Tarjeta clicable de acceso rápido (icono 24 px en caja 40×40, título 18 px, descripción 14 px)
   * - `kpi`: Tarjeta de indicador o resumen (padding 20 px, etiqueta 14 px, valor 28 px / 700, icono 20 px en caja 40×40)
   */
  variante?: 'base' | 'acceso' | 'kpi';
  titulo?: string;
  subtitulo?: string;
  descripcion?: string;
  /** Etiqueta de la tarjeta KPI (14 px secundario). Si no se pasa, usa `titulo`. */
  etiqueta?: string;
  /** Valor principal de la tarjeta KPI (28 px / 700). */
  valor?: string | number;
  /** Icono Lucide para variantes `acceso` o `kpi`. */
  icono?: Component;
  /** Tono semántico del icono en `variante="kpi"` (Sección 5.3.3). */
  tonoIcono?: 'primario' | 'exito' | 'advertencia' | 'error' | 'info';
  /** Badge opcional de variación o tendencia bajo el valor KPI. */
  tendencia?: TendenciaKPI;
  /** Texto pequeño opcional al pie de la tarjeta KPI (12 px). */
  pie?: string;
  /** Hace que la tarjeta sea interactiva con hover y foco por teclado. */
  clicable?: boolean;
  /** Añade línea divisoria de 1 px bajo el encabezado cuando el cuerpo es tabla o lista. */
  separadorCabecera?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  variante: 'base',
  titulo: undefined,
  subtitulo: undefined,
  descripcion: undefined,
  etiqueta: undefined,
  valor: undefined,
  icono: undefined,
  tonoIcono: 'primario',
  tendencia: undefined,
  pie: undefined,
  clicable: false,
  separadorCabecera: false,
});

const emit = defineEmits<{ click: [evento: MouseEvent | KeyboardEvent] }>();

const slots = useSlots();

function handleClick(evento: MouseEvent | KeyboardEvent): void {
  if (props.clicable || props.variante === 'acceso') {
    emit('click', evento);
  }
}
</script>

<template>
  <!-- 5.3.2 Variante: Tarjeta de acceso rápido -->
  <article
    v-if="variante === 'acceso'"
    class="base-card base-card--acceso base-card--clicable"
    role="button"
    tabindex="0"
    @click="handleClick"
    @keydown.enter.prevent="handleClick"
    @keydown.space.prevent="handleClick"
  >
    <div v-if="icono || slots.icono" class="base-card__icono-caja base-card__icono-caja--acceso">
      <slot name="icono">
        <component :is="icono" class="base-card__icono-acceso" aria-hidden="true" />
      </slot>
    </div>
    <div class="base-card__acceso-textos">
      <h3 v-if="titulo" class="base-card__titulo">{{ titulo }}</h3>
      <p v-if="descripcion || subtitulo" class="base-card__descripcion">
        {{ descripcion ?? subtitulo }}
      </p>
      <slot />
    </div>
  </article>

  <!-- 5.3.3 Variante: Tarjeta KPI / resumen -->
  <article
    v-else-if="variante === 'kpi'"
    class="base-card base-card--kpi"
    :class="[
      { 'base-card--clicable': clicable },
      tonoIcono !== 'primario' ? `base-card--semantica base-card--semantica-${tonoIcono}` : '',
    ]"
    :role="clicable ? 'button' : undefined"
    :tabindex="clicable ? 0 : undefined"
    @click="handleClick"
    @keydown.enter.prevent="handleClick"
    @keydown.space.prevent="handleClick"
  >
    <div class="base-card__kpi-fila">
      <div class="base-card__kpi-principal">
        <p v-if="etiqueta || titulo" class="base-card__kpi-etiqueta">{{ etiqueta ?? titulo }}</p>
        <p v-if="valor !== undefined" class="base-card__kpi-valor">{{ valor }}</p>
        <slot />
      </div>
      <div
        v-if="icono || slots.icono"
        class="base-card__icono-caja"
        :class="`base-card__icono-caja--${tonoIcono}`"
      >
        <slot name="icono">
          <component :is="icono" class="base-card__icono-kpi" aria-hidden="true" />
        </slot>
      </div>
    </div>

    <div v-if="tendencia || slots.tendencia" class="base-card__kpi-tendencia">
      <slot name="tendencia">
        <BaseBadgeEstado
          v-if="tendencia"
          :estado="tendencia.estado"
          :etiqueta="tendencia.etiqueta"
        />
      </slot>
    </div>

    <p v-if="pie || slots.footer" class="base-card__kpi-pie">
      <slot name="footer">{{ pie }}</slot>
    </p>
  </article>

  <!-- 5.3.1 Variante: Tarjeta base -->
  <article
    v-else
    class="base-card"
    :class="{ 'base-card--clicable': clicable }"
    :role="clicable ? 'button' : undefined"
    :tabindex="clicable ? 0 : undefined"
    @click="handleClick"
    @keydown.enter.prevent="handleClick"
    @keydown.space.prevent="handleClick"
  >
    <header
      v-if="titulo || subtitulo || slots.header || slots.acciones"
      class="base-card__cabecera"
      :class="{ 'base-card__cabecera--separador': separadorCabecera }"
    >
      <div class="base-card__cabecera-textos">
        <slot name="header">
          <h3 v-if="titulo" class="base-card__titulo">{{ titulo }}</h3>
          <p v-if="subtitulo" class="base-card__subtitulo">{{ subtitulo }}</p>
        </slot>
      </div>
      <div v-if="slots.acciones" class="base-card__acciones">
        <slot name="acciones" />
      </div>
    </header>

    <div class="base-card__cuerpo">
      <slot />
    </div>

    <footer v-if="slots.footer" class="base-card__pie">
      <slot name="footer" />
    </footer>
  </article>
</template>

<style scoped>
/* Anexo v4.1 §3.1.1 Tarjeta base: sin borde, sombra Nivel 1, radio de contenedor (12 px) */
.base-card {
  display: flex;
  flex-direction: column;
  padding: var(--espaciado-2xl);
  background-color: var(--color-superficie);
  border: none;
  border-radius: var(--radio-md);
  box-shadow: var(--sombra-sm);
  transition:
    box-shadow var(--transicion-elevacion),
    transform var(--transicion-elevacion);
}

.base-card--clicable {
  cursor: pointer;
}

/* Solo con puntero: Nivel 2 + elevación de 2 px (sin cambio de layout) */
@media (hover: hover) {
  .base-card--clicable:hover {
    box-shadow: var(--sombra-md);
    transform: translateY(var(--desplazamiento-elevacion));
  }
}

.base-card--clicable:focus-visible {
  outline: var(--contorno-foco);
  outline-offset: 2px;
  box-shadow: var(--sombra-md);
}

.base-card--clicable:active {
  box-shadow: var(--sombra-sm);
  transform: none;
  transition-duration: var(--transicion-activo);
}

.base-card__cabecera {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espaciado-md);
  align-items: center;
  justify-content: space-between;
  margin-bottom: var(--espaciado-lg);
}

.base-card__cabecera--separador {
  padding-bottom: var(--espaciado-lg);
  border-bottom: 1px solid var(--color-borde-suave);
}

.base-card__cabecera-textos {
  display: flex;
  flex-direction: column;
  gap: var(--espaciado-xs);
  min-width: 0;
}

.base-card__titulo {
  font-size: var(--fuente-titulo-3);
  font-weight: var(--peso-enfasis);
  line-height: var(--interlineado-base);
  color: var(--color-texto);
}

.base-card__subtitulo {
  font-size: var(--fuente-secundario);
  color: var(--color-texto-secundario);
}

.base-card__acciones {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espaciado-sm);
  align-items: center;
}

.base-card__cuerpo {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
}

.base-card__pie {
  padding-top: var(--espaciado-lg);
  margin-top: var(--espaciado-lg);
  border-top: 1px solid var(--color-borde-suave);
}

/* 5.3.2 Tarjeta de acceso rápido */
.base-card--acceso {
  flex-direction: row;
  gap: var(--espaciado-lg);
  align-items: flex-start;
}

.base-card__acceso-textos {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: var(--espaciado-xs);
  min-width: 0;
}

.base-card__descripcion {
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  overflow: hidden;
  font-size: var(--fuente-secundario);
  line-height: var(--interlineado-base);
  color: var(--color-texto-secundario);
}

/* Contenedor de icono 40 × 40 px (radio de contenedor 12 px, por token) */
.base-card__icono-caja {
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: var(--icono-xl);
  height: var(--icono-xl);
  color: var(--color-primario);
  background-color: var(--color-primario-10);
  border-radius: var(--radio-md);
}

.base-card__icono-caja--primario {
  color: var(--color-primario);
  background-color: var(--color-primario-10);
}

.base-card__icono-caja--exito {
  color: var(--color-exito);
  background-color: var(--color-exito-10);
}

.base-card__icono-caja--advertencia {
  color: var(--color-advertencia-texto);
  background-color: var(--color-advertencia-10);
}

.base-card__icono-caja--error {
  color: var(--color-error);
  background-color: var(--color-error-10);
}

.base-card__icono-caja--info {
  color: var(--color-info);
  background-color: var(--color-info-10);
}

.base-card__icono-acceso {
  width: var(--icono-lg);
  height: var(--icono-lg);
}

/* Anexo v4.1 §5.3: en hover el contenedor del icono invierte colores */
.base-card--acceso .base-card__icono-caja {
  transition:
    color var(--transicion-hover) ease-out,
    background-color var(--transicion-hover) ease-out;
}

@media (hover: hover) {
  .base-card--acceso:hover .base-card__icono-caja--acceso {
    color: var(--color-texto-inverso);
    background-color: var(--color-primario);
  }
}

/* Anexo v4.1 §3.1.2 Tarjeta KPI: padding 24 px */
.base-card--kpi {
  gap: var(--espaciado-sm);
  padding: var(--espaciado-2xl);
}

/* KPI semántica: fondo pastel al 5 %; el icono va sobre superficie en el color del estado */
.base-card--semantica-exito {
  background-color: var(--color-exito-5);
}

.base-card--semantica-advertencia {
  background-color: var(--color-advertencia-5);
}

.base-card--semantica-error {
  background-color: var(--color-error-5);
}

.base-card--semantica-info {
  background-color: var(--color-info-5);
}

.base-card--semantica .base-card__icono-caja {
  background-color: var(--color-superficie);
}

/* Regla de contraste 2.7: sobre un tinte, las etiquetas y pies usan --color-texto */
.base-card--semantica .base-card__kpi-etiqueta,
.base-card--semantica .base-card__kpi-pie {
  color: var(--color-texto);
}

.base-card__kpi-fila {
  display: flex;
  gap: var(--espaciado-md);
  align-items: flex-start;
  justify-content: space-between;
}

.base-card__kpi-principal {
  display: flex;
  flex-direction: column;
  gap: var(--espaciado-xs);
  min-width: 0;
}

.base-card__kpi-etiqueta {
  font-size: var(--fuente-secundario);
  color: var(--color-texto-secundario);
}

.base-card__kpi-valor {
  font-size: var(--fuente-titulo-1);
  font-weight: var(--peso-fuerte);
  line-height: 1.25;
  color: var(--color-texto);
}

.base-card__icono-kpi {
  width: var(--icono-md);
  height: var(--icono-md);
}

.base-card__kpi-tendencia {
  display: flex;
  align-items: center;
}

.base-card__kpi-pie {
  font-size: var(--fuente-pequeno);
  color: var(--color-texto-secundario);
}

@media (max-width: 767px) {
  .base-card:not(.base-card--kpi) {
    padding: var(--espaciado-lg);
  }
}

@media (prefers-reduced-motion: reduce) {
  .base-card {
    transition: none;
  }

  .base-card--clicable:hover {
    transform: none;
  }
}
</style>
