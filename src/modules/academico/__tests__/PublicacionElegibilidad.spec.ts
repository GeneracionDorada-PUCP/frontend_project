import { describe, expect, it } from 'vitest';
import {
  evaluarPublicacion,
  restriccionModificarEstructura,
} from '../utils/publicacionEntregables';
import { contratoPublicacion } from '../services/contratoPublicacion';
import type { Entregable } from '../types/Entregable';

const contexto = {
  asignacionCursoId: 'curso',
  periodoAcademicoId: 'periodo',
  estadoPeriodo: 'ABIERTO' as const,
  permiteEdicion: true,
  listadoCompleto: true,
};
function nodo(
  id = 'raiz',
  padre: string | null = null,
  estado: Entregable['estado'] = 'BORRADOR',
): Entregable {
  return {
    id,
    entregablePadreId: padre,
    estado,
    nombre: id,
    descripcion: 'Consigna',
    fechaLimite: null,
    asignacionCursoId: 'curso',
    periodoAcademicoId: 'periodo',
    peso: 7,
    competenciaId: null,
  };
}
describe('Elegibilidad de publicación de toda la jerarquía', () => {
  it('hoja BORRADOR con peso distinto de 100 es elegible', () => {
    expect(evaluarPublicacion([nodo()], 'raiz', contexto)).toMatchObject({
      verificable: true,
      elegible: true,
      esPadre: false,
    });
  });
  it.each(['HABILITADO', 'CERRADO'] as const)('nodo %s no puede publicarse', (estado) => {
    expect(evaluarPublicacion([nodo('raiz', null, estado)], 'raiz', contexto).elegible).toBe(false);
  });
  it.each([
    { ...contexto, estadoPeriodo: 'CERRADO' as const },
    { ...contexto, estadoPeriodo: 'POR_ABRIR' as const },
    { ...contexto, permiteEdicion: false },
    { ...contexto, estadoPeriodo: null },
  ])('bloquea contexto académico no editable o periodo no abierto (%o)', (c) => {
    expect(evaluarPublicacion([nodo()], 'raiz', c).elegible).toBe(false);
  });
  it('padre con todos los hijos HABILITADOS es elegible', () => {
    const e = evaluarPublicacion(
      [nodo(), nodo('h1', 'raiz', 'HABILITADO'), nodo('h2', 'raiz', 'HABILITADO')],
      'raiz',
      contexto,
    );
    expect(e).toMatchObject({ elegible: true, esPadre: true, habilitados: 2, bloqueantes: [] });
  });
  it.each(['BORRADOR', 'CERRADO'] as const)(
    'descendiente %s bloquea sin equipararlo a HABILITADO',
    (estado) => {
      const e = evaluarPublicacion([nodo(), nodo('hijo', 'raiz', estado)], 'raiz', contexto);
      expect(e.elegible).toBe(false);
      expect(e.bloqueantes.map((n) => n.id)).toEqual(['hijo']);
    },
  );
  it.each([5, 8, 100])(
    'recorre %s niveles sin límite arbitrario y detecta nietos pendientes',
    (niveles) => {
      const nodos = Array.from({ length: niveles }, (_, i) =>
        nodo(`n${i}`, i ? `n${i - 1}` : null, i ? 'HABILITADO' : 'BORRADOR'),
      );
      expect(evaluarPublicacion(nodos, 'n0', contexto)).toMatchObject({
        elegible: true,
        habilitados: niveles - 1,
      });
      nodos[niveles - 1]!.estado = 'BORRADOR';
      expect(evaluarPublicacion(nodos, 'n0', contexto).bloqueantes.map((n) => n.id)).toEqual([
        `n${niveles - 1}`,
      ]);
    },
  );
  it.each(
    [
      [nodo('hijo', 'ausente')],
      [nodo('a', 'b'), nodo('b', 'a')],
      [nodo(), nodo()],
      [{ ...nodo(), jerarquiaVerificable: false }],
      [{ ...nodo(), hijosActivosIds: ['faltante'] }],
      [{ ...nodo(), hijosActivosIds: ['hijo'] }, nodo('hijo', null)],
    ].map((nodos) => ({ nodos })),
  )('impide confirmar referencias inválidas o incompletas', ({ nodos }) => {
    expect(evaluarPublicacion(nodos, nodos[0]!.id, contexto)).toMatchObject({
      elegible: false,
      verificable: false,
    });
  });
  it('una carga fallida no certifica que el listado preservado esté completo', () => {
    expect(
      evaluarPublicacion([nodo()], 'raiz', { ...contexto, listadoCompleto: false }).verificable,
    ).toBe(false);
  });
  it('rechaza mezcla de curso/periodo', () => {
    expect(
      evaluarPublicacion([{ ...nodo(), periodoAcademicoId: 'otro' }], 'raiz', contexto).elegible,
    ).toBe(false);
  });
  it('permite padre con competencia cuando sus descendientes están habilitados (AC-H16)', () => {
    expect(
      evaluarPublicacion(
        [{ ...nodo(), competenciaId: 'competencia' }, nodo('h', 'raiz', 'HABILITADO')],
        'raiz',
        contexto,
      ).elegible,
    ).toBe(true);
    expect(evaluarPublicacion([{ ...nodo(), descripcion: '' }], 'raiz', contexto).elegible).toBe(
      false,
    );
  });
  it.each(['HABILITADO', 'CERRADO'] as const)(
    'protege los descendientes de un ancestro %s',
    (estado) => {
      const nodos = [
        nodo('ancestro', null, estado),
        nodo('padre', 'ancestro'),
        nodo('hoja', 'padre'),
      ];
      expect(restriccionModificarEstructura(nodos, 'hoja')).toContain('bloqueados');
      expect(evaluarPublicacion(nodos, 'hoja', contexto).elegible).toBe(false);
    },
  );
  it('conserva modificación estructural en ramas BORRADOR', () => {
    expect(restriccionModificarEstructura([nodo(), nodo('h', 'raiz')], 'h')).toBeNull();
  });
  it('el contrato reauditado habilita hojas y padres sin omitir las reglas de elegibilidad', () => {
    expect(contratoPublicacion).toMatchObject({ hojas: true, padres: true });
    expect(Object.isFrozen(contratoPublicacion)).toBe(true);
  });
});
