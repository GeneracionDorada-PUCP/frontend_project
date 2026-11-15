import { mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { describe, expect, it } from 'vitest';

import { useInstitucionStore } from '@/shared/stores/useInstitucionStore';
import MarcoAuth from '../MarcoAuth.vue';

const NOMBRE_INSTITUCION = 'Colegio de Prueba';

function montar() {
  const pinia = createPinia();
  setActivePinia(pinia);
  useInstitucionStore().nombre = NOMBRE_INSTITUCION;
  return mount(MarcoAuth, {
    global: { plugins: [pinia] },
    slots: { default: '<h1>Título de la pantalla</h1><p class="contenido">Hola</p>' },
  });
}

describe('MarcoAuth', () => {
  it('muestra la marca de la institución en el encabezado de la página', () => {
    const vista = montar();

    expect(vista.find('header').text()).toContain(NOMBRE_INSTITUCION);
  });

  it('la tarjeta no repite la identidad: solo lleva el contenido de la pantalla', () => {
    const vista = montar();

    expect(vista.find('.marco__tarjeta').text()).not.toContain(NOMBRE_INSTITUCION);
    expect(vista.find('.marco__tarjeta').text()).not.toContain('Gestión académica e institucional');
    expect(vista.find('.marco__tarjeta svg').exists()).toBe(false);
  });

  it('muestra el contenido de la pantalla dentro de la tarjeta', () => {
    const vista = montar();

    expect(vista.find('.marco__tarjeta .contenido').text()).toBe('Hola');
  });

  it('deja el título de la pantalla como único h1: el nombre de la institución no lo compite', () => {
    const vista = montar();

    expect(vista.findAll('h1')).toHaveLength(1);
    expect(vista.find('h1').text()).toBe('Título de la pantalla');
  });

  it('muestra el pie con el año actual y la institución', () => {
    const vista = montar();

    expect(vista.find('footer').text()).toContain(String(new Date().getFullYear()));
    expect(vista.find('footer').text()).toContain(NOMBRE_INSTITUCION);
  });

  it('usa una sola zona principal para la página', () => {
    expect(montar().findAll('main')).toHaveLength(1);
  });
});
