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
  gap: 10px;
  padding: 14px 18px;
  list-style: none;
  min-width: 0;
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 10px;
  margin-bottom: 8px;
  transition: all 0.15s ease;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.02);
}

.distribucion:hover {
  border-color: #93c5fd;
  background: #fbfcfe;
  box-shadow: 0 2px 5px rgba(37, 99, 235, 0.04);
}

.distribucion--hijo {
  background: #f8fafc;
  border-color: #e2e8f0;
  padding: 10px 14px;
  margin-bottom: 6px;
  border-radius: 8px;
}

.distribucion--hijo:hover {
  background: #f1f5f9;
  border-color: #cbd5e1;
}

.distribucion:focus {
  outline: 2px solid #2563eb;
  outline-offset: 2px;
}

.distribucion__fila {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto auto;
  gap: 16px;
  align-items: center;
}

.distribucion__nombre {
  display: grid;
  gap: 4px;
  overflow-wrap: anywhere;
}

.distribucion__nombre strong {
  font-size: 0.9375rem;
  font-weight: 600;
  color: #0f172a;
  line-height: 1.35;
}

.distribucion__tipo {
  display: flex;
  align-items: center;
  gap: 8px;
  color: #64748b;
  font-size: 0.6875rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.04em;
}

.distribucion__indicador {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 22px;
  height: 22px;
  border-radius: 6px;
  color: #ffffff;
  font-weight: 800;
  font-size: 0.6875rem;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.12);
}

.distribucion__peso {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  background: #f1f5f9;
  border: 1px solid #e2e8f0;
  border-radius: 9999px;
  padding: 4px 10px;
  color: #475569;
  font-size: 0.75rem;
  font-weight: 500;
  white-space: nowrap;
}

.distribucion__peso strong {
  color: #1e40af;
  font-weight: 700;
}

.distribucion__porcentaje {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: #1e40af;
  font-size: 0.875rem;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  background: #eff6ff;
  border: 1px solid #bfdbfe;
  border-radius: 6px;
  padding: 4px 10px;
  min-width: 60px;
  text-align: right;
}

.distribucion__nota {
  color: #64748b;
  font-size: 0.75rem;
  line-height: 1.4;
  margin: 0;
  padding: 4px 8px;
  background: #f1f5f9;
  border-radius: 6px;
  border-left: 3px solid #94a3b8;
}

.distribucion__hijos {
  margin-top: 2px;
}

.distribucion__hijos summary {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: #2563eb;
  font-size: 0.75rem;
  font-weight: 600;
  cursor: pointer;
  padding: 5px 12px;
  background: #eff6ff;
  border: 1px solid #dbeafe;
  border-radius: 6px;
  transition: all 0.15s ease;
  user-select: none;
}

.distribucion__hijos summary:hover {
  background: #dbeafe;
  border-color: #bfdbfe;
}

.distribucion__hijos summary:focus-visible {
  outline: 2px solid #2563eb;
  outline-offset: 2px;
}

.distribucion__hijos ul {
  list-style: none;
  padding: 10px 0 0 16px;
  margin: 10px 0 0;
  border-left: 2px dashed #cbd5e1;
  display: grid;
  gap: 6px;
}

@media (max-width: 600px) {
  .distribucion__fila {
    grid-template-columns: minmax(0, 1fr) auto;
    gap: 8px;
  }
  .distribucion__nombre {
    grid-column: 1 / -1;
  }
  .distribucion__porcentaje {
    font-size: 0.8125rem;
  }
  .distribucion__hijos ul {
    padding-left: 8px;
  }
}
</style>
