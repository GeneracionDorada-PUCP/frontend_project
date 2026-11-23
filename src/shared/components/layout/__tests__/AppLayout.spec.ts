import { mount } from '@vue/test-utils';
import { createPinia } from 'pinia';
import { createMemoryHistory, createRouter } from 'vue-router';
import { describe, expect, it } from 'vitest';

import AppLayout from '../AppLayout.vue';

function montar(rolesDisponibles: string[] = []) {
  return mount(AppLayout, {
    props: {
      rolesDisponibles,
      nombreInstitucion: 'Colegio de Prueba',
      roles: ['DOCENTE'],
      usuarioNombre: 'María López',
      usuarioRol: 'Docente',
      anioEscolar: '2026',
    },
    slots: { default: '<p class="contenido-de-prueba">Contenido</p>' },
    global: {
      plugins: [createRouter({ history: createMemoryHistory(), routes: [] }), createPinia()],
    },
  });
}

describe('AppLayout', () => {
  it('muestra el contenido recibido en el slot', () => {
    expect(montar().find('.contenido-de-prueba').exists()).toBe(true);
  });

  it('muestra las iniciales, el nombre y el rol del usuario en el header', () => {
    const cabecera = montar().find('.app-header');

    expect(cabecera.find('.app-header__avatar').text()).toBe('ML');
    expect(cabecera.text()).toContain('María López');
    expect(cabecera.text()).toContain('Docente');
  });

  it('con un solo rol no muestra el selector de rol', () => {
    expect(montar().find('.app-header__select').exists()).toBe(false);
  });

  it('con varios roles muestra «Ver como» y avisa con `cambiarRol` al elegir otro', async () => {
    const layout = montar(['Docente', 'Apoderado']);
    const selector = layout.find('.app-header__select');

    expect(selector.findAll('option').map((o) => o.text())).toEqual(['Docente', 'Apoderado']);
    expect((selector.element as HTMLSelectElement).value).toBe('Docente');

    await selector.setValue('Apoderado');

    expect(layout.emitted('cambiarRol')).toEqual([['Apoderado']]);
  });

  it('abre el menú lateral con el botón y lo cierra al tocar el fondo', async () => {
    const layout = montar();
    const sidebar = layout.find('.app-layout__sidebar');

    await layout.find('.app-header__menu').trigger('click');
    expect(sidebar.classes()).toContain('app-layout__sidebar--abierto');

    await layout.find('.app-layout__fondo').trigger('click');
    expect(sidebar.classes()).not.toContain('app-layout__sidebar--abierto');
  });

  it('avisa con `cerrarSesion` cuando se pulsa Salir', async () => {
    const layout = montar();

    await layout.find('.app-header__salir').trigger('click');

    expect(layout.emitted('cerrarSesion')).toHaveLength(1);
  });
});
