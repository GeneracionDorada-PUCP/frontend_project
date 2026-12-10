import { describe, expect, it } from 'vitest';
import type { ResultadoConsolidacionAnual } from '../types/ConsolidacionAnual';
import {
  describirMotivoAnual,
  resumirPendientesAnuales,
} from '../utils/resumirConsolidacionAnual';

function resultado(overrides: Partial<ResultadoConsolidacionAnual>): ResultadoConsolidacionAnual {
  return {
    matriculaId: 'm1',
    estudiante: 'García López, Mateo',
    codigoEstudiante: 'EST-001',
    grado: '4to de Secundaria',
    seccion: 'A',
    competenciaId: 'c1',
    competencia: 'Diseña soluciones tecnológicas',
    area: 'Ciencia y Tecnología',
    estado: 'BLOQUEADA',
    nivelRecomendado: null,
    nivelPersistido: null,
    registradoPor: null,
    valorOrdinal: null,
    periodoOrigen: null,
    notasPeriodos: [],
    advertencias: [],
    bloqueos: ['COBERTURA_ANUAL_INSUFICIENTE: la competencia debe tener nivel válido en más de un periodo.'],
    ...overrides,
  };
}

describe('resumirConsolidacionAnual', () => {
  it('traduce códigos técnicos a lenguaje claro', () => {
    expect(
      describirMotivoAnual([
        'COBERTURA_ANUAL_INSUFICIENTE: la competencia debe tener nivel válido en más de un periodo.',
      ]),
    ).toBe('Falta evaluar en al menos 2 bimestres.');
    expect(
      describirMotivoAnual(['RESULTADO_CALIFICADO_SIN_NIVEL: falta asignar nivel.']),
    ).toBe('Falta asignar nivel de logro (AD, A, B o C).');
  });

  it('agrupa pendientes por área y competencia con conteos por sección', () => {
    const grupos = resumirPendientesAnuales([
      resultado({ matriculaId: 'm1', estudiante: 'Mateo', grado: '4to', seccion: 'A' }),
      resultado({ matriculaId: 'm2', estudiante: 'Sofía', grado: '4to', seccion: 'A' }),
      resultado({ matriculaId: 'm3', estudiante: 'Camila', grado: '5to', seccion: 'A' }),
      resultado({
        matriculaId: 'm4',
        estudiante: 'Diego',
        estado: 'CONSOLIDABLE',
        bloqueos: [],
      }),
    ]);

    expect(grupos).toHaveLength(1);
    expect(grupos[0]).toMatchObject({
      area: 'Ciencia y Tecnología',
      competencia: 'Diseña soluciones tecnológicas',
      motivo: 'Falta evaluar en al menos 2 bimestres.',
      totalEstudiantes: 3,
      resumenSecciones: '4to A: 2 · 5to A: 1',
    });
  });
});
