import { describe, expect, it } from 'vitest';

import type { ApoderadoItem, DocenteItem, EstudianteItem } from '../../types/usuarios';
import {
  apoderadosDelEstudiante,
  cursosDelDocente,
  estudiantesDelApoderado,
  formatearNombre,
} from '../presentarPersona';

const PERSONA = { id: 'p1', nombres: 'Ana', apellidoPaterno: 'Quispe', dni: '12345678' };

describe('formatearNombre', () => {
  it('une nombres y apellidos y no deja espacios si falta el materno', () => {
    expect(formatearNombre({ nombres: 'Ana', apellidoPaterno: 'Quispe' })).toBe('Ana Quispe');
    expect(
      formatearNombre({ nombres: 'Ana', apellidoPaterno: 'Quispe', apellidoMaterno: 'Rojas' }),
    ).toBe('Ana Quispe Rojas');
    expect(
      formatearNombre({ nombres: 'Ana', apellidoPaterno: 'Quispe', apellidoMaterno: null }),
    ).toBe('Ana Quispe');
  });
});

describe('cursosDelDocente', () => {
  const docente = {
    id: 'd1',
    persona: PERSONA,
    componentesCurriculares: [
      { id: 'c1', nombre: 'Matemática', codigo: 'MAT' },
      { id: 'c2', nombre: 'Arte', codigo: 'ART' },
    ],
  } as unknown as DocenteItem;

  it('sin año elegido devuelve todos los cursos', () => {
    expect(cursosDelDocente(docente, null).map((c) => c.id)).toEqual(['c1', 'c2']);
  });

  it('con año elegido deja solo los cursos vigentes en él', () => {
    expect(cursosDelDocente(docente, new Set(['c2'])).map((c) => c.id)).toEqual(['c2']);
  });

  it('lee también la forma docente_componente', () => {
    const otro = {
      id: 'd2',
      persona: PERSONA,
      docente_componente: [
        {
          componente_curricular_id: 'c9',
          componente_curricular: { id: 'c9', nombre: 'Historia', codigo: 'HIS' },
        },
      ],
    } as unknown as DocenteItem;

    expect(cursosDelDocente(otro, null)).toEqual([{ id: 'c9', nombre: 'Historia', codigo: 'HIS' }]);
  });

  it('sin cursos devuelve una lista vacía', () => {
    expect(
      cursosDelDocente({ id: 'd3', persona: PERSONA } as unknown as DocenteItem, null),
    ).toEqual([]);
  });
});

describe('apoderadosDelEstudiante', () => {
  it('lee la forma `apoderados` con su nombre completo y el principal', () => {
    const est = {
      id: 'e1',
      persona: PERSONA,
      apoderados: [
        {
          id: 'a1',
          parentesco: 'MADRE',
          esPrincipal: true,
          persona: { ...PERSONA, nombres: 'Rosa' },
        },
      ],
    } as unknown as EstudianteItem;

    expect(apoderadosDelEstudiante(est)).toEqual([
      { id: 'a1', parentesco: 'MADRE', esPrincipal: true, nombreCompleto: 'Rosa Quispe' },
    ]);
  });

  it('lee la forma estudiante_apoderado y usa «Apoderado» si falta la persona', () => {
    const est = {
      id: 'e2',
      persona: PERSONA,
      estudiante_apoderado: [{ parentesco: 'PADRE', es_principal: false, apoderado: { id: 'a2' } }],
    } as unknown as EstudianteItem;

    expect(apoderadosDelEstudiante(est)).toEqual([
      { id: 'a2', parentesco: 'PADRE', esPrincipal: false, nombreCompleto: 'Apoderado' },
    ]);
  });

  it('sin apoderados devuelve una lista vacía', () => {
    expect(
      apoderadosDelEstudiante({ id: 'e3', persona: PERSONA } as unknown as EstudianteItem),
    ).toEqual([]);
  });
});

describe('estudiantesDelApoderado', () => {
  it('lee la forma `estudiantes` con su parentesco y código', () => {
    const apod = {
      id: 'a1',
      persona: PERSONA,
      estudiantes: [
        {
          id: 'e1',
          parentesco: 'MADRE',
          codigoEstudiante: 'EST-1',
          persona: { ...PERSONA, nombres: 'Luis' },
        },
      ],
    } as unknown as ApoderadoItem;

    expect(estudiantesDelApoderado(apod)).toEqual([
      { id: 'e1', codigoEstudiante: 'EST-1', parentesco: 'MADRE', nombreCompleto: 'Luis Quispe' },
    ]);
  });

  it('lee la forma estudiante_apoderado y usa «Estudiante» si falta la persona', () => {
    const apod = {
      id: 'a2',
      persona: PERSONA,
      estudiante_apoderado: [
        { parentesco: 'PADRE', estudiante: { id: 'e2', codigo_estudiante: 'EST-2' } },
      ],
    } as unknown as ApoderadoItem;

    expect(estudiantesDelApoderado(apod)).toEqual([
      { id: 'e2', codigoEstudiante: 'EST-2', parentesco: 'PADRE', nombreCompleto: 'Estudiante' },
    ]);
  });

  it('sin estudiantes devuelve una lista vacía', () => {
    expect(
      estudiantesDelApoderado({ id: 'a3', persona: PERSONA } as unknown as ApoderadoItem),
    ).toEqual([]);
  });
});
