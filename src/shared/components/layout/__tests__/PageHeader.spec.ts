import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

import PageHeader from '../PageHeader.vue';

function montar(props: Record<string, unknown> = {}, slots: Record<string, string> = {}) {
  return mount(PageHeader, {
    props: { titulo: 'Armado de horarios', ...props },
    slots,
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
