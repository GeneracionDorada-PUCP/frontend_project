import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import BaseToast from '../BaseToast.vue';

describe('BaseToast', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('muestra el mensaje', () => {
    const toast = mount(BaseToast, { props: { mensaje: 'Horario guardado', tipo: 'exito' } });

    expect(toast.text()).toContain('Horario guardado');
    expect(toast.classes()).toContain('base-toast--exito');
  });

  it('los errores usan rol alert y el resto status', () => {
    const error = mount(BaseToast, { props: { mensaje: 'x', tipo: 'error' } });
    const info = mount(BaseToast, { props: { mensaje: 'x', tipo: 'info' } });

    expect(error.attributes('role')).toBe('alert');
    expect(info.attributes('role')).toBe('status');
  });

  it('ofrece botón de cierre solo en error y advertencia', () => {
    const tipos = { exito: false, info: false, advertencia: true, error: true } as const;

    for (const [tipo, conBoton] of Object.entries(tipos)) {
      const toast = mount(BaseToast, {
        props: { mensaje: 'x', tipo: tipo as keyof typeof tipos },
      });
      expect(toast.find('.base-toast__cerrar').exists()).toBe(conBoton);
    }
  });

  it('emite `cerrar` al pulsar el botón', async () => {
    const toast = mount(BaseToast, { props: { mensaje: 'x', tipo: 'error' } });

    await toast.find('.base-toast__cerrar').trigger('click');

    expect(toast.emitted('cerrar')).toHaveLength(1);
  });

  it('se cierra sola al cumplirse la duración', () => {
    const toast = mount(BaseToast, { props: { mensaje: 'x', duracion: 4000 } });

    vi.advanceTimersByTime(3999);
    expect(toast.emitted('cerrar')).toBeUndefined();

    vi.advanceTimersByTime(1);
    expect(toast.emitted('cerrar')).toHaveLength(1);
  });

  it('con duración 0 permanece hasta que se cierre a mano', () => {
    const toast = mount(BaseToast, { props: { mensaje: 'x', duracion: 0 } });

    vi.advanceTimersByTime(60_000);

    expect(toast.emitted('cerrar')).toBeUndefined();
  });

  it('pausa el cierre mientras el mouse está encima y retoma el tiempo restante', async () => {
    const toast = mount(BaseToast, { props: { mensaje: 'x', duracion: 4000 } });

    vi.advanceTimersByTime(3000);
    await toast.trigger('mouseenter');
    vi.advanceTimersByTime(10_000);
    expect(toast.emitted('cerrar')).toBeUndefined();

    await toast.trigger('mouseleave');
    vi.advanceTimersByTime(999);
    expect(toast.emitted('cerrar')).toBeUndefined();

    vi.advanceTimersByTime(1);
    expect(toast.emitted('cerrar')).toHaveLength(1);
  });

  it('no emite `cerrar` si se desmonta antes de cumplirse el tiempo', () => {
    const toast = mount(BaseToast, { props: { mensaje: 'x', duracion: 4000 } });

    toast.unmount();
    vi.advanceTimersByTime(5000);

    expect(toast.emitted('cerrar')).toBeUndefined();
  });
});
