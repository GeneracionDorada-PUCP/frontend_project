import { mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, ref, type Ref } from 'vue';

import { useConfirmacionStore } from '@/shared/stores/useConfirmacionStore';

import { useConfirmarSalida } from '../useConfirmarSalida';

type Guarda = () => boolean | Promise<boolean>;
const guardas = vi.hoisted(() => [] as Guarda[]);

vi.mock('vue-router', async (importarOriginal) => ({
  ...(await importarOriginal<typeof import('vue-router')>()),
  onBeforeRouteLeave: (guarda: Guarda) => {
    guardas.push(guarda);
  },
}));

const montados: ReturnType<typeof mount>[] = [];

function montar(hayCambios: Ref<boolean>) {
  const Anfitrion = defineComponent({
    setup() {
      useConfirmarSalida(hayCambios);
      return () => h('div');
    },
  });
  const wrapper = mount(Anfitrion);
  montados.push(wrapper);
  return wrapper;
}

describe('useConfirmarSalida', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    guardas.length = 0;
  });

  afterEach(() => {
    montados.splice(0).forEach((m) => m.unmount());
  });

  it('S1: sin datos ingresados deja salir sin preguntar', () => {
    montar(ref(false));

    expect(guardas[0]!()).toBe(true);
    expect(useConfirmacionStore().solicitud).toBeNull();
  });

  it('S1: con datos pregunta «¿Salir sin guardar?» y espera la respuesta', async () => {
    montar(ref(true));

    const salida = guardas[0]!() as Promise<boolean>;
    const solicitud = useConfirmacionStore().solicitud!;

    expect(solicitud.opciones).toMatchObject({
      titulo: '¿Salir sin guardar?',
      textoConfirmar: 'Salir sin guardar',
      textoCancelar: 'Seguir editando',
      peligro: true,
    });
    useConfirmacionStore().responder(true);
    expect(await salida).toBe(true);
  });

  it('S1: «Seguir editando» cancela la salida', async () => {
    montar(ref(true));

    const salida = guardas[0]!() as Promise<boolean>;
    useConfirmacionStore().responder(false);

    expect(await salida).toBe(false);
  });

  it('S1: al cerrar la pestaña con datos el navegador pide su confirmación, y sin datos no', () => {
    const hayCambios = ref(true);
    const wrapper = montar(hayCambios);

    const conDatos = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(conDatos);
    expect(conDatos.defaultPrevented).toBe(true);

    hayCambios.value = false;
    const sinDatos = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(sinDatos);
    expect(sinDatos.defaultPrevented).toBe(false);

    wrapper.unmount();
    hayCambios.value = true;
    const desmontado = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(desmontado);
    expect(desmontado.defaultPrevented).toBe(false);
  });
});
