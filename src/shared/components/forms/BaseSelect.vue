<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useId, watch } from 'vue';
import { Check, ChevronDown, LoaderCircle, Search } from '@lucide/vue';

import BaseBadgeEstado from '../data/BaseBadgeEstado.vue';
import BaseCampo from './BaseCampo.vue';
import type { OpcionSelect, ValorSelect } from './tipos';

interface Props {
  opciones: OpcionSelect[];
  id?: string;
  etiqueta?: string;
  obligatorio?: boolean;
  placeholder?: string;
  ayuda?: string;
  error?: string;
  deshabilitado?: boolean;
  /** Las opciones se están cargando: se muestra un indicador y el selector no se puede abrir. */
  cargando?: boolean;
}

/** Con más opciones que este número, la lista incluye un buscador. */
const OPCIONES_PARA_BUSCADOR = 8;

/** Separación mínima, en píxeles, entre la lista y el borde de la ventana. */
const MARGEN_VENTANA = 12;

/** Separación, en píxeles, entre el control y su lista. */
const ESPACIO_CONTROL = 4;

/** Alto mínimo, en píxeles, que se deja a las opciones cuando la lista se achica para caber. */
const ALTURA_MINIMA_LISTA = 120;

const props = withDefaults(defineProps<Props>(), {
  id: undefined,
  etiqueta: undefined,
  obligatorio: false,
  placeholder: 'Seleccionar',
  ayuda: undefined,
  error: undefined,
  deshabilitado: false,
  cargando: false,
});

const valor = defineModel<ValorSelect>({ default: null });

const abierto = ref(false);
const consulta = ref('');
const indiceActivo = ref(-1);
const contenedor = ref<HTMLElement | null>(null);
const boton = ref<HTMLButtonElement | null>(null);
const panel = ref<HTMLElement | null>(null);
const lista = ref<HTMLElement | null>(null);
// La lista se abre hacia abajo; si ahí no cabe y arriba hay más lugar, se abre hacia arriba. Si no
// cabe completa, se limita su alto para que no salga de la ventana.
const abreHaciaArriba = ref(false);
const alturaMaximaLista = ref<number | null>(null);
// La lista se dibuja con posición fija, anclada al control: así no la recorta el contenedor donde esté el selector
// (una ventana o una tarjeta con desplazamiento) y se ve completa.
const anclaje = ref<{ izquierda: number; ancho: number; borde: number } | null>(null);
const buscador = ref<HTMLInputElement | null>(null);

const idGenerado = useId();
const bloqueado = computed(() => props.deshabilitado || props.cargando);
const idControl = computed(() => props.id ?? idGenerado);
const idLista = computed(() => `${idControl.value}-lista`);

const idDescripcion = computed(() => {
  if (props.error) {
    return `${idControl.value}-error`;
  }
  return props.ayuda ? `${idControl.value}-ayuda` : undefined;
});

const opcionSeleccionada = computed(() => props.opciones.find((o) => o.valor === valor.value));
const textoMostrado = computed(() => opcionSeleccionada.value?.etiqueta ?? props.placeholder);
const tieneBuscador = computed(() => props.opciones.length > OPCIONES_PARA_BUSCADOR);

// La búsqueda ignora mayúsculas y tildes: "ano" encuentra "Año".
function normalizar(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();
}

const opcionesVisibles = computed(() => {
  const buscado = normalizar(consulta.value.trim());
  if (!buscado) {
    return props.opciones;
  }
  return props.opciones.filter((o) => normalizar(o.etiqueta).includes(buscado));
});

function idOpcion(indice: number): string {
  return `${idLista.value}-${indice}`;
}

const idOpcionActiva = computed(() =>
  abierto.value && indiceActivo.value >= 0 ? idOpcion(indiceActivo.value) : undefined,
);

/** Primera opción habilitada desde `desde`, avanzando o retrocediendo; -1 si no hay ninguna. */
function buscarHabilitada(desde: number, paso: 1 | -1): number {
  const visibles = opcionesVisibles.value;
  for (let i = desde; i >= 0 && i < visibles.length; i += paso) {
    if (!visibles[i]?.deshabilitado) {
      return i;
    }
  }
  return -1;
}

function mover(paso: 1 | -1): void {
  const desde =
    indiceActivo.value < 0 && paso === -1
      ? opcionesVisibles.value.length - 1
      : indiceActivo.value + paso;
  const siguiente = buscarHabilitada(desde, paso);
  if (siguiente !== -1) {
    indiceActivo.value = siguiente;
    desplazarHastaActiva();
  }
}

function desplazarHastaActiva(): void {
  void nextTick(() => {
    const activa = idOpcionActiva.value ? document.getElementById(idOpcionActiva.value) : null;
    activa?.scrollIntoView?.({ block: 'nearest' });
  });
}

/**
 * Decide hacia dónde se abre la lista según el espacio libre en la ventana. Una lista que se sale
 * por abajo agranda el área desplazable de la página, y en una pantalla corta deja el contenido
 * cortado y el menú lateral a medias.
 */
function ubicarPanel(): void {
  const control = boton.value;
  if (!control || !panel.value || !lista.value) {
    return;
  }
  const rectangulo = control.getBoundingClientRect();
  anclar(rectangulo);
  const espacioAbajo = window.innerHeight - rectangulo.bottom - MARGEN_VENTANA;
  const espacioArriba = rectangulo.top - MARGEN_VENTANA;
  const alturaPanel = panel.value.offsetHeight;
  if (alturaPanel <= espacioAbajo) {
    return;
  }

  abreHaciaArriba.value = espacioArriba > espacioAbajo;
  anclar(rectangulo);
  const espacioDisponible = abreHaciaArriba.value ? espacioArriba : espacioAbajo;
  // Lo que ocupa el panel además de las opciones: el buscador y los bordes.
  const alturaFija = alturaPanel - lista.value.offsetHeight;
  alturaMaximaLista.value = Math.max(ALTURA_MINIMA_LISTA, espacioDisponible - alturaFija);
}

/** Coloca la lista pegada al control, debajo o encima según `abreHaciaArriba`. */
function anclar(rectangulo: DOMRect = boton.value!.getBoundingClientRect()): void {
  anclaje.value = {
    izquierda: rectangulo.left,
    ancho: rectangulo.width,
    borde: abreHaciaArriba.value
      ? window.innerHeight - rectangulo.top + ESPACIO_CONTROL
      : rectangulo.bottom + ESPACIO_CONTROL,
  };
}

/** Si la página o una ventana se desplaza o cambia de tamaño con la lista abierta, la lista sigue al control. */
function seguirAlControl(): void {
  if (abierto.value && boton.value) {
    anclar();
  }
}

const estiloPanel = computed(() => {
  const a = anclaje.value;
  if (!a) {
    return undefined;
  }
  return {
    left: `${a.izquierda}px`,
    width: `${a.ancho}px`,
    ...(abreHaciaArriba.value ? { bottom: `${a.borde}px` } : { top: `${a.borde}px` }),
  };
});

async function abrir(): Promise<void> {
  if (bloqueado.value || abierto.value) {
    return;
  }
  consulta.value = '';
  abreHaciaArriba.value = false;
  alturaMaximaLista.value = null;
  abierto.value = true;
  const indiceElegido = opcionesVisibles.value.findIndex((o) => o.valor === valor.value);
  indiceActivo.value = indiceElegido >= 0 ? indiceElegido : buscarHabilitada(0, 1);

  await nextTick();
  ubicarPanel();
  if (tieneBuscador.value) {
    buscador.value?.focus();
  }
  desplazarHastaActiva();
}

function cerrar(devolverFoco = true): void {
  if (!abierto.value) {
    return;
  }
  abierto.value = false;
  anclaje.value = null;
  consulta.value = '';
  indiceActivo.value = -1;
  if (devolverFoco) {
    boton.value?.focus();
  }
}

function seleccionar(opcion: OpcionSelect): void {
  if (opcion.deshabilitado) {
    return;
  }
  valor.value = opcion.valor;
  cerrar();
}

function seleccionarActiva(): void {
  const activa = opcionesVisibles.value[indiceActivo.value];
  if (activa) {
    seleccionar(activa);
  }
}

function handleAlternar(): void {
  if (abierto.value) {
    cerrar();
  } else {
    void abrir();
  }
}

function teclaFlecha(evento: KeyboardEvent): void {
  evento.preventDefault();
  if (abierto.value) {
    mover(evento.key === 'ArrowDown' ? 1 : -1);
  } else {
    void abrir();
  }
}

function teclaInicioFin(evento: KeyboardEvent): void {
  // Con buscador, Inicio y Fin mueven el cursor del texto, no la opción activa.
  if (abierto.value && !tieneBuscador.value) {
    evento.preventDefault();
    indiceActivo.value =
      evento.key === 'Home'
        ? buscarHabilitada(0, 1)
        : buscarHabilitada(opcionesVisibles.value.length - 1, -1);
    desplazarHastaActiva();
  }
}

function teclaEnter(evento: KeyboardEvent): void {
  if (abierto.value) {
    evento.preventDefault();
    seleccionarActiva();
  }
}

function teclaEspacio(evento: KeyboardEvent): void {
  // En el buscador el espacio es parte del texto.
  if (abierto.value && !tieneBuscador.value) {
    evento.preventDefault();
    seleccionarActiva();
  }
}

function teclaEscape(evento: KeyboardEvent): void {
  if (abierto.value) {
    // No se propaga para que un modal que contenga la lista no se cierre con la misma tecla.
    evento.preventDefault();
    evento.stopPropagation();
    cerrar();
  }
}

function handleTeclas(evento: KeyboardEvent): void {
  switch (evento.key) {
    case 'ArrowDown':
    case 'ArrowUp':
      teclaFlecha(evento);
      break;
    case 'Home':
    case 'End':
      teclaInicioFin(evento);
      break;
    case 'Enter':
      teclaEnter(evento);
      break;
    case ' ':
      teclaEspacio(evento);
      break;
    case 'Escape':
      teclaEscape(evento);
      break;
    case 'Tab':
      cerrar(false);
      break;
  }
}

function handleClicFuera(evento: Event): void {
  const destino = evento.target;
  if (abierto.value && destino instanceof Node && !contenedor.value?.contains(destino)) {
    cerrar(false);
  }
}

watch(consulta, () => {
  indiceActivo.value = buscarHabilitada(0, 1);
});

watch(bloqueado, (estaBloqueado) => {
  if (estaBloqueado) {
    cerrar(false);
  }
});

onMounted(() => {
  document.addEventListener('pointerdown', handleClicFuera);
  window.addEventListener('resize', seguirAlControl);
  window.addEventListener('scroll', seguirAlControl, true);
});
onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', handleClicFuera);
  window.removeEventListener('resize', seguirAlControl);
  window.removeEventListener('scroll', seguirAlControl, true);
});
</script>

<template>
  <BaseCampo
    :id-control="idControl"
    :etiqueta="etiqueta"
    :obligatorio="obligatorio"
    :ayuda="ayuda"
    :error="error"
  >
    <div ref="contenedor" class="base-select">
      <button
        :id="idControl"
        ref="boton"
        type="button"
        class="base-select__control"
        :class="{
          'base-select__control--error': error,
          'base-select__control--vacio': !opcionSeleccionada,
        }"
        role="combobox"
        aria-haspopup="listbox"
        :aria-expanded="abierto"
        :aria-controls="idLista"
        :aria-activedescendant="tieneBuscador ? undefined : idOpcionActiva"
        :aria-invalid="error ? 'true' : undefined"
        :aria-required="obligatorio ? 'true' : undefined"
        :aria-describedby="idDescripcion"
        :disabled="bloqueado"
        :aria-busy="cargando ? 'true' : undefined"
        @click="handleAlternar"
        @keydown="handleTeclas"
      >
        <span class="base-select__texto">{{ textoMostrado }}</span>
        <BaseBadgeEstado
          v-if="opcionSeleccionada?.insignia"
          v-bind="opcionSeleccionada.insignia"
          class="base-select__insignia"
        />
        <LoaderCircle
          v-if="cargando"
          class="base-select__flecha base-select__giro"
          aria-hidden="true"
        />
        <ChevronDown v-else class="base-select__flecha" aria-hidden="true" />
      </button>

      <div
        v-if="abierto"
        ref="panel"
        class="base-select__panel"
        :class="{ 'base-select__panel--arriba': abreHaciaArriba }"
        :style="estiloPanel"
      >
        <div v-if="tieneBuscador" class="base-select__busqueda">
          <Search class="base-select__icono-busqueda" aria-hidden="true" />
          <input
            ref="buscador"
            v-model="consulta"
            type="search"
            class="base-select__buscador"
            placeholder="Buscar"
            aria-label="Buscar opción"
            autocomplete="off"
            :aria-controls="idLista"
            :aria-activedescendant="idOpcionActiva"
            @keydown="handleTeclas"
          />
        </div>

        <ul
          :id="idLista"
          ref="lista"
          class="base-select__lista"
          role="listbox"
          :aria-label="etiqueta ?? placeholder"
          :style="alturaMaximaLista === null ? undefined : { maxHeight: `${alturaMaximaLista}px` }"
        >
          <li
            v-for="(opcion, indice) in opcionesVisibles"
            :id="idOpcion(indice)"
            :key="opcion.valor"
            class="base-select__opcion"
            :class="{
              'base-select__opcion--activa': indice === indiceActivo,
              'base-select__opcion--seleccionada': opcion.valor === valor,
              'base-select__opcion--deshabilitada': opcion.deshabilitado,
            }"
            role="option"
            :aria-selected="opcion.valor === valor"
            :aria-disabled="opcion.deshabilitado ? 'true' : undefined"
            @mousedown.prevent
            @mousemove="indiceActivo = indice"
            @click="seleccionar(opcion)"
          >
            <span class="base-select__texto-opcion">{{ opcion.etiqueta }}</span>
            <span v-if="opcion.insignia || opcion.valor === valor" class="base-select__extra">
              <BaseBadgeEstado v-if="opcion.insignia" v-bind="opcion.insignia" />
              <Check v-if="opcion.valor === valor" class="base-select__marca" aria-hidden="true" />
            </span>
          </li>
          <li v-if="opcionesVisibles.length === 0" class="base-select__vacio" role="presentation">
            Sin resultados
          </li>
        </ul>
      </div>
    </div>
  </BaseCampo>
</template>

<style scoped>
.base-select {
  position: relative;
}

.base-select__control {
  display: flex;
  gap: var(--espaciado-sm);
  align-items: center;
  justify-content: space-between;
  width: 100%;
  height: var(--alto-control);
  padding: 0 var(--espaciado-md);
  font-family: var(--fuente-base);
  font-size: var(--fuente-cuerpo);
  color: var(--color-texto);
  text-align: left;
  cursor: pointer;
  background-color: var(--color-fondo);
  border: 1px solid var(--color-borde-campo);
  border-radius: var(--radio-sm);
  transition:
    background-color var(--transicion-foco) ease-out,
    border-color var(--transicion-foco) ease-out,
    box-shadow var(--transicion-foco) ease-out;
}

.base-select__control--vacio {
  color: var(--color-placeholder);
}

.base-select__control:hover:not(:disabled):not([aria-expanded='true']) {
  border-color: var(--color-primario-35);
}

.base-select__control:focus-visible,
.base-select__control[aria-expanded='true'] {
  outline: none;
  background-color: var(--color-superficie);
  border-color: var(--color-primario);
  box-shadow: var(--anillo-foco);
}

.base-select__control--error,
.base-select__control--error:hover:not(:disabled) {
  background-color: var(--color-error-5);
  border-color: var(--color-error);
}

.base-select__control--error:focus-visible,
.base-select__control--error[aria-expanded='true'] {
  background-color: var(--color-error-5);
  border-color: var(--color-error);
  box-shadow: 0 0 0 3px var(--color-error-15);
}

.base-select__control:disabled {
  color: var(--color-deshabilitado-texto);
  cursor: not-allowed;
  background-color: var(--color-superficie-neutra);
  border-color: var(--color-borde);
}

.base-select__texto {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.base-select__insignia {
  flex-shrink: 0;
}

.base-select__flecha {
  flex-shrink: 0;
  width: var(--icono-md);
  height: var(--icono-md);
  color: var(--color-texto-secundario);
  transition: transform var(--transicion-foco) ease-out;
}

.base-select__control[aria-expanded='true'] .base-select__flecha:not(.base-select__giro) {
  transform: rotate(180deg);
}

.base-select__giro {
  animation: base-select-giro 1s linear infinite;
}

@keyframes base-select-giro {
  to {
    transform: rotate(360deg);
  }
}

@media (prefers-reduced-motion: reduce) {
  .base-select__control,
  .base-select__flecha {
    transition: none;
  }

  .base-select__giro {
    animation-duration: 3s;
  }
}

.base-select__panel {
  position: fixed;
  z-index: var(--capa-dropdown);
  min-width: 200px;
  background-color: var(--color-superficie);
  border: none;
  border-radius: var(--radio-md);
  box-shadow: var(--sombra-dropdown);
}

/* Sin espacio debajo del selector, la lista se abre por encima. */

.base-select__busqueda {
  position: relative;
  padding: var(--espaciado-xs);
  margin-bottom: var(--espaciado-xs);
  border-bottom: 1px solid var(--color-borde-suave);
}

.base-select__icono-busqueda {
  position: absolute;
  top: 50%;
  left: calc(var(--espaciado-xs) + var(--espaciado-md));
  width: var(--icono-md);
  height: var(--icono-md);
  color: var(--color-icono-utilitario);
  pointer-events: none;
  transform: translateY(-50%);
}

.base-select__buscador {
  width: 100%;
  height: var(--alto-control);
  padding: 0 var(--espaciado-md) 0 var(--espaciado-4xl);
  font-family: var(--fuente-base);
  font-size: var(--fuente-secundario);
  color: var(--color-texto);
  background-color: var(--color-superficie);
  border: 1px solid var(--color-borde-campo);
  border-radius: var(--radio-sm);
}

.base-select__buscador::placeholder {
  color: var(--color-placeholder);
}

.base-select__buscador:focus {
  outline: none;
  border-color: var(--color-primario);
  box-shadow: var(--anillo-foco);
}

.base-select__lista {
  max-height: 280px;
  padding: var(--espaciado-xs);
  margin: 0;
  overflow-y: auto;
  list-style: none;
}

.base-select__opcion {
  display: flex;
  gap: var(--espaciado-sm);
  align-items: center;
  justify-content: space-between;
  min-height: var(--alto-control);
  padding: 0 var(--espaciado-md);
  font-size: var(--fuente-cuerpo);
  color: var(--color-texto);
  cursor: pointer;
  border-radius: var(--radio-sm);
  transition: background-color var(--transicion-hover) ease-out;
}

.base-select__opcion--activa {
  background-color: var(--color-primario-8);
}

.base-select__opcion--seleccionada {
  font-weight: var(--peso-medio);
  color: var(--color-primario);
  background-color: var(--color-primario-10);
}

.base-select__opcion--deshabilitada {
  color: var(--color-deshabilitado-texto);
  cursor: not-allowed;
  background-color: transparent;
}

.base-select__texto-opcion {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.base-select__extra {
  display: flex;
  flex-shrink: 0;
  gap: var(--espaciado-sm);
  align-items: center;
}

.base-select__marca {
  flex-shrink: 0;
  width: var(--icono-md);
  height: var(--icono-md);
  color: var(--color-primario);
}

.base-select__vacio {
  padding: var(--espaciado-lg);
  font-size: var(--fuente-secundario);
  color: var(--color-texto-secundario);
  text-align: center;
}
</style>
