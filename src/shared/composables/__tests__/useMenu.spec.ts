import { defineComponent, h, ref, type Ref } from 'vue';
import { mount } from '@vue/test-utils';
import { createMemoryHistory, createRouter, type RouteRecordRaw } from 'vue-router';
import { describe, expect, it } from 'vitest';

import { useMenu, type OpcionMenu } from '@/shared/composables/useMenu';

const Vacio = defineComponent({ render: () => h('div') });

/** Corre `useMenu` dentro de un componente con un router que tiene las rutas dadas. */
function menuPara(rutas: RouteRecordRaw[], roles: Ref<string[]>): Ref<OpcionMenu[]> {
  const router = createRouter({ history: createMemoryHistory(), routes: rutas });
  const resultado = ref<OpcionMenu[]>([]);
  const Anfitrion = defineComponent({
    setup() {
      const opciones = useMenu(roles);
      return () => {
        resultado.value = opciones.value;
        return h('div');
      };
    },
  });
  mount(Anfitrion, { global: { plugins: [router] } });
  return resultado;
}

describe('useMenu', () => {
  it('incluye solo las rutas con meta.menu, ordenadas por meta.orden', () => {
    const roles = ref(['Docente']);
    const menu = menuPara(
      [
        { path: '/b', name: 'b', component: Vacio, meta: { menu: true, orden: 2, titulo: 'B' } },
        { path: '/a', name: 'a', component: Vacio, meta: { menu: true, orden: 1, titulo: 'A' } },
        { path: '/oculta', name: 'oculta', component: Vacio, meta: { titulo: 'Oculta' } },
      ],
      roles,
    );

    expect(menu.value.map((o) => o.nombre)).toEqual(['a', 'b']);
  });

  it('usa el nombre de la ruta como título cuando no tiene meta.titulo', () => {
    const menu = menuPara(
      [{ path: '/a', name: 'sin-titulo', component: Vacio, meta: { menu: true } }],
      ref([]),
    );

    expect(menu.value).toEqual([{ nombre: 'sin-titulo', titulo: 'sin-titulo', hijos: [] }]);
  });

  it('muestra la opción si al menos uno de los roles del usuario puede visitarla', () => {
    const rutas: RouteRecordRaw[] = [
      { path: '/d', name: 'doc', component: Vacio, meta: { menu: true, roles: ['Docente'] } },
      { path: '/t', name: 'tut', component: Vacio, meta: { menu: true, roles: ['Tutor'] } },
      { path: '/p', name: 'pub', component: Vacio, meta: { menu: true } },
    ];

    expect(menuPara(rutas, ref(['Docente', 'Tutor'])).value.map((o) => o.nombre)).toEqual([
      'doc',
      'tut',
      'pub',
    ]);
    expect(menuPara(rutas, ref(['Estudiante'])).value.map((o) => o.nombre)).toEqual(['pub']);
  });

  it('meta.menuRoles tiene prioridad sobre meta.roles para decidir el menú', () => {
    const menu = menuPara(
      [
        {
          path: '/a',
          name: 'a',
          component: Vacio,
          meta: { menu: true, roles: ['Docente', 'Director'], menuRoles: ['Director'] },
        },
      ],
      ref(['Docente']),
    );

    expect(menu.value).toEqual([]);
  });

  it('agrupa bajo su padre las rutas con meta.menuPadre y suma los hijos virtuales', () => {
    const menu = menuPara(
      [
        {
          path: '/g',
          name: 'grupo',
          component: Vacio,
          meta: {
            menu: true,
            orden: 1,
            titulo: 'Grupo',
            menuHijos: [{ titulo: 'Próximamente' }],
          },
        },
        {
          path: '/g/2',
          name: 'hija-2',
          component: Vacio,
          meta: { menu: true, orden: 3, menuPadre: 'grupo', titulo: 'Hija 2' },
        },
        {
          path: '/g/1',
          name: 'hija-1',
          component: Vacio,
          meta: { menu: true, orden: 2, menuPadre: 'grupo' },
        },
      ],
      ref([]),
    );

    expect(menu.value).toEqual([
      {
        nombre: 'grupo',
        titulo: 'Grupo',
        hijos: [
          { nombre: 'hija-1', titulo: 'hija-1' },
          { nombre: 'hija-2', titulo: 'Hija 2' },
          { titulo: 'Próximamente' },
        ],
      },
    ]);
  });

  it('una ruta hija no aparece como opción de primer nivel', () => {
    const menu = menuPara(
      [
        { path: '/g', name: 'grupo', component: Vacio, meta: { menu: true } },
        { path: '/h', name: 'hija', component: Vacio, meta: { menu: true, menuPadre: 'grupo' } },
      ],
      ref([]),
    );

    expect(menu.value.map((o) => o.nombre)).toEqual(['grupo']);
  });

  it('se recalcula cuando cambian los roles', () => {
    const roles = ref(['Estudiante']);
    const menu = menuPara(
      [{ path: '/d', name: 'doc', component: Vacio, meta: { menu: true, roles: ['Docente'] } }],
      roles,
    );
    expect(menu.value).toEqual([]);

    // El anfitrión vuelve a dibujarse al cambiar los roles y deja el nuevo menú en `resultado`.
    roles.value = ['Docente'];
    return Promise.resolve().then(() => {
      expect(menu.value.map((o) => o.nombre)).toEqual(['doc']);
    });
  });
});
