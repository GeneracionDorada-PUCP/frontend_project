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

function montar(roles: string[]) {
  return mount(AppSidebar, {
    props: { nombreInstitucion: 'Colegio de Prueba', roles },
    global: { plugins: [crearRouter()] },
  });
}

function textosDelMenu(roles: string[]): string[] {
  return montar(roles)
    .findAll('.app-sidebar__enlace')
    .map((enlace) => enlace.text());
}

describe('AppSidebar', () => {
  it('muestra el nombre de la institución', () => {
    expect(montar(['DOCENTE']).text()).toContain('Colegio de Prueba');
  });

  it('muestra las opciones del rol ordenadas por `meta.orden`', () => {
    expect(textosDelMenu(['DOCENTE'])).toEqual(['Inicio', 'Notas']);
  });

  it('suma las opciones de todos los roles del usuario sin repetir las compartidas', () => {
    expect(textosDelMenu(['TUTOR', 'DOCENTE'])).toEqual(['Inicio', 'Notas']);
  });

  it('oculta las opciones que el rol no puede visitar', () => {
    expect(textosDelMenu(['TUTOR'])).toEqual(['Inicio']);
  });

  it('no muestra opciones restringidas cuando no hay roles', () => {
    expect(textosDelMenu([])).toEqual([]);
  });

  it('no muestra las rutas sin `meta.menu`', () => {
    expect(textosDelMenu(['DOCENTE'])).not.toContain('Oculta');
  });

  describe('opción activa', () => {
    function crearRouterConAjustes() {
      return createRouter({
        history: createMemoryHistory(),
        routes: [
          {
            path: '/notas',
            name: 'notas',
            component: Vacio,
            meta: { titulo: 'Notas', roles: ['DOCENTE'], menu: true, orden: 1 },
          },
          {
            path: '/inicio',
            name: 'inicio',
            component: Vacio,
            meta: { titulo: 'Inicio', roles: ['DOCENTE'], menu: true, orden: 2 },
          },
          {
            path: '/notas/ajustes',
            name: 'ajustes-notas',
            component: Vacio,
            meta: { titulo: 'Ajustes', roles: ['DOCENTE'], menuActivo: 'notas' },
          },
        ],
      });
    }

    async function activasEn(ruta: string): Promise<string[]> {
      const router = crearRouterConAjustes();
      await router.push(ruta);
      const wrapper = mount(AppSidebar, {
        props: { nombreInstitucion: 'Colegio de Prueba', roles: ['DOCENTE'] },
        global: { plugins: [router] },
      });
      return wrapper
        .findAll('.app-sidebar__enlace')
        .filter((enlace) =>
          enlace
            .classes()
            .some((clase) => clase === 'router-link-active' || clase.endsWith('--activo')),
        )
        .map((enlace) => enlace.text());
    }

    it('resalta la opción indicada en `meta.menuActivo` cuando la pantalla no está en el menú', async () => {
      expect(await activasEn('/notas/ajustes')).toEqual(['Notas']);
    });

    it('sin `meta.menuActivo` solo se resalta la opción que corresponde a la ruta', async () => {
      expect(await activasEn('/inicio')).toEqual(['Inicio']);
    });
  });
});
