<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, useId } from 'vue';
import { X } from '@lucide/vue';

import BaseAlerta from '@/shared/components/feedback/BaseAlerta.vue';
import BaseBoton from '@/shared/components/forms/BaseBoton.vue';
import BaseInput from '@/shared/components/forms/BaseInput.vue';
import type { Entregable, PonderacionEntregable } from '../../types/Entregable';
import {
  construirFilasPonderacion,
  esPesoValido,
  type FilaPonderacionJerarquica,
} from '../../utils/ponderacionesEntregables';

const props = defineProps<{
  entregables: Entregable[];
  cursoNombre: string;
  periodoNombre: string;
  periodoActivo: boolean;
  guardando: boolean;
  mensajeError: string | null;
}>();
const emit = defineEmits<{
  confirmar: [ponderaciones: PonderacionEntregable[]];
  cancelar: [];
}>();

const dialogo = ref<HTMLDialogElement | null>(null);
const tituloId = useId();
const confirmando = ref(false);
// Copia local: ni los inputs ni Cancelar modifican los objetos del store.
const filas = ref<FilaPonderacionJerarquica[]>(construirFilasPonderacion(props.entregables));
const filasRaiz = computed(() => filas.value.filter((f) => f.padreId === null));
const hayBorradores = computed(() => filas.value.some((f) => f.estado === 'BORRADOR'));
const pesosValidos = computed(
  () =>
    filas.value.length > 0 &&
    filas.value.every(
      (fila) => String(fila.nuevo).trim() !== '' && esPesoValido(Number(fila.nuevo)),
    ),
);
const hayCambios = computed(() => filas.value.some((fila) => Number(fila.nuevo) !== fila.anterior));
const sumaPesos = computed(() =>
  filasRaiz.value.reduce((total, fila) => total + Number(fila.nuevo), 0),
);
const sumasPorPadre = computed(() => {
  const mapa = new Map<string | null, number>();
  for (const fila of filas.value) {
    mapa.set(fila.padreId, (mapa.get(fila.padreId) ?? 0) + Number(fila.nuevo));
  }
  return mapa;
});
function porcentajeFila(fila: FilaPonderacionJerarquica): string {
  if (!pesosValidos.value) {
    return '—';
  }
  const suma = sumasPorPadre.value.get(fila.padreId) ?? 0;
  return `${(suma > 0 ? (Number(fila.nuevo) / suma) * 100 : 0).toFixed(2)} %`;
}
const formula = computed(() =>
  sumaPesos.value === 0
    ? 'Nota Final: La suma de pesos de los entregables es 0'
    : `(${filasRaiz.value.map((fila) => `${Number(fila.nuevo)} × N${fila.indiceRaiz}`).join(' + ')}) / ${sumaPesos.value}`,
);
const puedeGuardar = computed(
  () => props.periodoActivo && !props.guardando && pesosValidos.value && hayCambios.value,
);

onMounted(() => dialogo.value?.showModal());
onBeforeUnmount(() => dialogo.value?.close());

function cancelar(): void {
  if (!props.guardando) {
    emit('cancelar');
  }
}

function guardar(): void {
  if (!puedeGuardar.value) {
    return;
  }
  if (!confirmando.value) {
    confirmando.value = true;
    return;
  }
  emit(
    'confirmar',
    filas.value.map((fila) => ({ entregableId: fila.id, peso: Number(fila.nuevo) })),
  );
}
</script>

<template>
  <dialog
    ref="dialogo"
    class="modal-ponderaciones academico-modal"
    :aria-labelledby="tituloId"
    @cancel.prevent="cancelar"
  >
    <form novalidate @submit.prevent="guardar">
      <header class="modal-encabezado">
        <div>
          <h2 :id="tituloId">
            {{ confirmando ? 'Confirmar ponderaciones' : 'Configurar ponderaciones' }}
          </h2>
          <p>{{ cursoNombre }} · {{ periodoNombre }}</p>
        </div>
        <button
          type="button"
          class="boton-cerrar"
          aria-label="Cerrar ponderaciones"
          :disabled="guardando"
          @click="cancelar"
        >
          <X :size="20" aria-hidden="true" />
        </button>
      </header>

      <div class="modal-contenido">
        <p>
          Pesos relativos, números enteros de 0 a 100, para cada nivel de entregables. No necesitan
          sumar 100.
        </p>
        <BaseAlerta v-if="!periodoActivo" tipo="advertencia">
          El periodo está cerrado o su estado no está disponible. No se pueden modificar los pesos.
        </BaseAlerta>
        <BaseAlerta v-if="hayBorradores" tipo="info">
          Los entregables en <strong>Borrador</strong> no contribuyen a la fórmula ni al promedio publicado actual hasta que sean publicados (peso efectivo 0% en la nota actual). El peso modificado aquí se guardará y entrará en vigor al momento de su publicación.
        </BaseAlerta>
        <div class="tabla-contenedor">
          <table>
            <caption class="sr-only">
              Pesos anteriores y nuevos de los entregables del curso
            </caption>
            <thead>
              <tr>
                <th scope="col">Entregable</th>
                <th scope="col">Peso anterior</th>
                <th scope="col">Nuevo peso</th>
                <th scope="col">Porcentaje derivado</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="fila in filas"
                :key="fila.id"
                :class="{ 'fila-subentregable': fila.nivel > 0 }"
              >
                <th scope="row">
                  <div
                    class="fila-entregable-info"
                    :style="fila.nivel > 0 ? { paddingLeft: `${fila.nivel * 1.25}rem` } : undefined"
                  >
                    <span v-if="fila.nivel > 0" class="marcador-hijo" aria-hidden="true">↳</span>
                    <span>
                      {{ fila.nombre }}
                      <small v-if="fila.indiceRaiz !== null">(N{{ fila.indiceRaiz }})</small>
                    </span>
                    <span v-if="fila.estado === 'BORRADOR'" class="chip-borrador">Borrador</span>
                  </div>
                </th>
                <td><span class="etiqueta-celda">Peso anterior</span>{{ fila.anterior }}</td>
                <td>
                  <span class="etiqueta-celda">Nuevo peso</span>
                  <BaseInput
                    :model-value="String(fila.nuevo)"
                    @update:model-value="fila.nuevo = String($event)"
                    tipo="number"
                    :aria-label="`Nuevo peso de ${fila.nombre}`"
                    min="0"
                    max="100"
                    step="1"
                    obligatorio
                    :deshabilitado="!periodoActivo || guardando || confirmando"
                    :error="
                      String(fila.nuevo).trim() !== '' && esPesoValido(Number(fila.nuevo))
                        ? undefined
                        : 'Ingresa un número entero de 0 a 100.'
                    "
                  />
                </td>
                <td>
                  <span class="etiqueta-celda">Porcentaje derivado</span>
                  <span>{{ porcentajeFila(fila) }}</span>
                  <small v-if="fila.nivel > 0" class="alcance-porcentaje"> del padre</small>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <section class="resumen" aria-live="polite">
          <p>
            Suma de pesos: <strong>{{ pesosValidos ? sumaPesos : '—' }}</strong>
          </p>
          <p>Vista previa del promedio ponderado:</p>
          <p class="formula">
            {{ pesosValidos ? formula : 'Ingresa pesos válidos para mostrar la fórmula.' }}
          </p>
          <p class="ayuda">
            N1, N2… representan la nota de cada entregable según el listado. Esta vista solo muestra
            la fórmula, sin calcular notas.
          </p>
          <p class="ayuda">
            El porcentaje se calcula como peso / suma de pesos × 100; no se introduce manualmente.
          </p>
        </section>
        <BaseAlerta tipo="advertencia">
          Cambiar las ponderaciones puede afectar los resultados de evaluación, incluso en
          entregables publicados.
          {{
            confirmando
              ? 'Confirma para aplicar todos los cambios.'
              : 'Los cambios se aplicarán solo después de confirmar.'
          }}
        </BaseAlerta>
        <BaseAlerta v-if="mensajeError" tipo="error">{{ mensajeError }}</BaseAlerta>
      </div>

      <footer class="modal-acciones">
        <BaseBoton variante="cancelar" :deshabilitado="guardando" @click="cancelar"
          >Cancelar</BaseBoton
        >
        <BaseBoton
          v-if="confirmando"
          variante="secundario"
          :deshabilitado="guardando"
          @click="confirmando = false"
          >Volver a editar</BaseBoton
        >
        <BaseBoton tipo="submit" :deshabilitado="!puedeGuardar" :cargando="guardando">
          {{ confirmando ? 'Confirmar y guardar' : 'Guardar' }}
        </BaseBoton>
      </footer>
    </form>
  </dialog>
</template>

<style src="../../styles/academico.css"></style>
<style scoped>
.modal-ponderaciones {
  width: min(var(--modal-ancho-lg), calc(100% - 2 * var(--espaciado-lg)));
}
.tabla-contenedor {
  overflow-x: auto;
}
table {
  width: 100%;
  border-collapse: collapse;
  text-align: left;
  font-size: var(--fuente-secundario);
}
th,
td {
  padding: var(--espaciado-md);
  border-bottom: 1px solid var(--color-borde);
}
thead {
  color: var(--color-texto-secundario);
  background: var(--color-superficie-neutra);
}
td {
  min-width: 110px;
  font-variant-numeric: tabular-nums;
}
th {
  overflow-wrap: anywhere;
}
small {
  white-space: nowrap;
  color: var(--color-texto-secundario);
}
.etiqueta-celda {
  display: none;
}
.resumen {
  background: var(--color-primario-10);
}
.formula {
  font-size: var(--fuente-titulo-3);
}
.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
}
@media (max-width: 600px) {
  thead {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
  }
  table,
  tbody {
    display: block;
  }
  tbody {
    display: grid;
    gap: var(--espaciado-lg);
  }
  tbody tr {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--espaciado-lg);
    padding: var(--espaciado-lg);
    border: 1px solid var(--color-borde);
    border-radius: var(--radio-sm);
  }
  tbody th {
    grid-column: 1 / -1;
    text-align: left;
  }
  tbody th,
  tbody td {
    padding: 0;
    border: 0;
    min-width: 0;
  }
  tbody td:last-child {
    grid-column: 1 / -1;
  }
  .etiqueta-celda {
    display: block;
    margin-bottom: var(--espaciado-xs);
    color: var(--color-texto-secundario);
    font-size: var(--fuente-pequeno);
  }
}
.fila-entregable-info {
  display: flex;
  align-items: center;
  gap: var(--espaciado-sm);
}
.fila-subentregable {
  background: var(--color-superficie-neutra);
}
.fila-subentregable th {
  font-weight: var(--peso-normal, 400);
}
.marcador-hijo {
  color: var(--color-texto-secundario);
}
.alcance-porcentaje {
  color: var(--color-texto-secundario);
}
.chip-borrador {
  display: inline-flex;
  align-items: center;
  padding: var(--espaciado-xs) var(--espaciado-sm);
  font-size: var(--fuente-pequeno);
  font-weight: var(--peso-enfasis);
  text-transform: uppercase;
  border-radius: var(--radio-pill);
  background: var(--estado-inactivo-fondo);
  color: var(--estado-inactivo-texto);
}
</style>
