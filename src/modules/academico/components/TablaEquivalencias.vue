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
  font-size: var(--texto-secundario);
}

th {
  padding: var(--espacio-sm) var(--espacio-md);
  border-bottom: 1px solid var(--color-borde);
  color: var(--color-texto-secundario);
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.04em;
  text-align: left;
  text-transform: uppercase;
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
  border-radius: 999px;
  font-weight: 600;
  white-space: nowrap;
}

.tabla-equivalencias__nivel--AD {
  background: #dcfce7;
  color: #15803d;
}

.tabla-equivalencias__nivel--A {
  background: #dbeafe;
  color: #1d4ed8;
}

.tabla-equivalencias__nivel--B {
  background: #fef3c7;
  color: #b45309;
}

.tabla-equivalencias__nivel--C {
  background: #fee2e2;
  color: #b91c1c;
}

.tabla-equivalencias__nota {
  width: 72px;
  height: 36px;
  padding: 0 var(--espacio-sm);
  border: 1px solid var(--color-campo-borde);
  border-radius: var(--radio);
  font-family: inherit;
  font-size: var(--texto-normal);
  text-align: center;
}

.tabla-equivalencias__nota:disabled {
  background: var(--color-campo-deshabilitado);
  color: var(--color-texto-deshabilitado);
}

.tabla-equivalencias__condicion {
  font-weight: 600;
}

.tabla-equivalencias__condicion--APROBADO {
  color: var(--color-exito);
}

.tabla-equivalencias__condicion--APROBADO_REGULAR {
  color: #b45309;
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
