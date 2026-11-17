import { describe, expect, it } from 'vitest';

import type { SeccionGradoAnio } from '../../types/EstructuraEscolar';
import { seccionesConTutorInactivo, textoAvisoTutorInactivo } from '../secciones';

function seccion(
  nombre: string,
  grado: string,
  docente: { activo: boolean; nombres: string } | null,
): SeccionGradoAnio {
  return {
    id: `sec-${grado}-${nombre}`,
    nombre,
    aforo: 30,
    gradoId: `grado-${grado}`,
    anioEscolarId: 'anio-1',
    tutorDocenteId: docente ? 'doc-1' : null,
    grado: { id: `grado-${grado}`, nombre: grado, vigente: true },
    docente: docente
      ? {
          id: 'doc-1',
          activo: docente.activo,
          codigoDocente: 'DOC-1',
          persona: { nombres: docente.nombres, apellidoPaterno: 'Pérez' },
        }
      : null,
  };
}

describe('seccionesConTutorInactivo', () => {
  it('CA-75: deja solo las secciones cuyo tutor está inactivo', () => {
    const lista = [
      seccion('A', '1.º de Secundaria', { activo: true, nombres: 'Ana' }),
      seccion('B', '1.º de Secundaria', { activo: false, nombres: 'Luis' }),
      seccion('A', '2.º de Secundaria', null),
    ];

    expect(seccionesConTutorInactivo(lista).map((s) => s.nombre)).toEqual(['B']);
  });

  it('una sección sin tutor o sin el dato del docente no cuenta', () => {
    const sinDato = { ...seccion('C', '1.º de Secundaria', null), tutorDocenteId: 'doc-9' };

    expect(seccionesConTutorInactivo([sinDato])).toEqual([]);
  });
});

describe('textoAvisoTutorInactivo', () => {
  it('CA-75: con una sección nombra el grado, la sección y el tutor, y dice qué hacer', () => {
    const texto = textoAvisoTutorInactivo([
      seccion('B', '1.º de Secundaria', { activo: false, nombres: 'Luis' }),
    ]);

    expect(texto).toBe(
      'El tutor de la sección 1.º de Secundaria B (Luis Pérez) está inactivo y no puede registrar su asistencia. Cambie el tutor desde «Editar sección».',
    );
  });

  it('CA-75: con varias secciones lo dice en plural y las lista', () => {
    const texto = textoAvisoTutorInactivo([
      seccion('B', '1.º de Secundaria', { activo: false, nombres: 'Luis' }),
      seccion('A', '2.º de Secundaria', { activo: false, nombres: 'Rosa' }),
    ]);

    expect(texto).toContain('El tutor de 2 secciones está inactivo');
    expect(texto).toContain('1.º de Secundaria B (Luis Pérez)');
    expect(texto).toContain('2.º de Secundaria A (Rosa Pérez)');
    expect(texto).toContain('Cambie el tutor desde «Editar sección»');
  });
});
