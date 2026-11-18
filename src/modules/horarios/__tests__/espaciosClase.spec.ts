import { describe, expect, it } from 'vitest';

import type { EspacioDeClase, VistaEspacios } from '@/modules/horarios/types/Horario';
import {
  AULA_BASE_ELEGIDA,
  espacioIdAEnviar,
  opcionesDeEspacio,
  textoNoDisponibles,
  valorInicialDeEspacio,
} from '@/modules/horarios/utils/espaciosClase';

const vista: VistaEspacios = {
  aulaBase: { id: 'base', nombre: 'Aula 101', capacidad: 35 },
  aulaBaseOcupada: null,
  disponibles: [
    { id: 'lab', nombre: 'Laboratorio de Ciencias', tipo: 'LABORATORIO', capacidad: 40 },
    { id: 'aud', nombre: 'Auditorio', tipo: 'AUDITORIO', capacidad: 200 },
    { id: 'aula2', nombre: 'Aula 202', tipo: 'AULA', capacidad: 35 },
  ],
  noDisponibles: [],
};

describe('opcionesDeEspacio', () => {
  it('la primera opción es el aula base de la sección, con su nombre', () => {
    const opciones = opcionesDeEspacio(vista);

    expect(opciones[0]).toEqual({
      valor: AULA_BASE_ELEGIDA,
      etiqueta: 'Aula base de la sección (Aula 101)',
    });
  });

  it('sin aula base la primera opción lo dice', () => {
    const opciones = opcionesDeEspacio({ ...vista, aulaBase: null });

    expect(opciones[0]?.etiqueta).toBe('Sin aula base (elija un espacio)');
  });

  it('debajo van solo los espacios disponibles, ordenados por tipo y con su capacidad', () => {
    const opciones = opcionesDeEspacio(vista);

    expect(opciones.slice(1).map((o) => o.etiqueta)).toEqual([
      'Aula 202 · Aula · 35 plazas',
      'Laboratorio de Ciencias · Laboratorio · 40 plazas',
      'Auditorio · Auditorio · 200 plazas',
    ]);
  });

  it('sin consulta todavía ofrece solo la opción del aula base', () => {
    expect(opcionesDeEspacio(null)).toHaveLength(1);
  });
});

describe('textoNoDisponibles', () => {
  it('concuerda en singular y plural', () => {
    expect(textoNoDisponibles(1)).toBe('1 espacio no disponible en esta franja');
    expect(textoNoDisponibles(3)).toBe('3 espacios no disponibles en esta franja');
  });
});

describe('valor del selector', () => {
  const propio: EspacioDeClase = { id: 'lab', nombre: 'Laboratorio', origen: 'PROPIA' };
  const base: EspacioDeClase = { id: 'base', nombre: 'Aula 101', origen: 'AULA_BASE' };

  it('una clase con espacio propio parte con ese espacio y una sin él, con el aula base', () => {
    expect(valorInicialDeEspacio(propio)).toBe('lab');
    expect(valorInicialDeEspacio(base)).toBe(AULA_BASE_ELEGIDA);
    expect(valorInicialDeEspacio(undefined)).toBe(AULA_BASE_ELEGIDA);
  });

  it('al guardar el aula base no se envía espacio y un espacio propio se envía por su id', () => {
    expect(espacioIdAEnviar(AULA_BASE_ELEGIDA)).toBeNull();
    expect(espacioIdAEnviar('lab')).toBe('lab');
    expect(espacioIdAEnviar(null)).toBeNull();
  });
});

describe('aula base ocupada y valor actual', () => {
  it('con el aula base ocupada la primera opción se deshabilita y dice por quién', () => {
    const opciones = opcionesDeEspacio({
      aulaBase: { id: 'base', nombre: 'Aula 101', capacidad: 35 },
      aulaBaseOcupada: { seccionId: 's2', mensaje: 'Ocupada por 1.° B' },
      disponibles: [],
      noDisponibles: [],
    });

    expect(opciones[0]).toMatchObject({
      valor: AULA_BASE_ELEGIDA,
      deshabilitado: true,
      insignia: { estado: 'falta', etiqueta: 'Ocupada por 1.° B' },
    });
  });

  it('un espacio propio que ya no se ofrece se agrega como opción actual', () => {
    const opciones = opcionesDeEspacio(
      { aulaBase: null, aulaBaseOcupada: null, disponibles: [], noDisponibles: [] },
      { id: 'lab', nombre: 'Laboratorio', origen: 'PROPIA' },
    );

    expect(opciones.map((o) => o.valor)).toEqual([AULA_BASE_ELEGIDA, 'lab']);
    expect(opciones[1]?.etiqueta).toBe('Laboratorio · actual');
  });

  it('si el espacio propio ya está entre los disponibles no se repite', () => {
    const opciones = opcionesDeEspacio(
      {
        aulaBase: null,
        aulaBaseOcupada: null,
        disponibles: [{ id: 'lab', nombre: 'Laboratorio', tipo: 'LABORATORIO', capacidad: 40 }],
        noDisponibles: [],
      },
      { id: 'lab', nombre: 'Laboratorio', origen: 'PROPIA' },
    );

    expect(opciones.filter((o) => o.valor === 'lab')).toHaveLength(1);
  });
});
