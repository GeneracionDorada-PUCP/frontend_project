import { mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import EntregableDetalle from '../components/entregables/EntregableDetalle.vue';
import EntregableRuta from '../components/entregables/EntregableRuta.vue';
import type { Entregable } from '../types/Entregable';

const montados: VueWrapper[] = [];
function nodo(id: string, padre: string | null = null): Entregable {
  return {
    id,
    nombre: `Nombre ${id}`,
    entregablePadreId: padre,
    asignacionCursoId: 'curso',
    periodoAcademicoId: 'periodo',
    descripcion: 'Descripción pedagógica',
    fechaLimite: null,
    peso: 7,
    estado: 'BORRADOR',
  };
}
function montar(ruta: Entregable[]) {
  const wrapper = mount(EntregableDetalle, {
    props: {
      entregable: ruta[ruta.length - 1]!,
      ruta,
      cursoNombre: 'Biología',
      seccionNombre: '3 A',
      periodoNombre: 'Periodo 1',
      estadoPeriodo: 'ABIERTO',
    },
    attachTo: document.body,
  });
  montados.push(wrapper);
  return wrapper;
}
beforeEach(() => {
  HTMLDialogElement.prototype.showModal = vi.fn<(this: HTMLDialogElement) => void>(function (
    this: HTMLDialogElement,
  ) {
    this.open = true;
  });
  HTMLDialogElement.prototype.close = vi.fn<(this: HTMLDialogElement) => void>(function (
    this: HTMLDialogElement,
  ) {
    this.open = false;
  });
});
afterEach(() => {
  montados.splice(0).forEach((w) => w.unmount());
  vi.restoreAllMocks();
});

describe('Detalle jerárquico: encabezado, ruta y contexto', () => {
  it.each([1, 2, 5, 6])(
    'presenta el nombre como título y la ruta completa de %s niveles',
    (niveles) => {
      const ruta = Array.from({ length: niveles }, (_, i) => nodo(`n${i}`, i ? `n${i - 1}` : null));
      const wrapper = montar(ruta);
      expect(wrapper.get('h2').text()).toBe(ruta[niveles - 1]!.nombre);
      expect(wrapper.get('dialog').attributes('aria-labelledby')).toBe(
        wrapper.get('h2').attributes('id'),
      );
      const actual =
        niveles > 1 ? wrapper.get('[aria-current="page"]').text() : ruta[niveles - 1]!.nombre;
      expect(actual).toBe(ruta[niveles - 1]!.nombre);
      expect(wrapper.findAll('nav li')).toHaveLength(niveles > 1 ? niveles : 0);
      expect(wrapper.text()).toContain(`Nivel ${niveles}`);
      expect(wrapper.text()).toContain('Borrador');
      expect(wrapper.text()).toContain('Periodo 1 · Abierto');
      expect(wrapper.findAll('input')).toHaveLength(0);
      expect(wrapper.findAll('h3').map((h) => h.text())).toEqual([
        'Información general',
        'Contexto académico',
        'Jerarquía',
        'Ponderación',
      ]);
    },
  );

  it('navega por ID dentro del mismo modal y enfoca el título de lectura', async () => {
    const raiz = nodo('raiz');
    const hijo = nodo('hijo', 'raiz');
    const wrapper = montar([raiz, hijo]);
    await wrapper.get('nav button').trigger('click');
    expect(wrapper.emitted('navegar')?.[0]).toEqual([raiz]);
    await wrapper.setProps({ entregable: raiz, ruta: [raiz], hijos: [hijo] });
    expect(document.activeElement).toBe(wrapper.get('h2').element);
    expect(HTMLDialogElement.prototype.showModal).toHaveBeenCalledTimes(1);
    await wrapper.get('.detalle-hijos button').trigger('click');
    expect(wrapper.emitted('navegar')?.[1]).toEqual([hijo]);
    expect(wrapper.text()).toContain('Entregable padre');
  });

  it('conserva títulos extensos en cinco niveles sin abreviarlos ni convertirlos en campos', () => {
    const ruta = Array.from({ length: 5 }, (_, i) => ({
      ...nodo(`n${i}`, i ? `n${i - 1}` : null),
      nombre: `${i} ${'Nombre extenso '.repeat(10)}`,
    }));
    const wrapper = montar(ruta);
    expect(wrapper.get('h2').text()).toBe(ruta[4]!.nombre.trim());
    expect(wrapper.findAll('nav li')).toHaveLength(5);
    expect(wrapper.find('[contenteditable]').exists()).toBe(false);
  });

  it('el breadcrumb evita duplicaciones por ID y admite nombres iguales con IDs distintos', () => {
    const raiz = nodo('raiz');
    const hijo = { ...nodo('hijo', 'raiz'), nombre: raiz.nombre };
    const wrapper = mount(EntregableRuta, { props: { ruta: [raiz, raiz, hijo] } });
    montados.push(wrapper);
    expect(wrapper.findAll('li')).toHaveLength(2);
    expect(wrapper.findAll('button')).toHaveLength(1);
  });

  it('muestra la contribución recibida de la API sin calcularla', async () => {
    const wrapper = montar([nodo('raiz'), nodo('hijo', 'raiz')]);
    expect(wrapper.text()).not.toContain('Participación dentro del padre');
    await wrapper.setProps({ porcentajeEnPadre: 37.5 });
    expect(wrapper.text()).toContain('37.5 %');
  });

  it('mantiene el padre como texto y lista solo hijos directos sin acciones del nodo actual en el pie', async () => {
    const raiz = nodo('raiz');
    const hijo = nodo('hijo', 'raiz');
    const nieto = nodo('nieto', 'hijo');
    const bisnieto = nodo('bisnieto', 'nieto');
    const wrapper = montar([raiz, hijo]);
    await wrapper.setProps({ hijos: [nieto, bisnieto], puedeEditar: true, puedeEliminar: true });
    expect(wrapper.get('.padre-nombre').element.tagName).toBe('P');
    expect(wrapper.get('.padre-nombre').text()).toBe(raiz.nombre);
    expect(wrapper.findAll('tbody tr')).toHaveLength(1);
    expect(wrapper.get('tbody').text()).not.toContain(bisnieto.nombre);
    expect(wrapper.findAll('footer button').map((b) => b.text())).toEqual(['Cerrar']);
    expect(wrapper.find('[aria-label="Elegibilidad de publicación"]').exists()).toBe(false);
    await wrapper
      .findAll('button')
      .find((b) => b.text() === 'Volver al padre')!
      .trigger('click');
    expect(wrapper.emitted('navegar')).toEqual([[raiz]]);
  });
});
