<script setup lang="ts">
import { computed, ref } from 'vue';
import { ChevronDown, ChevronRight } from '@lucide/vue';

import type { UnidadLibreta } from '../../types/LibretaNotas';
import { formatearFecha, porcentajePeso } from '../../utils/periodosEtiquetas';
import LibretaCelda from './LibretaCelda.vue';
import { etiquetaCompetencias } from '../../utils/competenciasEntregable';

interface Props {
  unidad: UnidadLibreta;
  nivel?: number;
  pesosHermanos?: number[];
}

const props = withDefaults(defineProps<Props>(), {
  nivel: 0,
  pesosHermanos: () => [],
});

const abierto = ref(true);

function toggle(): void {
  abierto.value = !abierto.value;
}

/** Pesos combinados de todos los hijos directos (hojas y subunidades) para calcular aportes. */
const pesosHijosDirectos = computed<number[]>(() => {
  const pesosHojas = props.unidad.hojas.map((h) => h.pesoComponente);
  const pesosSubs = (props.unidad.subunidades ?? []).map((s) => s.pesoComponente ?? 1);
  return [...pesosHojas, ...pesosSubs];
});

/** Aporte porcentual de esta subunidad dentro de su unidad padre. */
const aporteUnidad = computed<number | null>(() => {
  if (props.nivel === 0 || !props.pesosHermanos.length || props.unidad.pesoComponente === null) {
    return null;
  }
  return porcentajePeso(props.unidad.pesoComponente, props.pesosHermanos);
});
</script>

<template>
  <section class="libreta-unidad-acordion" :class="{ 'libreta-unidad-acordion--sub': nivel > 0 }">
    <button
      type="button"
      class="libreta-unidad-header"
      :class="{ 'libreta-unidad-header--sub': nivel > 0 }"
      :aria-expanded="abierto"
      @click="toggle"
    >
      <div class="libreta-unidad-header__izq">
        <component
          :is="abierto ? ChevronDown : ChevronRight"
          :size="nivel > 0 ? 16 : 18"
          class="libreta-unidad-icono"
          aria-hidden="true"
        />
        <span class="libreta-unidad-titulo" :class="{ 'libreta-unidad-titulo--sub': nivel > 0 }">
          {{ unidad.titulo }}
        </span>
        <span v-if="unidad.pesoComponente !== null" class="libreta-unidad-peso">
          (Peso relativo: {{ unidad.pesoComponente }})
        </span>
        <span v-if="aporteUnidad !== null" class="libreta-unidad-aporte-badge">
          Aporte: {{ aporteUnidad }}%
        </span>
      </div>
      <div class="libreta-unidad-header__der">
        <span v-if="unidad.resultado" class="libreta-unidad-resultado">
          NOTA DE UNIDAD: <strong>{{ unidad.resultado }}</strong>
        </span>
        <span v-else class="libreta-unidad-sin-resultado"> Sin nota calculada </span>
      </div>
    </button>

    <div v-if="abierto" class="libreta-unidad-contenido">
      <!-- 1. Hojas directas de esta unidad -->
      <ul v-if="unidad.hojas.length" class="libreta-hojas-lista">
        <li
          v-for="hoja in unidad.hojas"
          :key="hoja.id"
          class="libreta-hoja-item"
          :class="{ 'libreta-hoja-item--sub': nivel > 0 }"
        >
          <div class="libreta-hoja-item__info">
            <span class="libreta-hoja-item__titulo">{{ hoja.titulo }}</span>
            <p v-if="hoja.descripcion" class="libreta-hoja-item__descripcion">
              {{ hoja.descripcion }}
            </p>
            <div class="libreta-hoja-item__detalles">
              <span class="libreta-hoja-item__peso-relativo">
                Peso relativo: {{ hoja.pesoComponente }}
              </span>
              <span class="libreta-hoja-item__separador">·</span>
              <span class="libreta-hoja-item__peso-porcentaje">
                Aporte:
                <strong>{{ porcentajePeso(hoja.pesoComponente, pesosHijosDirectos) }}%</strong>
              </span>
              <span class="libreta-hoja-item__separador">·</span>
              <span class="libreta-hoja-item__competencia">
                Competencia: {{ etiquetaCompetencias(hoja)?.nombre || 'Sin competencia asociada' }}
              </span>
              <span class="libreta-hoja-item__separador">·</span>
              <span class="libreta-hoja-item__fecha">
                Fecha límite:
                {{ hoja.fechaLimite ? formatearFecha(hoja.fechaLimite) : 'Sin fecha límite' }}
              </span>
            </div>
          </div>
          <div class="libreta-hoja-item__nota">
            <LibretaCelda :estado="hoja.estadoResultado" :resultado="hoja.resultado" />
            <template v-if="hoja.estadoResultado === 'VACIO'">—</template>
          </div>
        </li>
      </ul>

      <!-- 2. Subunidades anidadas (hijos que a su vez son agrupadores) -->
      <div v-if="unidad.subunidades && unidad.subunidades.length" class="libreta-subunidades-lista">
        <LibretaUnidadAcordion
          v-for="sub in unidad.subunidades"
          :key="sub.id ?? sub.titulo"
          :unidad="sub"
          :nivel="nivel + 1"
          :pesos-hermanos="pesosHijosDirectos"
        />
      </div>

      <!-- Estado vacío cuando no hay hojas ni subunidades -->
      <div
        v-if="!unidad.hojas.length && (!unidad.subunidades || !unidad.subunidades.length)"
        class="libreta-hoja-item--vacia"
      >
        No hay entregables evaluables en esta unidad.
      </div>
    </div>
  </section>
</template>

<style scoped>
.libreta-unidad-acordion {
  border: 1px solid var(--color-borde);
  border-radius: var(--radio-md);
  overflow: hidden;
  background: var(--color-superficie);
}

.libreta-unidad-acordion--sub {
  margin: var(--espaciado-sm) var(--espaciado-md) var(--espaciado-md) var(--espaciado-md);
  border: 1px solid var(--color-borde-campo);
  border-left: 4px solid var(--color-primario);
  border-radius: var(--radio-sm);
  background: var(--color-superficie);
}

.libreta-unidad-header {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--espaciado-md);
  padding: var(--espaciado-md) var(--espaciado-lg);
  border: 0;
  background: var(--color-fondo);
  cursor: pointer;
  text-align: left;
  transition: background var(--transicion-hover) ease;
}

.libreta-unidad-header:hover {
  background: var(--color-superficie-neutra);
}

.libreta-unidad-header--sub {
  padding: var(--espaciado-sm) var(--espaciado-md);
  background: var(--color-superficie-neutra);
}

.libreta-unidad-header--sub:hover {
  background: var(--color-borde);
}

.libreta-unidad-header__izq {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: var(--espaciado-sm);
}

.libreta-unidad-icono {
  color: var(--color-texto-secundario);
  flex-shrink: 0;
}

.libreta-unidad-titulo {
  font-weight: var(--peso-fuerte);
  font-size: var(--fuente-secundario);
  color: var(--color-primario);
}

.libreta-unidad-titulo--sub {
  font-size: var(--fuente-secundario);
  color: var(--color-secundario);
}

.libreta-unidad-peso {
  font-size: var(--fuente-pequeno);
  color: var(--color-texto-secundario);
}

.libreta-unidad-aporte-badge {
  display: inline-flex;
  align-items: center;
  padding: 2px var(--espaciado-sm);
  border-radius: var(--radio-pill);
  background: var(--color-primario-10);
  color: var(--color-primario);
  font-size: var(--fuente-pequeno);
  font-weight: var(--peso-fuerte);
  border: 1px solid var(--color-primario-15);
}

.libreta-unidad-header__der {
  display: flex;
  align-items: center;
  gap: var(--espaciado-sm);
  flex-shrink: 0;
}

.libreta-unidad-resultado {
  font-size: var(--fuente-pequeno);
  color: var(--color-texto-secundario);
}

.libreta-unidad-resultado strong {
  font-size: var(--fuente-cuerpo);
  color: var(--color-texto);
  margin-left: var(--espaciado-xs);
}

.libreta-unidad-sin-resultado {
  font-size: var(--fuente-pequeno);
  color: var(--color-texto-secundario);
  font-style: italic;
}

.libreta-unidad-contenido {
  display: flex;
  flex-direction: column;
}

.libreta-hojas-lista {
  display: grid;
  gap: 0;
  margin: 0;
  padding: 0;
  list-style: none;
  border-top: 1px solid var(--color-borde);
}

.libreta-hoja-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--espaciado-md);
  padding: var(--espaciado-md) var(--espaciado-lg);
  border-bottom: 1px solid var(--color-borde);
  background: var(--color-superficie);
}

.libreta-hoja-item--sub {
  padding: var(--espaciado-sm) var(--espaciado-md);
  background: var(--color-fondo);
}

.libreta-hoja-item:last-child {
  border-bottom: 0;
}

.libreta-hoja-item__info {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
}

.libreta-hoja-item__titulo {
  font-size: var(--fuente-secundario);
  font-weight: var(--peso-enfasis);
  color: var(--color-texto);
}

.libreta-hoja-item__descripcion {
  margin: 0;
  font-size: var(--fuente-secundario);
  color: var(--color-texto-secundario);
  line-height: 1.4;
}

.libreta-hoja-item__detalles {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--espaciado-xs);
  font-size: var(--fuente-pequeno);
  color: var(--color-texto-secundario);
}

.libreta-hoja-item__peso-porcentaje strong {
  color: var(--color-primario);
}

.libreta-hoja-item__separador {
  color: var(--color-borde-campo);
}

.libreta-hoja-item__competencia,
.libreta-hoja-item__fecha {
  color: var(--color-texto-secundario);
}

.libreta-hoja-item__nota {
  flex-shrink: 0;
  display: flex;
  align-items: center;
}

.libreta-subunidades-lista {
  display: flex;
  flex-direction: column;
  gap: var(--espaciado-sm);
  padding: var(--espaciado-sm) 0;
  border-top: 1px solid var(--color-borde);
  background: var(--color-fondo);
}

.libreta-hoja-item--vacia {
  padding: var(--espaciado-md);
  text-align: center;
  font-size: var(--fuente-pequeno);
  color: var(--color-texto-secundario);
}
</style>
