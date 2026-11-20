import { describe, expect, it } from 'vitest';

import type { AsignacionDocente } from '../../types/usuarios';
import { ubicacionDeAsignacion } from '../asignaciones';

describe('ubicacionDeAsignacion', () => {
  it('muestra el grado, la sección y el año, como llegan del servidor (grado al nivel de la asignación)', () => {
    const asignacion: AsignacionDocente = {
      grado: { nombre: '4to de Secundaria' },
      seccion: { id: 's1', nombre: 'A' },
      anioEscolar: { id: 'a1', anio: 2026 },
    };

    expect(ubicacionDeAsignacion(asignacion)).toBe('4to de Secundaria - Sección A (2026)');
  });

  it('distingue dos secciones «A» de grados distintos', () => {
    const cuarto: AsignacionDocente = {
      grado: { nombre: '4to de Secundaria' },
      seccion: { id: 's1', nombre: 'A' },
      anioEscolar: { id: 'a1', anio: 2026 },
    };
    const quinto: AsignacionDocente = { ...cuarto, grado: { nombre: '5to de Secundaria' } };

    expect(ubicacionDeAsignacion(cuarto)).not.toBe(ubicacionDeAsignacion(quinto));
  });

  it('toma el grado de la sección o del horario cuando no viene al nivel de la asignación', () => {
    const deSeccion: AsignacionDocente = {
      seccion: { id: 's1', nombre: 'B', grado: { nombre: '3ro de Secundaria' } },
      anioEscolar: { id: 'a1', anio: 2026 },
    };
    const deHorario: AsignacionDocente = {
      horario: {
        seccion_grado_anio: {
          nombre: 'C',
          grado: { nombre: '2do de Secundaria' },
          anio_escolar: { anio: 2025 },
        },
      },
    };

    expect(ubicacionDeAsignacion(deSeccion)).toBe('3ro de Secundaria - Sección B (2026)');
    expect(ubicacionDeAsignacion(deHorario)).toBe('2do de Secundaria - Sección C (2025)');
  });

  it('si falta el grado muestra solo la sección y el año, sin huecos', () => {
    const asignacion: AsignacionDocente = {
      seccion: { id: 's1', nombre: 'A' },
      anioEscolar: { id: 'a1', anio: 2026 },
    };

    expect(ubicacionDeAsignacion(asignacion)).toBe('Sección A (2026)');
  });
});
