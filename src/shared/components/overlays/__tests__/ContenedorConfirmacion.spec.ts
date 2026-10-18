import { mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, describe, expect, it } from 'vitest';
import { nextTick } from 'vue';

import { useConfirmar } from '../../../composables/useConfirmar';
import ContenedorConfirmacion from '../ContenedorConfirmacion.vue';

const montados: ReturnType<typeof mount>[] = [];

// El modal se dibuja en el body (Teleport), por eso se consulta `document`.
function montar() {
  const pinia = createPinia();
  setActivePinia(pinia);
  montados.push(mount(ContenedorConfirmacion, { global: { plugins: [pinia] } }));
  return useConfirmar();
}

function boton(texto: string): HTMLButtonElement {
  const encontrado = Array.from(document.body.querySelectorAll('button')).find(
    (b) => b.textContent?.trim() === texto,
  );
  return encontrado as HTMLButtonElement;
}

afterEach(() => {
  montados.splice(0).forEach((w) => w.unmount());
  document.body.innerHTML = '';
  document.body.style.overflow = '';
});

describe('ContenedorConfirmacion + useConfirmar', () => {
  it('no muestra nada mientras nadie pide confirmación', () => {
    montar();

    expect(document.body.querySelector('[role="alertdialog"]')).toBeNull();
  });

  it('muestra la confirmación solicitada con sus textos', async () => {
    const confirmar = montar();

    void confirmar({ titulo: 'Eliminar curso', mensaje: '¿Seguro?', textoConfirmar: 'Eliminar' });
    await nextTick();

    expect(document.body.textContent).toContain('Eliminar curso');
    expect(document.body.textContent).toContain('¿Seguro?');
    expect(boton('Eliminar')).toBeDefined();
  });

  it('devuelve true cuando el usuario confirma y cierra el modal', async () => {
    const confirmar = montar();
    const respuesta = confirmar({ titulo: 'Aprobar', mensaje: '¿Aprobar?', textoConfirmar: 'Sí' });
    await nextTick();

    boton('Sí').click();

    await expect(respuesta).resolves.toBe(true);
    await nextTick();
    expect(document.body.querySelector('[role="alertdialog"]')).toBeNull();
  });

  it('devuelve false cuando el usuario cancela', async () => {
    const confirmar = montar();
    const respuesta = confirmar({ titulo: 'Aprobar', mensaje: '¿Aprobar?' });
    await nextTick();

    boton('Cancelar').click();

    await expect(respuesta).resolves.toBe(false);
  });
});
