<script setup lang="ts">
import { ref } from 'vue';
import { ChevronDown, ChevronRight, FileText } from '@lucide/vue';

export interface NodoDesglose {
  id: string;
  titulo: string;
  descripcion: string;
  pesoNominal: number;
  pesoPorcentaje: string;
  nota: string;
  notaNumerica: number;
  esPadre: boolean;
  hijos: NodoDesglose[];
}

interface Props {
  nodo: NodoDesglose;
  nivel?: number;
}

const props = withDefaults(defineProps<Props>(), {
  nivel: 0,
});

const abierto = ref(true);

function toggle(): void {
  abierto.value = !abierto.value;
}
</script>

<template>
  <!-- CASO 1: NODO PADRE (tiene hijos / unidad compuesta) -->
  <section
    v-if="nodo.esPadre"
    class="desglose-padre"
    :class="[`desglose-padre--nivel-${nivel}`, { 'desglose-padre--abierto': abierto }]"
  >
    <header
      class="desglose-padre__header"
      role="button"
      tabindex="0"
      @click="toggle"
      @keydown.enter.prevent="toggle"
      @keydown.space.prevent="toggle"
    >
      <div class="desglose-padre__izq">
        <div class="desglose-padre__titulo-fila">
          <component
            :is="abierto ? ChevronDown : ChevronRight"
            :size="18"
            class="desglose-padre__chevron"
            aria-hidden="true"
          />
          <h4 class="desglose-padre__titulo">{{ nodo.titulo }}</h4>
          <span v-if="nivel > 0 && nodo.pesoPorcentaje" class="desglose-padre__peso-tag">
            Peso: {{ nodo.pesoPorcentaje }}
          </span>
        </div>
        <p v-if="nodo.descripcion" class="desglose-padre__descripcion">
          {{ nodo.descripcion }}
        </p>
      </div>

      <div class="desglose-padre__der">
        <span class="desglose-padre__nota-label">
          NOTA DE UNIDAD: <strong>{{ nodo.nota }}</strong>
        </span>
      </div>
    </header>

    <div v-show="abierto" class="desglose-padre__cuerpo">
      <DesgloseNodoItem
        v-for="hijo in nodo.hijos"
        :key="hijo.id"
        :nodo="hijo"
        :nivel="nivel + 1"
      />
    </div>
  </section>

  <!-- CASO 2: NODO HOJA (actividad directa / sin hijos) -->
  <article v-else class="desglose-hoja" :class="`desglose-hoja--nivel-${nivel}`">
    <div class="desglose-hoja__izq">
      <div class="desglose-hoja__icono" aria-hidden="true">
        <FileText :size="18" />
      </div>
      <div class="desglose-hoja__info">
        <strong class="desglose-hoja__titulo">{{ nodo.titulo }}</strong>
        <small v-if="nodo.descripcion" class="desglose-hoja__descripcion">
          {{ nodo.descripcion }}
        </small>
      </div>
    </div>

    <div class="desglose-hoja__der">
      <div class="desglose-hoja__peso-wrap">
        <span class="desglose-hoja__peso-label">Peso:</span>
        <span class="desglose-hoja__peso-badge">{{ nodo.pesoPorcentaje }}</span>
      </div>
      <div class="desglose-hoja__nota-box">
        <span class="desglose-hoja__nota-label">Nota:</span>
        <b class="desglose-hoja__nota-val">{{ nodo.nota }}</b>
      </div>
    </div>
  </article>
</template>

<style scoped>
/* Nodo Padre */
.desglose-padre {
  background-color: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 0.5rem;
  overflow: hidden;
  margin-bottom: 0.875rem;
}

.desglose-padre--nivel-1 {
  margin-top: 0.5rem;
  margin-bottom: 0.5rem;
  background-color: #f8fafc;
  border-left: 3px solid #3b82f6;
}

.desglose-padre--nivel-2 {
  margin-left: 0.5rem;
  border-left: 3px solid #6366f1;
}

.desglose-padre__header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 1rem;
  padding: 0.875rem 1.125rem;
  background-color: #ffffff;
  cursor: pointer;
  user-select: none;
  transition: background-color 0.15s ease-in-out;
}

.desglose-padre__header:hover {
  background-color: #f8fafc;
}

.desglose-padre__izq {
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
}

.desglose-padre__titulo-fila {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.desglose-padre__chevron {
  color: #2563eb;
  flex-shrink: 0;
  transition: transform 0.2s ease;
}

.desglose-padre__titulo {
  margin: 0;
  font-size: 0.9375rem;
  font-weight: 700;
  color: #1e40af;
  letter-spacing: 0.02em;
}

.desglose-padre__peso-tag {
  font-size: 0.6875rem;
  font-weight: 700;
  color: #1d4ed8;
  background-color: #eff6ff;
  border: 1px solid #bfdbfe;
  padding: 0.1rem 0.4rem;
  border-radius: 0.25rem;
}

.desglose-padre__descripcion {
  margin: 0;
  font-size: 0.8125rem;
  color: #64748b;
  padding-left: 1.625rem;
}

.desglose-padre__der {
  flex-shrink: 0;
}

.desglose-padre__nota-label {
  font-size: 0.8125rem;
  color: #64748b;
  font-weight: 700;
  letter-spacing: 0.04em;
}

.desglose-padre__nota-label strong {
  color: #0f172a;
  font-size: 0.9375rem;
  font-weight: 800;
  margin-left: 0.25rem;
}

.desglose-padre__cuerpo {
  padding: 0.75rem 1rem 1rem 1rem;
  background-color: #f8fafc;
  border-top: 1px solid #f1f5f9;
  display: flex;
  flex-direction: column;
  gap: 0.625rem;
}

/* Nodo Hoja */
.desglose-hoja {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 0.875rem;
  padding: 0.75rem 1rem;
  background-color: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 0.5rem;
  transition: all 0.15s ease-in-out;
}

.desglose-hoja:hover {
  border-color: #cbd5e1;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04);
}

.desglose-hoja__izq {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  min-width: 0;
}

.desglose-hoja__icono {
  display: flex;
  align-items: center;
  justify-content: center;
  color: #64748b;
  flex-shrink: 0;
}

.desglose-hoja__info {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.desglose-hoja__titulo {
  font-size: 0.875rem;
  font-weight: 700;
  color: #0f172a;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.desglose-hoja__descripcion {
  font-size: 0.75rem;
  color: #64748b;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.desglose-hoja__der {
  display: flex;
  align-items: center;
  gap: 0.875rem;
  flex-shrink: 0;
}

.desglose-hoja__peso-wrap {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
}

.desglose-hoja__peso-label {
  font-size: 0.8125rem;
  color: #64748b;
  font-weight: 500;
}

.desglose-hoja__peso-badge {
  display: inline-flex;
  align-items: center;
  padding: 0.2rem 0.5rem;
  background-color: #eff6ff;
  border: 1px solid #93c5fd;
  border-radius: 0.375rem;
  font-size: 0.75rem;
  font-weight: 700;
  color: #1d4ed8;
  letter-spacing: 0.02em;
}

.desglose-hoja__nota-box {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.25rem 0.625rem;
  background-color: #f8fafc;
  border: 1px solid #cbd5e1;
  border-radius: 0.375rem;
  min-width: 68px;
  justify-content: center;
}

.desglose-hoja__nota-label {
  font-size: 0.8125rem;
  color: #64748b;
  font-weight: 500;
}

.desglose-hoja__nota-val {
  font-size: 0.875rem;
  font-weight: 800;
  color: #0f172a;
}
</style>

