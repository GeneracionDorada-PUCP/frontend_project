import { mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import EntregableArbol from '../components/entregables/EntregableArbol.vue';
import EntregableTarjeta from '../components/entregables/EntregableTarjeta.vue';
import type { Entregable } from '../types/Entregable';
import type { EntregableApiDto } from '../types/EntregablesApi';
import { mapearListadoEntregablesApi } from '../utils/entregablesApiMapper';
import {
  construirJerarquiaEntregables,
  obtenerRutaEntregable,
} from '../utils/jerarquiaEntregables';

function nodo(
  id: string,
  padre: string | null = null,
  estado: Entregable['estado'] = 'BORRADOR',
): Entregable {
  return {
    id,
    entregablePadreId: padre,
    asignacionCursoId: 'curso',
    periodoAcademicoId: 'periodo',
    nombre: id,
    descripcion: `Descripción de ${id}`,
    fechaLimite: null,
    peso: 3,
    estado,
  };
}
function dto(id: string, padre: string | null = null): EntregableApiDto {
  return {
    id,
    entregablePadreId: padre,
    asignacionCursoId: 'curso',
    periodoAcademicoId: 'periodo',
    titulo: id,
    descripcion: 'Indicaciones',
    pesoComponente: 3,
    estado: 'BORRADOR',
  };
}

describe('Construcción de jerarquías', () => {
  it('representa una raíz sin hijos como hoja de nivel 1', () => {
    const arbol = construirJerarquiaEntregables([nodo('raiz')]);
    expect(arbol.raices).toMatchObject([{ nivel: 1, hijos: [], entregable: { id: 'raiz' } }]);
    expect(arbol.errores).toEqual([]);
  });

  it('asocia un hijo a su padre aunque llegue antes que él', () => {
    const arbol = construirJerarquiaEntregables([nodo('hijo', 'raiz'), nodo('raiz')]);
    expect(arbol.raices[0]!.hijos).toMatchObject([{ nivel: 2, entregable: { id: 'hijo' } }]);
  });

  it('conserva el orden recibido de raíces y hermanos', () => {
    const arbol = construirJerarquiaEntregables([
      nodo('b'),
      nodo('c2', 'b'),
      nodo('a'),
      nodo('c1', 'b'),
    ]);
    expect(arbol.raices.map((n) => n.entregable.id)).toEqual(['b', 'a']);
    expect(arbol.raices[0]!.hijos.map((n) => n.entregable.id)).toEqual(['c2', 'c1']);
  });

  it.each([5, 6, 1000])('admite %s niveles sin límite de cinco ni recursión', (profundidad) => {
    const registros = Array.from({ length: profundidad }, (_, i) =>
      nodo(`n${i}`, i ? `n${i - 1}` : null),
    );
    const arbol = construirJerarquiaEntregables(registros.reverse());
    expect(arbol.porId.get(`n${profundidad - 1}`)?.nivel).toBe(profundidad);
    expect(obtenerRutaEntregable(arbol, `n${profundidad - 1}`)).toHaveLength(profundidad);
    expect(arbol.errores).toEqual([]);
  });

  it('deduplica por ID sin alterar el primer registro', () => {
    const arbol = construirJerarquiaEntregables([
      nodo('raiz'),
      { ...nodo('raiz'), peso: 99 },
      nodo('hijo', 'raiz'),
      nodo('hijo', 'raiz'),
    ]);
    expect(arbol.porId.size).toBe(2);
    expect(arbol.raices[0]!.entregable.peso).toBe(3);
    expect(arbol.raices[0]!.hijos).toHaveLength(1);
  });

  it('aparta ciclos y sus descendientes, conservando las ramas válidas', () => {
    const arbol = construirJerarquiaEntregables([
      nodo('valido'),
      nodo('a', 'b'),
      nodo('b', 'a'),
      nodo('c', 'b'),
    ]);
    expect([...arbol.porId.keys()]).toEqual(['valido']);
    expect(arbol.errores).toEqual([expect.stringContaining('ciclo')]);
    expect(obtenerRutaEntregable(arbol, 'c')).toEqual([]);
  });

  it('detecta autorreferencias', () => {
    expect(construirJerarquiaEntregables([nodo('a', 'a')]).errores[0]).toContain('ciclo');
  });

  it('no convierte en raíz una referencia a un padre inexistente', () => {
    const arbol = construirJerarquiaEntregables([nodo('hijo', 'no-existe'), nodo('nieto', 'hijo')]);
    expect(arbol.raices).toEqual([]);
    expect(arbol.porId.size).toBe(0);
    expect(arbol.errores[0]).toContain('padre no está disponible');
  });
});

describe('Normalización de lectura del contrato existente', () => {
  it('no duplica los hijos devueltos tanto planos como anidados y prioriza el registro plano', () => {
    const hijo = dto('hijo', 'raiz');
    const raiz = { ...dto('raiz'), subEntregables: [{ ...hijo, pesoComponente: 99 }] };
    const lista = mapearListadoEntregablesApi([raiz, hijo], 'curso', 'periodo');
    expect(lista.map((e) => e.id)).toEqual(['raiz', 'hijo']);
    expect(lista[1]!.peso).toBe(3);
    expect(construirJerarquiaEntregables(lista).raices[0]!.hijos).toHaveLength(1);
  });

  it('incorpora descendientes anidados de todos los niveles', () => {
    const raiz = dto('n0');
    let actual = raiz;
    for (let i = 1; i < 6; i++) {
      const hijo = dto(`n${i}`, actual.id);
      actual.subEntregables = [hijo];
      actual = hijo;
    }
    const lista = mapearListadoEntregablesApi([raiz], 'curso', 'periodo');
    expect(lista.map((e) => e.id)).toEqual(['n0', 'n1', 'n2', 'n3', 'n4', 'n5']);
    expect(construirJerarquiaEntregables(lista).porId.get('n5')?.nivel).toBe(6);
  });

  it('excluye eliminados planos y anidados sin resucitarlos mediante una copia', () => {
    const eliminado = { ...dto('eliminado', 'raiz'), fechaEliminacion: '2026-10-22' };
    const raiz = {
      ...dto('raiz'),
      subEntregables: [
        dto('eliminado', 'raiz'),
        { ...dto('anidado', 'raiz'), fechaEliminacion: '2026-10-22' },
      ],
    };
    expect(
      mapearListadoEntregablesApi([raiz, eliminado], 'curso', 'periodo').map((e) => e.id),
    ).toEqual(['raiz']);
  });

  it('excluye otros cursos y periodos también en relaciones anidadas', () => {
    const raiz = {
      ...dto('raiz'),
      subEntregables: [{ ...dto('ajeno', 'raiz'), asignacionCursoId: 'otro' }],
    };
    const lista = mapearListadoEntregablesApi(
      [raiz, { ...dto('otro-periodo'), periodoAcademicoId: 'otro' }],
      'curso',
      'periodo',
    );
    expect(lista.map((e) => e.id)).toEqual(['raiz']);
  });

  it('rechaza una relación anidada que contradice al padre declarado', () => {
    const raiz = { ...dto('raiz'), subEntregables: [dto('hijo', 'otro-padre')] };
    expect(() => mapearListadoEntregablesApi([raiz], 'curso', 'periodo')).toThrow(
      'relación entre padre e hijo es inválida',
    );
  });

  it('detecta cuando un mismo hijo aparece bajo dos padres distintos', () => {
    const primero = { ...dto('a'), subEntregables: [dto('hijo', 'a')] };
    const segundo = { ...dto('b'), subEntregables: [dto('hijo', 'b')] };
    expect(() => mapearListadoEntregablesApi([primero, segundo], 'curso', 'periodo')).toThrow(
      'relación entre padre e hijo es inválida',
    );
  });

  it('completa el padre omitido en una relación anidada sin duplicar la versión plana', () => {
    const hijo = { ...dto('hijo'), entregablePadreId: undefined };
    const raiz = { ...dto('raiz'), subEntregables: [hijo] };
    const lista = mapearListadoEntregablesApi([hijo, raiz], 'curso', 'periodo');
    expect(lista.map((e) => e.id)).toEqual(['hijo', 'raiz']);
    expect(lista[0]!.entregablePadreId).toBe('raiz');
    expect(construirJerarquiaEntregables(lista).raices[0]!.hijos).toHaveLength(1);
  });

  it('controla una referencia circular en el objeto anidado', () => {
    const raiz = dto('raiz');
    raiz.subEntregables = [raiz];
    expect(() => mapearListadoEntregablesApi([raiz], 'curso', 'periodo')).toThrow(
      'relación entre padre e hijo es inválida',
    );
  });
});

const montados: VueWrapper[] = [];
afterEach(() => montados.splice(0).forEach((wrapper) => wrapper.unmount()));
function montar(registros: Entregable[]) {
  const wrapper = mount(EntregableArbol, {
    props: { jerarquia: construirJerarquiaEntregables(registros) },
    attachTo: document.body,
  });
  montados.push(wrapper);
  return wrapper;
}

describe('Interacción del árbol', () => {
  it('empieza solo con raíces y distingue padres y hojas', () => {
    const wrapper = montar([nodo('padre'), nodo('hijo', 'padre'), nodo('hoja')]);
    expect(wrapper.findAll('[role="treeitem"]')).toHaveLength(2);
    expect(wrapper.text()).toContain('1 hijo directo');
    expect(wrapper.text()).toContain('Hoja');
    expect(wrapper.find('[aria-label="Expandir hoja"]').exists()).toBe(false);
  });

  it('expande cinco niveles y permite abrir el detalle del descendiente', async () => {
    const registros = Array.from({ length: 5 }, (_, i) => nodo(`n${i}`, i ? `n${i - 1}` : null));
    const wrapper = montar(registros);
    for (let i = 0; i < 4; i++) {
      await wrapper.get(`[aria-label="Expandir n${i}"]`).trigger('click');
    }
    expect(wrapper.findAll('[role="treeitem"]')).toHaveLength(5);
    const hoja = wrapper.get('[data-nodo-id="n4"]');
    expect(hoja.attributes('aria-level')).toBe('5');
    await hoja.get('button').trigger('click');
    expect(wrapper.emitted('verDetalle')?.[0]).toEqual([registros[4]]);
  });

  it('mantiene varias ramas expandidas y recuerda el contexto al contraer un ancestro', async () => {
    const wrapper = montar([
      nodo('a'),
      nodo('a1', 'a'),
      nodo('a2', 'a1'),
      nodo('b'),
      nodo('b1', 'b'),
    ]);
    for (const id of ['a', 'a1', 'b']) {
      await wrapper.get(`[aria-label="Expandir ${id}"]`).trigger('click');
    }
    expect(wrapper.findAll('[role="treeitem"]')).toHaveLength(5);
    await wrapper.get('[aria-label="Contraer a"]').trigger('click');
    expect(wrapper.find('[data-nodo-id="a2"]').exists()).toBe(false);
    expect(wrapper.find('[data-nodo-id="b1"]').exists()).toBe(true);
    await wrapper.get('[aria-label="Expandir a"]').trigger('click');
    expect(wrapper.find('[data-nodo-id="a2"]').exists()).toBe(true);
    expect(wrapper.get('[aria-label="Contraer a1"]').attributes('aria-expanded')).toBe('true');
  });

  it('permite expandir, navegar, consultar y contraer con teclado', async () => {
    const wrapper = montar([nodo('raiz'), nodo('hijo', 'raiz'), nodo('otra')]);
    const raiz = wrapper.get('[data-nodo-id="raiz"]');
    (raiz.element as HTMLElement).focus();
    await raiz.trigger('keydown', { key: 'ArrowRight' });
    expect(raiz.attributes('aria-expanded')).toBe('true');
    await raiz.trigger('keydown', { key: 'ArrowDown' });
    expect(document.activeElement).toBe(wrapper.get('[data-nodo-id="hijo"]').element);
    await wrapper.get('[data-nodo-id="hijo"]').trigger('keydown', { key: 'ArrowUp' });
    expect(document.activeElement).toBe(raiz.element);
    await raiz.trigger('keydown', { key: 'ArrowRight' });
    const hijo = wrapper.get('[data-nodo-id="hijo"]');
    expect(document.activeElement).toBe(hijo.element);
    await hijo.trigger('keydown', { key: 'Enter' });
    expect(wrapper.emitted('verDetalle')?.[0]?.[0]).toMatchObject({ id: 'hijo' });
    await hijo.trigger('keydown', { key: 'ArrowLeft' });
    expect(document.activeElement).toBe(raiz.element);
    await raiz.trigger('keydown', { key: 'ArrowLeft' });
    expect(wrapper.find('[data-nodo-id="hijo"]').exists()).toBe(false);
    await raiz.trigger('keydown', { key: 'End' });
    expect(document.activeElement).toBe(wrapper.get('[data-nodo-id="otra"]').element);
    await wrapper.get('[data-nodo-id="otra"]').trigger('keydown', { key: 'Home' });
    expect(document.activeElement).toBe(raiz.element);
  });

  it('muestra los tres estados reales y no añade acciones de modificación a hijos', async () => {
    const wrapper = montar([
      nodo('raiz'),
      nodo('habilitado', 'raiz', 'HABILITADO'),
      nodo('cerrado', 'raiz', 'CERRADO'),
      nodo('borrador', 'raiz'),
    ]);
    await wrapper.get('[aria-label="Expandir raiz"]').trigger('click');
    expect(wrapper.get('[data-nodo-id="habilitado"]').text()).toContain('Publicado');
    expect(wrapper.get('[data-nodo-id="cerrado"]').text()).toContain('Cerrado');
    expect(wrapper.get('[data-nodo-id="borrador"]').text()).toContain('Borrador');
    expect(
      wrapper
        .get('[data-nodo-id="borrador"]')
        .findAll('button')
        .map((b) => b.text()),
    ).toEqual(['Ver detalle']);
    expect(wrapper.findAllComponents(EntregableTarjeta)[0]!.props('gestionable')).toBe(true);
  });

  it('busca descendientes mostrando sus ancestros y restaura la expansión anterior', async () => {
    const wrapper = montar([
      nodo('raiz'),
      nodo('hijo', 'raiz'),
      nodo('nieto', 'hijo'),
      nodo('otra'),
    ]);
    await wrapper.setProps({ busqueda: 'nieto' });
    expect(wrapper.findAll('[role="treeitem"]').map((f) => f.attributes('data-nodo-id'))).toEqual([
      'raiz',
      'hijo',
      'nieto',
    ]);
    await wrapper.setProps({ busqueda: '' });
    expect(wrapper.findAll('[role="treeitem"]')).toHaveLength(2);
  });
});
