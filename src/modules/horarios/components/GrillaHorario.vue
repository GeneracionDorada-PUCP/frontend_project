<script setup lang="ts">
import { computed } from 'vue';
import { Plus } from '@lucide/vue';

import type { CeldaGrilla } from '@/modules/horarios/utils/grilla';
import { construirGrilla } from '@/modules/horarios/utils/grilla';
import { DIAS_SEMANA, type DiaSemana, type FilaMatriz } from '@/modules/horarios/types/Horario';

/** Franja de un día que el usuario eligió en la matriz. */
export interface SeleccionCelda {
  dia: DiaSemana;
  indiceFranja: number;
}

interface Props {
  filas: FilaMatriz[];
  nombreCurso: (componenteId: string) => string;
  nombreDocente: (docenteId: string) => string;
  /** Permite elegir las franjas libres para colocar una clase; las clases siempre se pueden abrir. */
  editable?: boolean;
  seleccion?: SeleccionCelda | null;
}

const props = withDefaults(defineProps<Props>(), {
  editable: false,
  seleccion: null,
});

const emit = defineEmits<{ seleccionar: [seleccion: SeleccionCelda] }>();

const grilla = computed(() => construirGrilla(props.filas));

function estiloCelda(celda: CeldaGrilla): Record<string, string> {
  return {
    gridColumn: String(celda.columna),
    gridRow: `${celda.filaInicio} / ${celda.filaFin}`,
  };
}

function etiquetaDia(dia: DiaSemana): string {
  return DIAS_SEMANA.find((d) => d.valor === dia)?.etiqueta ?? dia;
}

function esSeleccionada(celda: CeldaGrilla): boolean {
  return props.seleccion?.dia === celda.dia && props.seleccion.indiceFranja === celda.indiceFranja;
}

function descripcionClase(celda: CeldaGrilla): string {
  if (celda.celda.tipo !== 'INICIO') {
    return '';
  }
  const curso = props.nombreCurso(celda.celda.componenteId);
  const docente = props.nombreDocente(celda.celda.docenteId);
  const parte = celda.partes > 1 ? `, parte ${celda.parte} de ${celda.partes}` : '';
  const aula = celda.celda.espacio ? `, ${celda.celda.espacio.nombre}` : '';
  return `${etiquetaDia(celda.dia)}: ${curso}, ${docente}${aula}, ${celda.celda.alto} h${parte}`;
}

function handleSeleccionar(celda: CeldaGrilla): void {
  emit('seleccionar', { dia: celda.dia, indiceFranja: celda.indiceFranja });
}
</script>

<template>
  <div class="grilla" role="group" aria-label="Horario semanal">
    <div class="grilla__esquina" aria-hidden="true"></div>
    <div
      v-for="(dia, indice) in DIAS_SEMANA"
      :key="dia.valor"
      class="grilla__dia"
      :style="{ gridColumn: String(indice + 2), gridRow: '1' }"
    >
      {{ dia.etiqueta }}
    </div>

    <div
      v-for="etiqueta in grilla.etiquetas"
      :key="etiqueta.franja.id"
      class="grilla__hora"
      :style="{ gridColumn: '1', gridRow: String(etiqueta.fila) }"
    >
      <span>{{ etiqueta.franja.horaInicio }}</span>
      <span class="grilla__hora-fin">{{ etiqueta.franja.horaFin }}</span>
    </div>

    <div
      v-for="receso in grilla.recesos"
      :key="receso.fila"
      class="grilla__receso"
      :style="{ gridColumn: '1 / -1', gridRow: String(receso.fila) }"
    >
      Receso {{ receso.horaInicio }} – {{ receso.horaFin }}
    </div>

    <template
      v-for="celda in grilla.celdas"
      :key="`${celda.dia}-${celda.indiceFranja}-${celda.parte}`"
    >
      <button
        v-if="celda.celda.tipo === 'INICIO'"
        type="button"
        class="grilla__clase"
        :class="{ 'grilla__clase--seleccionada': esSeleccionada(celda) }"
        :style="estiloCelda(celda)"
        :aria-label="descripcionClase(celda)"
        :aria-pressed="esSeleccionada(celda)"
        @click="handleSeleccionar(celda)"
      >
        <span class="grilla__curso">{{ nombreCurso(celda.celda.componenteId) }}</span>
        <span class="grilla__docente">{{ nombreDocente(celda.celda.docenteId) }}</span>
        <span
          class="grilla__aula"
          :class="{ 'grilla__aula--falta': !celda.celda.espacio }"
          :title="
            celda.celda.espacio?.origen === 'PROPIA' ? 'Espacio propio de la clase' : undefined
          "
        >
          {{ celda.celda.espacio?.nombre ?? 'Sin aula' }}
        </span>
      </button>

      <button
        v-else-if="editable"
        type="button"
        class="grilla__libre"
        :class="{ 'grilla__libre--seleccionada': esSeleccionada(celda) }"
        :style="estiloCelda(celda)"
        :aria-label="`${etiquetaDia(celda.dia)}: franja libre. Agregar clase`"
        :aria-pressed="esSeleccionada(celda)"
        @click="handleSeleccionar(celda)"
      >
        <Plus class="grilla__mas" aria-hidden="true" />
      </button>

      <div v-else class="grilla__libre grilla__libre--inactiva" :style="estiloCelda(celda)"></div>
    </template>
  </div>
</template>

<style scoped>
.grilla {
  display: grid;
  grid-template-columns: 64px repeat(5, minmax(110px, 1fr));
  grid-auto-rows: minmax(56px, auto);
  gap: var(--espacio-xs);
  padding: var(--espacio-md);
  overflow-x: auto;
  background-color: var(--color-superficie);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio);
}

.grilla__esquina,
.grilla__dia {
  grid-row: 1;
}

.grilla__dia {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: var(--alto-control);
  font-size: var(--texto-secundario);
  font-weight: 700;
  color: var(--color-texto);
}

.grilla__hora {
  display: flex;
  flex-direction: column;
  justify-content: center;
  font-size: var(--texto-pequeno);
  color: var(--color-texto-secundario);
}

.grilla__hora-fin {
  color: var(--color-texto-deshabilitado);
}

.grilla__receso {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 28px;
  font-size: var(--texto-pequeno);
  color: var(--color-texto-secundario);
  background-color: var(--color-campo-deshabilitado);
  border-radius: var(--radio);
}

.grilla__libre {
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  background-color: var(--color-fondo);
  border: 1px dashed var(--color-campo-borde);
  border-radius: var(--radio);
}

.grilla__libre:hover,
.grilla__libre--seleccionada {
  background-color: var(--color-primario-suave);
  border-color: var(--color-primario);
}

.grilla__libre:focus-visible,
.grilla__clase:focus-visible {
  outline: 2px solid var(--color-primario);
  outline-offset: 2px;
}

.grilla__libre--inactiva {
  cursor: default;
  background-color: transparent;
  border-style: solid;
  border-color: var(--color-borde);
}

.grilla__mas {
  width: var(--tamano-icono);
  height: var(--tamano-icono);
  color: var(--color-texto-secundario);
  opacity: 0;
}

.grilla__libre:hover .grilla__mas,
.grilla__libre:focus-visible .grilla__mas,
.grilla__libre--seleccionada .grilla__mas {
  opacity: 1;
}

.grilla__clase {
  --clase-color: var(--color-primario);

  display: flex;
  flex-direction: column;
  gap: var(--espacio-xs);
  align-items: flex-start;
  justify-content: center;
  padding: var(--espacio-sm) var(--espacio-md);
  overflow: hidden;
  text-align: left;
  cursor: pointer;
  background-color: color-mix(in srgb, var(--clase-color) 12%, var(--color-superficie));
  border: 1px solid color-mix(in srgb, var(--clase-color) 35%, transparent);
  border-left: 4px solid var(--clase-color);
  border-radius: var(--radio);
}

.grilla__clase--seleccionada {
  box-shadow: 0 0 0 2px var(--clase-color);
}

.grilla__curso {
  font-size: var(--texto-secundario);
  font-weight: 700;
  line-height: 1.3;
  color: var(--color-texto);
}

.grilla__docente {
  font-size: var(--texto-pequeno);
  color: var(--color-texto-secundario);
}

.grilla__aula {
  font-size: var(--texto-pequeno);
  color: var(--color-texto-secundario);
}

.grilla__aula--falta {
  font-style: italic;
  color: var(--color-advertencia-texto);
}
</style>
