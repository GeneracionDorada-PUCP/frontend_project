<script setup lang="ts">
import { Ban, Ellipsis, LoaderCircle, LockOpen } from '@lucide/vue';
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue';

import { useBloqueoUsuario } from '../composables/useBloqueoUsuario';
import { useBloqueoStore } from '../stores/bloqueoStore';
import { textoMotivoBloqueo } from '../utils/bloqueo';
import { posicionarMenu, type PosicionMenu } from '../utils/posicionMenu';

/** Atajo de la fila: lo que el botón de la pestaña abría antes, ahora dentro del menú. */
export interface AccionMenu {
  clave: string;
  etiqueta: string;
  /** Va tras el separador, junto al bloqueo, y no con los atajos de arriba. */
  alFinal?: boolean;
}

const props = withDefaults(
  defineProps<{
    personaId: string;
    nombre: string;
    acciones: AccionMenu[];
    /** Las pestañas sin cuenta de acceso (estudiantes) no ofrecen el bloqueo. */
    mostrarBloqueo?: boolean;
  }>(),
  { mostrarBloqueo: true },
);

const emit = defineEmits<{ accion: [clave: string]; bloqueoCambiado: [] }>();

const bloqueo = useBloqueoStore();
const { cambiarBloqueo } = useBloqueoUsuario();

const raiz = ref<HTMLElement | null>(null);
const lista = ref<HTMLElement | null>(null);
const abierto = ref(false);
/** Dónde se dibuja el menú en la ventana; mientras no se mide, queda oculto fuera de vista. */
const posicion = ref<PosicionMenu | null>(null);
const estiloLista = computed(() =>
  posicion.value
    ? { top: `${posicion.value.top}px`, left: `${posicion.value.left}px` }
    : { top: '0px', left: '0px', visibility: 'hidden' as const },
);

/** La opción de bloqueo solo existe si la persona tiene cuenta y hay una acción que hacerle. */
const vista = computed(() =>
  props.mostrarBloqueo && bloqueo.vista?.tieneCuenta && bloqueo.vista.accion !== null
    ? bloqueo.vista
    : null,
);
const esDesbloqueo = computed(() => vista.value?.accion === 'DESBLOQUEAR');

const atajos = computed(() => props.acciones.filter((accion) => !accion.alFinal));
const accionesFinales = computed(() => props.acciones.filter((accion) => accion.alFinal));
/** El grupo de abajo (acciones finales, «Verificando…» o el bloqueo) lleva un separador solo si existe. */
const hayGrupoFinal = computed(
  () =>
    accionesFinales.value.length > 0 || (props.mostrarBloqueo && bloqueo.cargando) || !!vista.value,
);

/** El menú vive en el body, fuera de la tabla: un clic dentro del botón o del menú no lo cierra. */
function cerrarSiClicFuera(evento: MouseEvent): void {
  const destino = evento.target as Node;
  if (!raiz.value?.contains(destino) && !lista.value?.contains(destino)) {
    cerrar();
  }
}

/** Mide el botón y el menú y lo coloca hacia abajo o hacia arriba según el espacio que quede. */
function posicionar(): void {
  const boton = raiz.value?.querySelector('button');
  if (!boton || !lista.value) {
    return;
  }
  const medida = lista.value.getBoundingClientRect();
  posicion.value = posicionarMenu(
    boton.getBoundingClientRect(),
    { ancho: medida.width, alto: medida.height },
    { ancho: window.innerWidth, alto: window.innerHeight },
  );
}

function cerrar(): void {
  abierto.value = false;
  posicion.value = null;
  document.removeEventListener('click', cerrarSiClicFuera);
  window.removeEventListener('scroll', posicionar, true);
  window.removeEventListener('resize', posicionar);
}

async function alternar(): Promise<void> {
  if (abierto.value) {
    cerrar();
    return;
  }
  abierto.value = true;
  document.addEventListener('click', cerrarSiClicFuera);
  // El menú sigue al botón si la página o la tabla se desplazan, o si cambia el tamaño de la ventana.
  window.addEventListener('scroll', posicionar, true);
  window.addEventListener('resize', posicionar);
  const carga = props.mostrarBloqueo ? bloqueo.cargar(props.personaId) : Promise.resolve();
  await nextTick();
  posicionar();
  await carga;
}

/** La opción de bloqueo cambia la altura del menú: se vuelve a medir cuando aparece o se reemplaza. */
watch([() => bloqueo.cargando, vista], async () => {
  if (abierto.value) {
    await nextTick();
    posicionar();
  }
});

function elegir(clave: string): void {
  cerrar();
  emit('accion', clave);
}

async function cambiar(): Promise<void> {
  const vistaActual = vista.value;
  cerrar();
  if (vistaActual && (await cambiarBloqueo(props.personaId, props.nombre, vistaActual))) {
    emit('bloqueoCambiado');
  }
}

onBeforeUnmount(cerrar);
</script>

<template>
  <div ref="raiz" class="menu-acciones">
    <button
      type="button"
      class="menu-acciones__boton"
      aria-haspopup="menu"
      :aria-expanded="abierto ? 'true' : 'false'"
      :aria-label="`Más acciones de ${nombre}`"
      @click="alternar"
    >
      <Ellipsis aria-hidden="true" class="menu-acciones__icono" />
    </button>

    <Teleport to="body">
      <ul
        v-if="abierto"
        ref="lista"
        class="menu-acciones__lista"
        role="menu"
        :style="estiloLista"
        @keydown.esc="cerrar"
      >
        <li v-for="accion in atajos" :key="accion.clave" role="none">
          <button
            type="button"
            class="menu-acciones__opcion"
            role="menuitem"
            @click="elegir(accion.clave)"
          >
            {{ accion.etiqueta }}
          </button>
        </li>

        <li v-if="hayGrupoFinal" class="menu-acciones__separador" role="separator" />
        <li v-for="accion in accionesFinales" :key="accion.clave" role="none">
          <button
            type="button"
            class="menu-acciones__opcion"
            role="menuitem"
            @click="elegir(accion.clave)"
          >
            {{ accion.etiqueta }}
          </button>
        </li>

        <template v-if="mostrarBloqueo && bloqueo.cargando">
          <li role="none">
            <button
              type="button"
              role="menuitem"
              class="menu-acciones__opcion menu-acciones__opcion--cargando"
              disabled
              aria-busy="true"
            >
              <LoaderCircle aria-hidden="true" class="menu-acciones__icono menu-acciones__giro" />
              Verificando…
            </button>
          </li>
        </template>

        <template v-if="vista">
          <li role="none">
            <button
              type="button"
              role="menuitem"
              class="menu-acciones__opcion"
              :class="
                esDesbloqueo
                  ? 'menu-acciones__opcion--desbloquear'
                  : 'menu-acciones__opcion--bloquear'
              "
              :disabled="!vista.permitido"
              @click="cambiar"
            >
              <component
                :is="esDesbloqueo ? LockOpen : Ban"
                aria-hidden="true"
                class="menu-acciones__icono"
              />
              {{ esDesbloqueo ? 'Desbloquear usuario' : 'Bloquear usuario' }}
            </button>
            <p v-if="!vista.permitido" class="menu-acciones__razon">
              {{ textoMotivoBloqueo(vista.motivo) }}
            </p>
          </li>
        </template>
      </ul>
    </Teleport>
  </div>
</template>

<style scoped>
.menu-acciones {
  position: relative;
  display: inline-block;
}

.menu-acciones__boton {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  color: var(--color-texto-secundario);
  cursor: pointer;
  background: var(--color-superficie);
  border: 1px solid var(--color-campo-borde);
  border-radius: var(--radio-modal);
}

.menu-acciones__boton:hover,
.menu-acciones__boton[aria-expanded='true'] {
  color: var(--color-primario);
  border-color: var(--color-primario);
}

.menu-acciones__icono {
  width: 16px;
  height: 16px;
}

/* Fija en la ventana (no dentro de la tabla, que la recortaría); `top` y `left` los calcula el componente. */
.menu-acciones__lista {
  position: fixed;
  z-index: 1000;
  min-width: 220px;
  padding: var(--espacio-xs);
  margin: 0;
  list-style: none;
  background: var(--color-superficie);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio-modal);
  box-shadow: var(--sombra-tarjeta);
}

.menu-acciones__opcion {
  display: flex;
  gap: var(--espacio-sm);
  align-items: center;
  width: 100%;
  padding: var(--espacio-sm) var(--espacio-md);
  font-size: var(--texto-secundario);
  color: var(--color-texto);
  text-align: left;
  cursor: pointer;
  background: none;
  border: none;
  border-radius: var(--radio-modal);
}

.menu-acciones__opcion:hover:not(:disabled) {
  background: var(--color-campo-deshabilitado);
}

.menu-acciones__opcion--bloquear {
  color: var(--color-error);
}

.menu-acciones__opcion--desbloquear {
  color: var(--color-primario);
}

.menu-acciones__opcion:disabled {
  color: var(--color-texto-deshabilitado);
  cursor: not-allowed;
}

.menu-acciones__giro {
  animation: menu-acciones-giro 1s linear infinite;
}

@keyframes menu-acciones-giro {
  to {
    transform: rotate(360deg);
  }
}

@media (prefers-reduced-motion: reduce) {
  .menu-acciones__giro {
    animation: none;
  }
}

.menu-acciones__separador {
  height: 1px;
  margin: var(--espacio-xs) 0;
  background: var(--color-borde);
}

.menu-acciones__razon {
  padding: 0 var(--espacio-md) var(--espacio-sm);
  margin: 0;
  font-size: var(--texto-pequeno);
  color: var(--color-texto-secundario);
}
</style>
