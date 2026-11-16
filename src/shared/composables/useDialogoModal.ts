import { nextTick, onBeforeUnmount, watch, type Ref } from 'vue';

// Cantidad de diálogos abiertos: el scroll de la página solo se libera al cerrar el último.
let dialogosAbiertos = 0;
let overflowPrevio = '';

function bloquearScroll(): void {
  if (dialogosAbiertos === 0) {
    overflowPrevio = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
  }
  dialogosAbiertos++;
}

function liberarScroll(): void {
  dialogosAbiertos = Math.max(0, dialogosAbiertos - 1);
  if (dialogosAbiertos === 0) {
    document.body.style.overflow = overflowPrevio;
  }
}

const SELECTOR_ENFOCABLES = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(',');

export interface UsoDialogoModal {
  /**
   * Mantiene el foco dentro del diálogo: Tab en el último elemento vuelve al primero y Mayús+Tab en
   * el primero va al último. Se llama desde el `keydown` del diálogo.
   */
  atraparTab: (evento: KeyboardEvent) => void;
}

/** Elementos del diálogo a los que se puede llegar con Tab. */
function obtenerEnfocables(dialogo: HTMLElement | null): HTMLElement[] {
  return Array.from(dialogo?.querySelectorAll<HTMLElement>(SELECTOR_ENFOCABLES) ?? []);
}

function enfocarInicial(dialogo: HTMLElement | null): void {
  const preferido = dialogo?.querySelector<HTMLElement>('[data-autofocus]');
  (preferido ?? obtenerEnfocables(dialogo)[0] ?? dialogo)?.focus();
}

function atraparTab(evento: KeyboardEvent, dialogo: HTMLElement | null): void {
  if (evento.key !== 'Tab') {
    return;
  }

  const enfocables = obtenerEnfocables(dialogo);
  const primero = enfocables[0];
  const ultimo = enfocables[enfocables.length - 1];
  if (!primero || !ultimo) {
    evento.preventDefault();
    return;
  }
  const activo = document.activeElement;

  if (evento.shiftKey && (activo === primero || activo === dialogo)) {
    evento.preventDefault();
    ultimo.focus();
  } else if (!evento.shiftKey && activo === ultimo) {
    evento.preventDefault();
    primero.focus();
  }
}

/**
 * Lo que ocurre al abrirse y al cerrarse el diálogo: bloquear o liberar el scroll y llevar el foco
 * adentro o devolverlo a quien lo abrió. Recuerda ese elemento y si este diálogo bloqueó el scroll.
 */
function crearControlDeApertura(dialogo: Ref<HTMLElement | null>): {
  alAbrir: () => void;
  alCerrar: () => void;
} {
  let elementoPrevio: HTMLElement | null = null;
  let bloqueando = false;

  function alAbrir(): void {
    elementoPrevio = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    bloquearScroll();
    bloqueando = true;
    void nextTick(() => enfocarInicial(dialogo.value));
  }

  function alCerrar(): void {
    if (bloqueando) {
      liberarScroll();
      bloqueando = false;
    }
    elementoPrevio?.focus();
    elementoPrevio = null;
  }

  return { alAbrir, alCerrar };
}

/**
 * Comportamiento común de un diálogo que bloquea la pantalla (modal o panel lateral): mientras está
 * abierto bloquea el scroll de la página, lleva el foco adentro (al elemento con `data-autofocus` o
 * al primero enfocable) y, al cerrarse, lo devuelve al elemento que lo abrió (Estándar GUI v3.0).
 */
export function useDialogoModal(
  abierto: Ref<boolean>,
  dialogo: Ref<HTMLElement | null>,
): UsoDialogoModal {
  const { alAbrir, alCerrar } = crearControlDeApertura(dialogo);

  watch(
    abierto,
    (ahoraAbierto, antes) => {
      if (ahoraAbierto) {
        alAbrir();
      } else if (antes) {
        alCerrar();
      }
    },
    { immediate: true },
  );

  onBeforeUnmount(() => {
    if (abierto.value) {
      alCerrar();
    }
  });

  return { atraparTab: (evento) => atraparTab(evento, dialogo.value) };
}
