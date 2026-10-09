import { mount } from '@vue/test-utils';
import { defineComponent, h } from 'vue';
import { createMemoryHistory, createRouter } from 'vue-router';
import { describe, expect, it } from 'vitest';

import AppSidebar from '../AppSidebar.vue';

const Vacio = defineComponent({ render: () => h('div') });

function crearRouter() {
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      {
        path: '/notas',
        name: 'notas',
        component: Vacio,
        meta: { titulo: 'Notas', roles: ['DOCENTE'], menu: true, orden: 2 },
      },
      {
        path: '/inicio',
        name: 'inicio',
        component: Vacio,
        meta: { titulo: 'Inicio', roles: ['DOCENTE', 'TUTOR'], menu: true, orden: 1 },
      },
      {
        path: '/oculta',
        name: 'oculta',
        component: Vacio,
        meta: { titulo: 'Oculta', roles: ['DOCENTE'] },
      },
    ],
  });
}

function montar(rol: string | null) {
  return mount(AppSidebar, {
    props: { nombreInstitucion: 'Colegio de Prueba', rol },
    global: { plugins: [crearRouter()] },
  });
}

function textosDelMenu(rol: string | null): string[] {
  return montar(rol)
    .findAll('.app-sidebar__enlace')
    .map((enlace) => enlace.text());
}

describe('AppSidebar', () => {
  it('muestra el nombre de la institución', () => {
    expect(montar('DOCENTE').text()).toContain('Colegio de Prueba');
  });

  it('muestra las opciones del rol ordenadas por `meta.orden`', () => {
    expect(textosDelMenu('DOCENTE')).toEqual(['Inicio', 'Notas']);
  });

  it('oculta las opciones que el rol no puede visitar', () => {
    expect(textosDelMenu('TUTOR')).toEqual(['Inicio']);
  });

  it('no muestra opciones restringidas cuando no hay rol', () => {
    expect(textosDelMenu(null)).toEqual([]);
  });

  it('no muestra las rutas sin `meta.menu`', () => {
    expect(textosDelMenu('DOCENTE')).not.toContain('Oculta');
  });
});
