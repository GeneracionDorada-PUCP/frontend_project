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

withDefaults(defineProps<Props>(), {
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
      <DesgloseNodoItem v-for="hijo in nodo.hijos" :key="hijo.id" :nodo="hijo" :nivel="nivel + 1" />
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
  background-color: var(--color-superficie);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio-md);
  overflow: hidden;
  margin-bottom: var(--espacio-md);
}

.desglose-padre--nivel-1 {
  margin-top: var(--espacio-sm);
  margin-bottom: var(--espacio-sm);
  background-color: var(--color-fondo);
  border-left: 3px solid var(--color-info);
}

.desglose-padre--nivel-2 {
  margin-left: var(--espacio-sm);
  border-left: 3px solid var(--color-primario);
}

.desglose-padre__header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: var(--espacio-md);
  padding: var(--espacio-md) var(--espacio-lg);
  background-color: var(--color-superficie);
  cursor: pointer;
  user-select: none;
  transition: background-color 0.15s ease-in-out;
}

.desglose-padre__header:hover {
  background-color: var(--color-fondo);
}

.desglose-padre__izq {
  display: flex;
  flex-direction: column;
  gap: var(--espacio-xs);
}

.desglose-padre__titulo-fila {
  display: flex;
  align-items: center;
  gap: var(--espacio-sm);
}

.desglose-padre__chevron {
  color: var(--color-primario);
  flex-shrink: 0;
  transition: transform 0.2s ease;
}

.desglose-padre__titulo {
  margin: 0;
  font-size: var(--fuente-cuerpo);
  font-weight: var(--peso-fuerte);
  color: var(--color-primario);
}

.desglose-padre__peso-tag {
  font-size: var(--fuente-pequeno);
  font-weight: var(--peso-fuerte);
  color: var(--color-primario);
  background-color: var(--color-primario-10);
  border: 1px solid var(--color-primario-35);
  padding: 2px var(--espacio-sm);
  border-radius: var(--radio-sm);
}

.desglose-padre__descripcion {
  margin: 0;
  font-size: var(--fuente-secundario);
  color: var(--color-texto-secundario);
  padding-left: var(--espacio-xl);
}

.desglose-padre__der {
  flex-shrink: 0;
}

.desglose-padre__nota-label {
  font-size: var(--fuente-secundario);
  color: var(--color-texto-secundario);
  font-weight: var(--peso-fuerte);
}

.desglose-padre__nota-label strong {
  color: var(--color-texto);
  font-size: var(--fuente-cuerpo);
  font-weight: var(--peso-fuerte);
  margin-left: var(--espacio-xs);
}

.desglose-padre__cuerpo {
  padding: var(--espacio-md);
  background-color: var(--color-fondo);
  border-top: 1px solid var(--color-borde);
  display: flex;
  flex-direction: column;
  gap: var(--espacio-sm);
}

/* Nodo Hoja */
.desglose-hoja {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: var(--espacio-md);
  padding: var(--espacio-md);
  background-color: var(--color-superficie);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio-md);
  transition: all 0.15s ease-in-out;
}

.desglose-hoja:hover {
  border-color: var(--color-borde-campo);
  box-shadow: var(--sombra-sm);
}

.desglose-hoja__izq {
  display: flex;
  align-items: center;
  gap: var(--espacio-md);
  min-width: 0;
}

.desglose-hoja__icono {
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--color-texto-secundario);
  flex-shrink: 0;
}

.desglose-hoja__info {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.desglose-hoja__titulo {
  font-size: var(--fuente-secundario);
  font-weight: var(--peso-fuerte);
  color: var(--color-texto);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.desglose-hoja__descripcion {
  font-size: var(--fuente-pequeno);
  color: var(--color-texto-secundario);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.desglose-hoja__der {
  display: flex;
  align-items: center;
  gap: var(--espacio-md);
  flex-shrink: 0;
}

.desglose-hoja__peso-wrap {
  display: inline-flex;
  align-items: center;
  gap: var(--espacio-xs);
}

.desglose-hoja__peso-label {
  font-size: var(--fuente-secundario);
  color: var(--color-texto-secundario);
  font-weight: var(--peso-medio);
}

.desglose-hoja__peso-badge {
  display: inline-flex;
  align-items: center;
  padding: var(--espacio-xs) var(--espacio-sm);
  background-color: var(--color-primario-10);
  border: 1px solid var(--color-primario-35);
  border-radius: var(--radio-sm);
  font-size: var(--fuente-pequeno);
  font-weight: var(--peso-fuerte);
  color: var(--color-primario);
}

.desglose-hoja__nota-box {
  display: inline-flex;
  align-items: center;
  gap: var(--espacio-xs);
  padding: var(--espacio-xs) var(--espacio-sm);
  background-color: var(--color-fondo);
  border: 1px solid var(--color-borde-campo);
  border-radius: var(--radio-sm);
  min-width: 68px;
  justify-content: center;
}

.desglose-hoja__nota-label {
  font-size: var(--fuente-secundario);
  color: var(--color-texto-secundario);
  font-weight: var(--peso-medio);
}

.desglose-hoja__nota-val {
  font-size: var(--fuente-secundario);
  font-weight: var(--peso-fuerte);
  color: var(--color-texto);
}
</style>
