import { flushPromises, mount } from '@vue/test-utils';
import { createMemoryHistory, createRouter } from 'vue-router';
import { describe, expect, it } from 'vitest';

import BasePestanas from '@/shared/components/layout/BasePestanas.vue';

const CONTENIDO = [
  { valor: 'a', etiqueta: 'Docentes', insignia: 12 },
  { valor: 'b', etiqueta: 'Estudiantes' },
  { valor: 'c', etiqueta: 'Apoderados', deshabilitada: true },
  { valor: 'd', etiqueta: 'Administrativos' },
];

/** Último valor que emitió la barra. */
function ultimaEmision(wrapper: ReturnType<typeof montarContenido>): unknown[] | undefined {
  const emisiones = wrapper.emitted('update:modelValue') ?? [];
  return emisiones[emisiones.length - 1];
}

function montarContenido(modelValue = 'a') {
  return mount(BasePestanas, {
    props: { pestanas: CONTENIDO, modelValue, etiqueta: 'Tipos de persona' },
  });
}

describe('BasePestanas: modo contenido (cambia lo que se ve en la misma pantalla)', () => {
  it('es una lista de pestañas con nombre accesible y una sola seleccionada', () => {
    const wrapper = montarContenido('b');

    expect(wrapper.get('[role="tablist"]').attributes('aria-label')).toBe('Tipos de persona');
    const tabs = wrapper.findAll('[role="tab"]');
    expect(tabs.map((t) => t.text())).toEqual([
      'Docentes 12',
      'Estudiantes',
      'Apoderados',
      'Administrativos',
    ]);
    expect(tabs.map((t) => t.attributes('aria-selected'))).toEqual([
      'false',
      'true',
      'false',
      'false',
    ]);
  });

  it('solo la pestaña seleccionada entra en el orden del teclado', () => {
    const wrapper = montarContenido('b');

    expect(wrapper.findAll('[role="tab"]').map((t) => t.attributes('tabindex'))).toEqual([
      '-1',
      '0',
      '-1',
      '-1',
    ]);
  });

  it('al pulsar una pestaña emite su valor', async () => {
    const wrapper = montarContenido('a');

    await wrapper.findAll('[role="tab"]')[1]!.trigger('click');

    expect(wrapper.emitted('update:modelValue')).toEqual([['b']]);
  });

  it('pulsar la que ya está seleccionada no emite nada', async () => {
    const wrapper = montarContenido('a');

    await wrapper.findAll('[role="tab"]')[0]!.trigger('click');

    expect(wrapper.emitted('update:modelValue')).toBeUndefined();
  });

  it('una pestaña deshabilitada no se puede elegir', async () => {
    const wrapper = montarContenido('a');
    const tab = wrapper.findAll('[role="tab"]')[2]!;

    await tab.trigger('click');

    expect(tab.attributes('disabled')).toBeDefined();
    expect(wrapper.emitted('update:modelValue')).toBeUndefined();
  });

  it('las flechas mueven a la pestaña siguiente o anterior saltando las deshabilitadas', async () => {
    const wrapper = montarContenido('b');
    const tabs = wrapper.findAll('[role="tab"]');

    await tabs[1]!.trigger('keydown', { key: 'ArrowRight' });
    expect(ultimaEmision(wrapper)).toEqual(['d']);

    await tabs[1]!.trigger('keydown', { key: 'ArrowLeft' });
    expect(ultimaEmision(wrapper)).toEqual(['a']);
  });

  it('las flechas dan la vuelta en los extremos y Inicio/Fin saltan a los extremos', async () => {
    const wrapper = montarContenido('d');
    const tabs = wrapper.findAll('[role="tab"]');

    await tabs[3]!.trigger('keydown', { key: 'ArrowRight' });
    expect(ultimaEmision(wrapper)).toEqual(['a']);

    await tabs[3]!.trigger('keydown', { key: 'Home' });
    expect(ultimaEmision(wrapper)).toEqual(['a']);

    const desdeElInicio = montarContenido('a');
    await desdeElInicio.findAll('[role="tab"]')[0]!.trigger('keydown', { key: 'End' });
    expect(ultimaEmision(desdeElInicio)).toEqual(['d']);
  });

  it('muestra la insignia (por ejemplo, un conteo) junto a la etiqueta', () => {
    const wrapper = montarContenido();

    expect(wrapper.get('.base-pestanas__insignia').text()).toBe('12');
  });
});

describe('BasePestanas: modo ruta (cada pestaña es otra pantalla)', () => {
  async function montarRuta() {
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: '/uno', name: 'uno', component: { template: '<div />' } },
        { path: '/dos', name: 'dos', component: { template: '<div />' } },
      ],
    });
    await router.push('/dos');
    const wrapper = mount(BasePestanas, {
      props: {
        etiqueta: 'Secciones de asistencia',
        pestanas: [
          { valor: 'uno', etiqueta: 'Registro diario', to: { name: 'uno' } },
          { valor: 'dos', etiqueta: 'Reporte', to: { name: 'dos' } },
        ],
      },
      global: { plugins: [router] },
    });
    await flushPromises();
    return { wrapper, router };
  }

  it('es una navegación con enlaces y marca la pantalla actual', async () => {
    const { wrapper } = await montarRuta();

    expect(wrapper.get('nav').attributes('aria-label')).toBe('Secciones de asistencia');
    const enlaces = wrapper.findAll('a');
    expect(enlaces.map((a) => a.attributes('href'))).toEqual(['/uno', '/dos']);
    expect(enlaces[1]!.attributes('aria-current')).toBe('page');
    expect(enlaces[0]!.attributes('aria-current')).toBeUndefined();
    expect(wrapper.find('[role="tablist"]').exists()).toBe(false);
  });

  it('la pestaña activa y la inactiva se ven distintas', async () => {
    const { wrapper } = await montarRuta();

    const enlaces = wrapper.findAll('a');

    expect(enlaces[1]!.classes()).toContain('base-pestanas__pestana--activa');
    expect(enlaces[0]!.classes()).not.toContain('base-pestanas__pestana--activa');
  });
});
