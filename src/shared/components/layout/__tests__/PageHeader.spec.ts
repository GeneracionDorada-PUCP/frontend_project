import { mount, RouterLinkStub } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

import PageHeader from '../PageHeader.vue';

function montar(props: Record<string, unknown> = {}, slots: Record<string, string> = {}) {
  return mount(PageHeader, {
    props: { titulo: 'Armado de horarios', ...props },
    slots,
    global: { stubs: { RouterLink: RouterLinkStub } },
  });
}

describe('PageHeader', () => {
  it('muestra el título como encabezado principal', () => {
    const cabecera = montar();

    expect(cabecera.find('h1').text()).toBe('Armado de horarios');
  });

  it('muestra el subtítulo solo si se entrega', () => {
    expect(montar().find('.page-header__subtitulo').exists()).toBe(false);

    const conSubtitulo = montar({ subtitulo: 'Sección 3A' });
    expect(conSubtitulo.find('.page-header__subtitulo').text()).toBe('Sección 3A');
  });

  it('no dibuja la ruta de navegación si no hay migas', () => {
    expect(montar().find('nav').exists()).toBe(false);
  });

  it('dibuja las migas con enlace salvo la última, que marca la página actual', () => {
    const cabecera = montar({
      migas: [
        { etiqueta: 'Inicio', destino: '/' },
        { etiqueta: 'Horarios', destino: '/horarios' },
        { etiqueta: 'Armado' },
      ],
    });

    const enlaces = cabecera.findAllComponents(RouterLinkStub);
    expect(enlaces).toHaveLength(2);
    expect(enlaces[0]!.props('to')).toBe('/');
    expect(enlaces[1]!.props('to')).toBe('/horarios');

    const actual = cabecera.find('[aria-current="page"]');
    expect(actual.text()).toBe('Armado');
    expect(cabecera.findAll('.page-header__separador')).toHaveLength(2);
  });

  it('una miga intermedia sin destino se muestra como texto', () => {
    const cabecera = montar({
      migas: [
        { etiqueta: 'Inicio', destino: '/' },
        { etiqueta: 'Horarios' },
        { etiqueta: 'Armado' },
      ],
    });

    expect(cabecera.findAllComponents(RouterLinkStub)).toHaveLength(1);
    expect(cabecera.text()).toContain('Horarios');
  });

  it('muestra el badge y las acciones recibidos en los slots', () => {
    const cabecera = montar(
      {},
      {
        badge: '<span class="badge-de-prueba">Borrador</span>',
        acciones: '<button>Aprobar</button>',
      },
    );

    expect(cabecera.find('.badge-de-prueba').exists()).toBe(true);
    expect(cabecera.find('.page-header__acciones button').text()).toBe('Aprobar');
  });

  it('no reserva espacio para acciones cuando no hay slot', () => {
    expect(montar().find('.page-header__acciones').exists()).toBe(false);
  });
});
