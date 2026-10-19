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

/**
 * Comportamiento común de un diálogo que bloquea la pantalla (modal o panel lateral): mientras está
 * abierto bloquea el scroll de la página, lleva el foco adentro (al elemento con `data-autofocus` o
 * al primero enfocable) y, al cerrarse, lo devuelve al elemento que lo abrió (Estándar GUI v3.0).
 */
export function useDialogoModal(
  abierto: Ref<boolean>,
  dialogo: Ref<HTMLElement | null>,
): UsoDialogoModal {
  let elementoPrevio: HTMLElement | null = null;
  let bloqueando = false;

  function obtenerEnfocables(): HTMLElement[] {
    return Array.from(dialogo.value?.querySelectorAll<HTMLElement>(SELECTOR_ENFOCABLES) ?? []);
  }

  function enfocarInicial(): void {
    const preferido = dialogo.value?.querySelector<HTMLElement>('[data-autofocus]');
    (preferido ?? obtenerEnfocables()[0] ?? dialogo.value)?.focus();
  }

  function atraparTab(evento: KeyboardEvent): void {
    if (evento.key !== 'Tab') {
      return;
    }

    const enfocables = obtenerEnfocables();
    const primero = enfocables[0];
    const ultimo = enfocables[enfocables.length - 1];
    if (!primero || !ultimo) {
      evento.preventDefault();
      return;
    }
    const activo = document.activeElement;

    if (evento.shiftKey && (activo === primero || activo === dialogo.value)) {
      evento.preventDefault();
      ultimo.focus();
    } else if (!evento.shiftKey && activo === ultimo) {
      evento.preventDefault();
      primero.focus();
    }
  }

  function alAbrir(): void {
    elementoPrevio = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    bloquearScroll();
    bloqueando = true;
    void nextTick(enfocarInicial);
  }

  function alCerrar(): void {
    if (bloqueando) {
      liberarScroll();
      bloqueando = false;
    }
    elementoPrevio?.focus();
    elementoPrevio = null;
  }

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

  return { atraparTab };
}
