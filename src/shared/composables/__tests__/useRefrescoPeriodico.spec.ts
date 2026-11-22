import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h } from 'vue';

import { useRefrescoPeriodico } from '../useRefrescoPeriodico';

const INTERVALO = 60_000;

/** Monta un componente que usa el refresco y devuelve lo que expone, junto con su envoltorio. */
function montar(refrescar: () => void | Promise<void>) {
  let marcarActualizado: () => void = () => undefined;
  const Componente = defineComponent({
    setup() {
      marcarActualizado = useRefrescoPeriodico(refrescar, INTERVALO).marcarActualizado;
      return () => h('div');
    },
  });
  const wrapper = mount(Componente);
  return { wrapper, marcarActualizado: () => marcarActualizado() };
}

function fijarVisibilidad(estado: 'visible' | 'hidden'): void {
  Object.defineProperty(document, 'visibilityState', { configurable: true, value: estado });
}

describe('useRefrescoPeriodico', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    fijarVisibilidad('visible');
  });

  afterEach(() => {
    vi.useRealTimers();
    fijarVisibilidad('visible');
  });

  it('CA-72: no refresca antes de que pase el intervalo y refresca cuando pasa', async () => {
    const refrescar = vi.fn<() => void>();
    const { wrapper } = montar(refrescar);

    await vi.advanceTimersByTimeAsync(INTERVALO - 1_000);
    expect(refrescar).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(INTERVALO);
    expect(refrescar).toHaveBeenCalledTimes(1);
    wrapper.unmount();
  });

  it('CA-72: sigue refrescando cada intervalo', async () => {
    const refrescar = vi.fn<() => void>();
    const { wrapper } = montar(refrescar);

    await vi.advanceTimersByTimeAsync(INTERVALO * 3 + 1_000);

    expect(refrescar.mock.calls.length).toBeGreaterThanOrEqual(3);
    wrapper.unmount();
  });

  it('CA-72: con la pestaña del navegador oculta no refresca', async () => {
    const refrescar = vi.fn<() => void>();
    const { wrapper } = montar(refrescar);
    fijarVisibilidad('hidden');

    await vi.advanceTimersByTimeAsync(INTERVALO * 3);

    expect(refrescar).not.toHaveBeenCalled();
    wrapper.unmount();
  });

  it('CA-72: al volver a la pestaña refresca enseguida si pasó más del intervalo', async () => {
    const refrescar = vi.fn<() => void>();
    const { wrapper } = montar(refrescar);
    fijarVisibilidad('hidden');
    await vi.advanceTimersByTimeAsync(INTERVALO * 2);

    fijarVisibilidad('visible');
    document.dispatchEvent(new Event('visibilitychange'));
    await vi.advanceTimersByTimeAsync(0);

    expect(refrescar).toHaveBeenCalledTimes(1);
    wrapper.unmount();
  });

  it('al volver a la pestaña no refresca si lo acaba de hacer', async () => {
    const refrescar = vi.fn<() => void>();
    const { wrapper } = montar(refrescar);

    document.dispatchEvent(new Event('visibilitychange'));
    await vi.advanceTimersByTimeAsync(0);

    expect(refrescar).not.toHaveBeenCalled();
    wrapper.unmount();
  });

  it('una carga manual reinicia la cuenta: no refresca justo después', async () => {
    const refrescar = vi.fn<() => void>();
    const { wrapper, marcarActualizado } = montar(refrescar);

    await vi.advanceTimersByTimeAsync(INTERVALO - 5_000);
    marcarActualizado();
    await vi.advanceTimersByTimeAsync(INTERVALO / 2);

    expect(refrescar).not.toHaveBeenCalled();
    wrapper.unmount();
  });

  it('no encadena refrescos: si el anterior sigue en curso, espera', async () => {
    let terminar: () => void = () => undefined;
    const refrescar = vi.fn<() => Promise<void>>().mockImplementation(
      () =>
        new Promise<void>((resolver) => {
          terminar = resolver;
        }),
    );
    const { wrapper } = montar(refrescar);

    await vi.advanceTimersByTimeAsync(INTERVALO * 3);
    expect(refrescar).toHaveBeenCalledTimes(1);

    terminar();
    await vi.advanceTimersByTimeAsync(INTERVALO + 1_000);
    expect(refrescar).toHaveBeenCalledTimes(2);
    wrapper.unmount();
  });

  it('un fallo al refrescar no detiene los siguientes refrescos', async () => {
    const refrescar = vi
      .fn<() => Promise<void>>()
      .mockRejectedValueOnce(new Error('sin conexión'))
      .mockResolvedValue(undefined);
    const { wrapper } = montar(refrescar);

    await vi.advanceTimersByTimeAsync(INTERVALO * 3);

    expect(refrescar.mock.calls.length).toBeGreaterThanOrEqual(2);
    wrapper.unmount();
  });

  it('al desmontar deja de refrescar', async () => {
    const refrescar = vi.fn<() => void>();
    const { wrapper } = montar(refrescar);
    wrapper.unmount();

    await vi.advanceTimersByTimeAsync(INTERVALO * 3);
    document.dispatchEvent(new Event('visibilitychange'));

    expect(refrescar).not.toHaveBeenCalled();
  });
});
