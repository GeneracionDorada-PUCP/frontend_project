<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, useId } from 'vue';
import { X } from '@lucide/vue';

import BaseAlerta from '@/shared/components/feedback/BaseAlerta.vue';
import BaseBoton from '@/shared/components/forms/BaseBoton.vue';
import BaseInput from '@/shared/components/forms/BaseInput.vue';
import type { Entregable, PonderacionEntregable } from '../../types/Entregable';
import { esPesoValido } from '../../utils/ponderacionesEntregables';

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
const filas = ref(
  props.entregables
    .filter((e) => e.entregablePadreId === null)
    .map((e) => ({
      id: e.id,
      nombre: e.nombre,
      anterior: e.peso,
      nuevo: String(e.peso),
    })),
);
const pesosValidos = computed(
  () =>
    filas.value.length > 0 &&
    filas.value.every(
      (fila) => String(fila.nuevo).trim() !== '' && esPesoValido(Number(fila.nuevo)),
    ),
);
const hayCambios = computed(() => filas.value.some((fila) => Number(fila.nuevo) !== fila.anterior));
const sumaPesos = computed(() =>
  filas.value.reduce((total, fila) => total + Number(fila.nuevo), 0),
);
const formula = computed(() =>
  sumaPesos.value === 0
    ? 'Nota Final: La suma de pesos de los entregables es 0'
    : `(${filas.value.map((fila, i) => `${Number(fila.nuevo)} × N${i + 1}`).join(' + ')}) / ${sumaPesos.value}`,
);
const puedeGuardar = computed(
  () => props.periodoActivo && !props.guardando && pesosValidos.value && hayCambios.value,
);

onMounted(() => dialogo.value?.showModal());
onBeforeUnmount(() => dialogo.value?.close());

function cancelar(): void {
  if (!props.guardando) emit('cancelar');
}

function guardar(): void {
  if (!puedeGuardar.value) return;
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
    class="modal-ponderaciones"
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
          Pesos relativos de 0 a 100 para entregables raíz. Admiten decimales y no necesitan sumar
          100.
        </p>
        <BaseAlerta v-if="!periodoActivo" tipo="advertencia">
          El periodo está cerrado o su estado no está disponible. No se pueden modificar los pesos.
        </BaseAlerta>
        <div class="tabla-contenedor">
          <table>
            <caption class="sr-only">
              Pesos anteriores y nuevos de los entregables raíz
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
              <tr v-for="(fila, indice) in filas" :key="fila.id">
                <th scope="row">
                  {{ fila.nombre }} <small>(N{{ indice + 1 }})</small>
                </th>
                <td>{{ fila.anterior }}</td>
                <td>
                  <BaseInput
                    v-model="fila.nuevo"
                    tipo="number"
                    :aria-label="`Nuevo peso de ${fila.nombre}`"
                    min="0"
                    max="100"
                    step="any"
                    obligatorio
                    :deshabilitado="!periodoActivo || guardando || confirmando"
                    :error="
                      String(fila.nuevo).trim() !== '' && esPesoValido(Number(fila.nuevo))
                        ? undefined
                        : 'Ingresa un número de 0 a 100.'
                    "
                  />
                </td>
                <td>
                  {{
                    pesosValidos
                      ? `${(sumaPesos > 0 ? (Number(fila.nuevo) / sumaPesos) * 100 : 0).toFixed(2)} %`
                      : '—'
                  }}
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
        <BaseBoton variante="secundario" :deshabilitado="guardando" @click="cancelar"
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

<style scoped>
.modal-ponderaciones {
  width: min(860px, calc(100% - 2rem));
  max-height: calc(100vh - 2rem);
  margin: auto;
  padding: 0;
  border: 1px solid var(--color-borde);
  border-radius: var(--radio-modal);
  color: var(--color-texto);
  background: var(--color-superficie);
  overflow-y: auto;
}
.modal-ponderaciones::backdrop {
  background: rgba(15, 23, 42, 0.58);
}
.modal-encabezado,
.modal-contenido,
.modal-acciones {
  padding: var(--espacio-xxl);
}
.modal-encabezado,
.modal-acciones {
  display: flex;
  gap: var(--espacio-md);
}
.modal-encabezado {
  justify-content: space-between;
  border-bottom: 1px solid var(--color-borde);
}
h2 {
  font-size: var(--texto-seccion);
}
.modal-encabezado p,
.ayuda {
  color: var(--color-texto-secundario);
  font-size: var(--texto-secundario);
}
.modal-contenido,
.resumen {
  display: grid;
  gap: var(--espacio-lg);
}
.tabla-contenedor {
  overflow-x: auto;
}
table {
  width: 100%;
  border-collapse: collapse;
  text-align: left;
}
th,
td {
  padding: var(--espacio-sm);
  border-bottom: 1px solid var(--color-borde);
}
td {
  min-width: 110px;
}
th {
  overflow-wrap: anywhere;
}
small {
  white-space: nowrap;
}
.resumen {
  padding: var(--espacio-lg);
  border-radius: var(--radio);
  background: var(--color-fondo);
}
.formula {
  overflow-wrap: anywhere;
}
.modal-acciones {
  flex-wrap: wrap;
  justify-content: flex-end;
  border-top: 1px solid var(--color-borde);
}
.boton-cerrar {
  align-self: flex-start;
  padding: var(--espacio-xs);
  border: 0;
  background: transparent;
  color: inherit;
  cursor: pointer;
}
.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
}
@media (max-width: 600px) {
  .modal-encabezado,
  .modal-contenido,
  .modal-acciones {
    padding: var(--espacio-lg);
  }
}
</style>
