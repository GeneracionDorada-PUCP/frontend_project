<script setup lang="ts">
import { computed, ref } from 'vue';
import { ChevronDown, ChevronRight } from '@lucide/vue';

import type { UnidadLibreta } from '../../types/LibretaNotas';
import { formatearFecha, porcentajePeso } from '../../utils/periodosEtiquetas';
import LibretaCelda from './LibretaCelda.vue';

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
  <section
    class="libreta-unidad-acordion"
    :class="{ 'libreta-unidad-acordion--sub': nivel > 0 }"
  >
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
        <span
          class="libreta-unidad-titulo"
          :class="{ 'libreta-unidad-titulo--sub': nivel > 0 }"
        >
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
        <span v-else class="libreta-unidad-sin-resultado">
          Sin nota calculada
        </span>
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
                Competencia: {{ hoja.competencia?.nombre || 'Sin competencia asociada' }}
              </span>
              <span class="libreta-hoja-item__separador">·</span>
              <span class="libreta-hoja-item__fecha">
                Fecha límite: {{ hoja.fechaLimite ? formatearFecha(hoja.fechaLimite) : 'Sin fecha límite' }}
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
  border-radius: var(--radio);
  overflow: hidden;
  background: var(--color-superficie);
}

.libreta-unidad-acordion--sub {
  margin: var(--espacio-sm) var(--espacio-md) var(--espacio-md) var(--espacio-md);
  border: 1px solid #cbd5e1;
  border-left: 4px solid var(--color-primario);
  border-radius: calc(var(--radio) - 2px);
  background: #ffffff;
}

.libreta-unidad-header {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--espacio-md);
  padding: var(--espacio-md) var(--espacio-lg);
  border: 0;
  background: #f8fafc;
  cursor: pointer;
  text-align: left;
  transition: background 0.15s ease;
}

.libreta-unidad-header:hover {
  background: #f1f5f9;
}

.libreta-unidad-header--sub {
  padding: var(--espacio-sm) var(--espacio-md);
  background: #f1f5f9;
}

.libreta-unidad-header--sub:hover {
  background: #e2e8f0;
}

.libreta-unidad-header__izq {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: var(--espacio-sm);
}

.libreta-unidad-icono {
  color: var(--color-texto-secundario);
  flex-shrink: 0;
}

.libreta-unidad-titulo {
  font-weight: 700;
  font-size: 14px;
  color: var(--color-primario);
  text-transform: uppercase;
}

.libreta-unidad-titulo--sub {
  font-size: 13px;
  color: #1e3a8a;
}

.libreta-unidad-peso {
  font-size: var(--texto-pequeno);
  color: var(--color-texto-secundario);
}

.libreta-unidad-aporte-badge {
  display: inline-flex;
  align-items: center;
  padding: 2px 8px;
  border-radius: 9999px;
  background: #eff6ff;
  color: #1d4ed8;
  font-size: 11px;
  font-weight: 700;
  border: 1px solid #bfdbfe;
}

.libreta-unidad-header__der {
  display: flex;
  align-items: center;
  gap: var(--espacio-sm);
  flex-shrink: 0;
}

.libreta-unidad-resultado {
  font-size: var(--texto-pequeno);
  color: var(--color-texto-secundario);
}

.libreta-unidad-resultado strong {
  font-size: 15px;
  color: var(--color-texto);
  margin-left: 4px;
}

.libreta-unidad-sin-resultado {
  font-size: var(--texto-pequeno);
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
  gap: var(--espacio-md);
  padding: var(--espacio-md) var(--espacio-lg);
  border-bottom: 1px solid var(--color-borde);
  background: var(--color-superficie);
}

.libreta-hoja-item--sub {
  padding: var(--espacio-sm) var(--espacio-md);
  background: #fafafa;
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
  font-size: 14px;
  font-weight: 600;
  color: var(--color-texto);
}

.libreta-hoja-item__descripcion {
  margin: 0;
  font-size: var(--texto-secundario);
  color: var(--color-texto-secundario);
  line-height: 1.4;
}

.libreta-hoja-item__detalles {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  font-size: var(--texto-pequeno);
  color: var(--color-texto-secundario);
}

.libreta-hoja-item__peso-porcentaje strong {
  color: var(--color-primario);
}

.libreta-hoja-item__separador {
  color: #cbd5e1;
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
  gap: var(--espacio-sm);
  padding: var(--espacio-sm) 0;
  border-top: 1px solid var(--color-borde);
  background: #f8fafc;
}

.libreta-hoja-item--vacia {
  padding: var(--espacio-md);
  text-align: center;
  font-size: var(--texto-pequeno);
  color: var(--color-texto-secundario);
}
</style>

