<script setup lang="ts">
import { CircleCheck, CircleAlert } from '@lucide/vue';

import {
  ETIQUETA_CONDICION,
  ETIQUETA_NIVEL,
  leerNota,
  type FilaEquivalencia,
} from '@/modules/academico/utils/equivalencias';

interface Props {
  /** Si es `true`, las notas se muestran pero no se pueden editar. */
  deshabilitado?: boolean;
}

withDefaults(defineProps<Props>(), { deshabilitado: false });

const filas = defineModel<FilaEquivalencia[]>({ required: true });

function estaCompleta(fila: FilaEquivalencia): boolean {
  return leerNota(fila.minimo) !== null && leerNota(fila.maximo) !== null;
}
</script>

<template>
  <div class="tabla-equivalencias">
    <table class="tabla-equivalencias__tabla">
      <thead>
        <tr>
          <th scope="col">Nivel oficial</th>
          <th scope="col">Significado pedagógico MINEDU</th>
          <th scope="col">Nota mínima <span aria-hidden="true">(*)</span></th>
          <th scope="col">Nota máxima <span aria-hidden="true">(*)</span></th>
          <th scope="col">Condición</th>
          <th scope="col">Estado</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="fila in filas" :key="fila.nivelLogroId">
          <td>
            <span
              class="tabla-equivalencias__nivel"
              :class="`tabla-equivalencias__nivel--${fila.nivel}`"
            >
              {{ ETIQUETA_NIVEL[fila.nivel] ?? fila.nivel }}
            </span>
          </td>
          <td class="tabla-equivalencias__descripcion">{{ fila.descripcion }}</td>
          <td>
            <input
              v-model="fila.minimo"
              type="number"
              inputmode="numeric"
              min="0"
              max="20"
              step="1"
              class="tabla-equivalencias__nota"
              :disabled="deshabilitado"
              :aria-label="`Nota mínima del nivel ${fila.nivel}`"
            />
          </td>
          <td>
            <input
              v-model="fila.maximo"
              type="number"
              inputmode="numeric"
              min="0"
              max="20"
              step="1"
              class="tabla-equivalencias__nota"
              :disabled="deshabilitado"
              :aria-label="`Nota máxima del nivel ${fila.nivel}`"
            />
          </td>
          <td>
            <span
              class="tabla-equivalencias__condicion"
              :class="`tabla-equivalencias__condicion--${fila.condicion}`"
            >
              {{ ETIQUETA_CONDICION[fila.condicion] }}
            </span>
          </td>
          <td>
            <span
              v-if="estaCompleta(fila)"
              class="tabla-equivalencias__estado tabla-equivalencias__estado--ok"
            >
              <CircleCheck class="tabla-equivalencias__icono" aria-hidden="true" /> Configurado
            </span>
            <span v-else class="tabla-equivalencias__estado tabla-equivalencias__estado--pendiente">
              <CircleAlert class="tabla-equivalencias__icono" aria-hidden="true" /> Pendiente
            </span>
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>

<style scoped>
.tabla-equivalencias {
  overflow-x: auto;
}

.tabla-equivalencias__tabla {
  width: 100%;
  border-collapse: collapse;
  font-size: var(--fuente-secundario);
}

th {
  padding: var(--espacio-sm) var(--espacio-md);
  border-bottom: 1px solid var(--color-borde);
  color: var(--color-texto-secundario);
  font-size: var(--fuente-pequeno);
  font-weight: var(--peso-fuerte);
  text-align: left;
}

td {
  padding: var(--espacio-md);
  border-bottom: 1px solid var(--color-borde);
  vertical-align: middle;
}

.tabla-equivalencias__descripcion {
  min-width: 220px;
  color: var(--color-texto-secundario);
}

.tabla-equivalencias__nivel {
  display: inline-block;
  padding: 4px 12px;
  border-radius: var(--radio-pill);
  font-weight: var(--peso-enfasis);
  white-space: nowrap;
}

.tabla-equivalencias__nivel--AD {
  background: var(--logro-ad-fondo);
  color: var(--logro-ad-texto);
}

.tabla-equivalencias__nivel--A {
  background: var(--logro-a-fondo);
  color: var(--logro-a-texto);
}

.tabla-equivalencias__nivel--B {
  background: var(--logro-b-fondo);
  color: var(--logro-b-texto);
}

.tabla-equivalencias__nivel--C {
  background: var(--logro-c-fondo);
  color: var(--logro-c-texto);
}

.tabla-equivalencias__nota {
  width: 72px;
  height: 36px;
  padding: 0 var(--espacio-sm);
  border: 1px solid var(--color-borde-campo);
  border-radius: var(--radio-md);
  font-family: inherit;
  font-size: var(--fuente-cuerpo);
  text-align: center;
}

.tabla-equivalencias__nota:disabled {
  background: var(--color-deshabilitado-fondo);
  color: var(--color-deshabilitado-texto);
}

.tabla-equivalencias__condicion {
  font-weight: var(--peso-enfasis);
}

.tabla-equivalencias__condicion--APROBADO {
  color: var(--color-exito);
}

.tabla-equivalencias__condicion--APROBADO_REGULAR {
  color: var(--color-advertencia-texto);
}

.tabla-equivalencias__condicion--DESAPROBADO {
  color: var(--color-error);
}

.tabla-equivalencias__estado {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  white-space: nowrap;
}

.tabla-equivalencias__estado--ok {
  color: var(--color-exito);
}

.tabla-equivalencias__estado--pendiente {
  color: var(--color-advertencia);
}

.tabla-equivalencias__icono {
  width: 14px;
  height: 14px;
}
</style>
