import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { createMemoryHistory, createRouter } from 'vue-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useConfiguracionAcademicaStore } from '@/modules/academico/stores/configuracionAcademicaStore';
import ConfiguracionAcademicaView from '@/modules/academico/views/ConfiguracionAcademicaView.vue';
import type { AnioEscolar } from '@/modules/estructura-escolar/types/EstructuraEscolar';
import BaseBadgeEstado from '@/shared/components/data/BaseBadgeEstado.vue';
import BaseLoader from '@/shared/components/feedback/BaseLoader.vue';
import BaseSelect from '@/shared/components/forms/BaseSelect.vue';
import { useNotificacionesStore } from '@/shared/stores/useNotificacionesStore';

const ANIOS: AnioEscolar[] = [
  { id: 'a2026', anio: 2026, activo: 'ACTIVO' },
  { id: 'a2027', anio: 2027, activo: 'POR_ABRIR' },
];

const montados: VueWrapper[] = [];

async function montar(
  preparar: (store: ReturnType<typeof useConfiguracionAcademicaStore>) => void = () => undefined,
) {
  const pinia = createPinia();
  setActivePinia(pinia);
  const store = useConfiguracionAcademicaStore();
  store.anios = ANIOS;
  store.anioSeleccionadoId = 'a2027';
  preparar(store);
  vi.spyOn(store, 'inicializar').mockResolvedValue(undefined);

  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/inicio', name: 'inicio', component: { template: '<div />' } },
      { path: '/config', name: 'director-administracion', component: { template: '<div />' } },
      {
        path: '/acad',
        name: 'director-configuracion-academica',
        component: { template: '<div />' },
      },
    ],
  });
  await router.push({ name: 'director-configuracion-academica', query: { anio: 'a2027' } });
  const wrapper = mount(ConfiguracionAcademicaView, {
    global: {
      plugins: [pinia, router],
      stubs: {
        PasoEvaluacion: true,
        PasoPeriodosAcademicos: true,
        PasoComponentes: true,
        PasoResumen: true,
        StepperAsistente: true,
      },
    },
    attachTo: document.body,
  });
  montados.push(wrapper);
  await flushPromises();
  return { wrapper, router, store };
}

function botonVolver(wrapper: VueWrapper) {
  return wrapper.findAll('button').find((b) => b.text().includes('Volver a Configuración'));
}

beforeEach(() => {
  vi.restoreAllMocks();
});

afterEach(() => {
  montados.splice(0).forEach((w) => w.unmount());
  document.body.innerHTML = '';
});

describe('ConfiguracionAcademicaView: cabecera', () => {
  it('el año se elige con el selector base y cada año trae su estado como pastilla', async () => {
    const { wrapper } = await montar();

    const selector = wrapper.getComponent(BaseSelect);

    expect(selector.props('etiqueta')).toBe('Año escolar');
    expect(selector.props('opciones')).toEqual([
      expect.objectContaining({ valor: 'a2026', etiqueta: '2026' }),
      expect.objectContaining({ valor: 'a2027', etiqueta: '2027' }),
    ]);
    expect(selector.props('opciones').map((o) => o.insignia?.etiqueta)).toEqual([
      'Activo',
      'Por abrir',
    ]);
    expect(wrapper.find('select').exists()).toBe(false);
  });

  it('el año no se repite en el título: ya está en el selector', async () => {
    const { wrapper } = await montar();

    expect(wrapper.get('h1').text()).toContain('Configuración académica');
    expect(wrapper.get('h1').text()).not.toContain('2027');
  });

  it('cambiar el año con el selector lo elige y lo deja en la dirección', async () => {
    const { wrapper, router, store } = await montar();
    const elegir = vi.spyOn(store, 'seleccionarAnio').mockResolvedValue(undefined);

    wrapper.getComponent(BaseSelect).vm.$emit('update:modelValue', 'a2026');
    await flushPromises();

    expect(elegir).toHaveBeenCalledWith('a2026');
    expect(router.currentRoute.value.query.anio).toBe('a2026');
  });

  it('un año por abrir se rotula «Edición en curso» y uno bloqueado «Solo lectura»', async () => {
    const { wrapper } = await montar();
    expect(wrapper.findAllComponents(BaseBadgeEstado).map((b) => b.text())).toContain(
      'Edición en curso',
    );

    const bloqueado = await montar((store) => {
      store.configuracion = { bloqueado: true } as never;
    });
    expect(bloqueado.wrapper.findAllComponents(BaseBadgeEstado).map((b) => b.text())).toContain(
      'Solo lectura',
    );
  });
});

describe('ConfiguracionAcademicaView: estados y salida', () => {
  it('mientras carga muestra el loader estándar', async () => {
    const { wrapper } = await montar((store) => {
      store.cargando = true;
    });

    expect(wrapper.getComponent(BaseLoader).text()).toContain('Cargando configuración');
  });

  it('no hay botón «Salir»: la salida es «Volver a Configuración» y lleva al panel del Director', async () => {
    const { wrapper, router } = await montar();

    expect(wrapper.findAll('button').some((b) => b.text() === 'Salir')).toBe(false);
    await botonVolver(wrapper)!.trigger('click');
    await flushPromises();

    expect(router.currentRoute.value.name).toBe('director-administracion');
  });

  it('«Cancelar» del primer paso también vuelve a Configuración', async () => {
    const { wrapper, router } = await montar((store) => {
      store.configuracion = {} as never;
    });

    wrapper.findComponent({ name: 'PasoEvaluacion' }).vm.$emit('cancelar');
    await flushPromises();

    expect(router.currentRoute.value.name).toBe('director-administracion');
  });

  it('al finalizar avisa «Cambios guardados» con el aviso estándar', async () => {
    const { wrapper } = await montar((store) => {
      store.configuracion = {} as never;
    });
    wrapper.findComponent({ name: 'StepperAsistente' }).vm.$emit('ir-a-paso', 4);
    await flushPromises();

    wrapper.findComponent({ name: 'PasoResumen' }).vm.$emit('finalizado');
    await flushPromises();

    expect(useNotificacionesStore().cola[0]?.mensaje).toContain('Cambios guardados');
    expect(wrapper.find('.guardado').exists()).toBe(false);
  });
});
