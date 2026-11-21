<script setup lang="ts">
import { computed } from 'vue';

// Modelo exclusivamente visual: consume los campos estructurados de raíces e hijos.
interface NodoDistribucion {
  id: string;
  titulo: string;
  pesoComponente: number;
  porcentajeRelativo?: number;
  porcentajeEnPadre?: number;
  porcentajeEfectivoCurso?: number;
  subEntregables?: NodoDistribucion[];
}
const props = withDefaults(
  defineProps<{ item: NodoDistribucion; hijo?: boolean; numero?: number; color?: string }>(),
  { hijo: false },
);
const porcentaje = computed(() =>
  props.hijo ? props.item.porcentajeEfectivoCurso : props.item.porcentajeRelativo,
);
</script>

<template>
  <li class="distribucion" :class="{ 'distribucion--hijo': hijo }">
    <div class="distribucion__fila">
      <div class="distribucion__nombre">
        <span class="distribucion__tipo">
          <span
            v-if="!hijo && numero !== undefined"
            class="distribucion__indicador"
            :style="{ backgroundColor: color }"
            aria-hidden="true"
            >{{ numero }}</span
          >
          {{ hijo ? 'Subentregable' : `Entregable raíz ${numero ?? ''}` }}
        </span>
        <strong>{{ item.titulo }}</strong>
      </div>
      <span class="distribucion__peso"
        >Peso <strong>{{ item.pesoComponente }}</strong></span
      >
      <strong class="distribucion__porcentaje">{{
        porcentaje === undefined ? 'No disponible' : `${porcentaje} %`
      }}</strong>
    </div>
    <p v-if="hijo" class="distribucion__nota">
      <template v-if="item.porcentajeEnPadre !== undefined"
        >{{ item.porcentajeEnPadre }} % dentro de su padre.
      </template>
      Su participación en el curso ya está incluida en el entregable padre.
    </p>
    <details v-if="item.subEntregables?.length" class="distribucion__hijos">
      <summary>
        Ver {{ item.subEntregables.length }}
        {{ item.subEntregables.length === 1 ? 'subentregable' : 'subentregables' }}
      </summary>
      <ul>
        <PonderacionDistribucion
          v-for="sub in item.subEntregables"
          :key="sub.id"
          :item="sub"
          hijo
        />
      </ul>
    </details>
  </li>
</template>

<style scoped>
.distribucion {
  display: grid;
  gap: var(--espaciado-sm);
  padding: var(--espaciado-md) var(--espaciado-lg);
  list-style: none;
  min-width: 0;
  background: var(--color-superficie);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio-md);
  margin-bottom: var(--espaciado-sm);
  transition: all var(--transicion-hover) ease;
  box-shadow: var(--sombra-sm);
}

.distribucion:hover {
  border-color: var(--color-primario-35);
  background: var(--color-fondo);
}

.distribucion--hijo {
  background: var(--color-fondo);
  border-color: var(--color-borde);
  padding: var(--espaciado-sm) var(--espaciado-md);
  margin-bottom: var(--espaciado-xs);
  border-radius: var(--radio-md);
}

.distribucion--hijo:hover {
  background: var(--color-superficie-neutra);
  border-color: var(--color-borde-campo);
}

.distribucion:focus {
  outline: var(--contorno-foco);
  outline-offset: 2px;
}

.distribucion__fila {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto auto;
  gap: var(--espaciado-lg);
  align-items: center;
}

.distribucion__nombre {
  display: grid;
  gap: var(--espaciado-xs);
  overflow-wrap: anywhere;
}

.distribucion__nombre strong {
  font-size: var(--fuente-secundario);
  font-weight: var(--peso-enfasis);
  color: var(--color-texto);
  line-height: 1.35;
}

.distribucion__tipo {
  display: flex;
  align-items: center;
  gap: var(--espaciado-sm);
  color: var(--color-texto-secundario);
  font-size: var(--fuente-pequeno);
  font-weight: var(--peso-fuerte);
}

.distribucion__indicador {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: var(--icono-lg);
  height: var(--icono-lg);
  border-radius: var(--radio-sm);
  color: var(--color-texto-inverso);
  font-weight: var(--peso-fuerte);
  font-size: var(--fuente-pequeno);
  box-shadow: var(--sombra-sm);
}

.distribucion__peso {
  display: inline-flex;
  align-items: center;
  gap: var(--espaciado-xs);
  background: var(--color-superficie-neutra);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio-pill);
  padding: var(--espaciado-xs) var(--espaciado-sm);
  color: var(--color-icono-utilitario);
  font-size: var(--fuente-pequeno);
  font-weight: var(--peso-medio);
  white-space: nowrap;
}

.distribucion__peso strong {
  color: var(--color-primario);
  font-weight: var(--peso-fuerte);
}

.distribucion__porcentaje {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: var(--color-primario);
  font-size: var(--fuente-secundario);
  font-weight: var(--peso-fuerte);
  font-variant-numeric: tabular-nums;
  background: var(--color-primario-10);
  border: 1px solid var(--color-primario-15);
  border-radius: var(--radio-sm);
  padding: var(--espaciado-xs) var(--espaciado-sm);
  min-width: 60px;
  text-align: right;
}

.distribucion__nota {
  color: var(--color-texto-secundario);
  font-size: var(--fuente-pequeno);
  line-height: 1.4;
  margin: 0;
  padding: var(--espaciado-xs) var(--espaciado-sm);
  background: var(--color-superficie-neutra);
  border-radius: var(--radio-sm);
  border-left: 3px solid var(--color-borde-campo);
}

.distribucion__hijos {
  margin-top: 2px;
}

.distribucion__hijos summary {
  display: inline-flex;
  align-items: center;
  gap: var(--espaciado-xs);
  color: var(--color-primario);
  font-size: var(--fuente-pequeno);
  font-weight: var(--peso-enfasis);
  cursor: pointer;
  padding: var(--espaciado-xs) var(--espaciado-md);
  background: var(--color-primario-10);
  border: 1px solid var(--color-primario-15);
  border-radius: var(--radio-sm);
  transition: all var(--transicion-hover) ease;
  user-select: none;
}

.distribucion__hijos summary:hover {
  background: var(--color-primario-15);
  border-color: var(--color-primario-35);
}

.distribucion__hijos summary:focus-visible {
  outline: var(--contorno-foco);
  outline-offset: 2px;
}

.distribucion__hijos ul {
  list-style: none;
  padding: var(--espaciado-sm) 0 0 var(--espaciado-lg);
  margin: var(--espaciado-sm) 0 0;
  border-left: 2px dashed var(--color-borde-campo);
  display: grid;
  gap: var(--espaciado-xs);
}

@media (max-width: 600px) {
  .distribucion__fila {
    grid-template-columns: minmax(0, 1fr) auto;
    gap: var(--espaciado-sm);
  }
  .distribucion__nombre {
    grid-column: 1 / -1;
  }
  .distribucion__porcentaje {
    font-size: var(--fuente-pequeno);
  }
  .distribucion__hijos ul {
    padding-left: var(--espaciado-sm);
  }
}
</style>
