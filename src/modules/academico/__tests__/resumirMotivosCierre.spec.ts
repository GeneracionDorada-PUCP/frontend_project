import { describe, expect, it } from 'vitest';
import { resumirCoberturaAnual } from '../utils/resumirMotivosCierre';

describe('resumirCoberturaAnual', () => {
  it('agrupa varios estudiantes de una misma competencia mostrando solo el total', () => {
    const resumen = resumirCoberturaAnual([
      {
        codigo: 'COBERTURA_ANUAL_INSUFICIENTE',
        competencia: 'Diseña soluciones',
        estudiante: 'm1',
        mensaje: 'detalle 1',
      },
      {
        codigo: 'COBERTURA_ANUAL_INSUFICIENTE',
        competencia: 'Diseña soluciones',
        estudiante: 'm2',
        mensaje: 'detalle 2',
      },
      {
        codigo: 'COBERTURA_ANUAL_INSUFICIENTE',
        competencia: 'Diseña soluciones',
        estudiante: 'm3',
        mensaje: 'detalle 3',
      },
    ]);

    expect(resumen).toBe(
      'Falta evaluar «Diseña soluciones» en este periodo para 3 estudiantes (mínimo 2 bimestres).',
    );
  });

  it('resume varias competencias con sus respectivos conteos', () => {
    const resumen = resumirCoberturaAnual([
      {
        codigo: 'COBERTURA_ANUAL_INSUFICIENTE',
        competencia: 'Diseña soluciones',
        estudiante: 'm1',
        mensaje: 'd1',
      },
      {
        codigo: 'COBERTURA_ANUAL_INSUFICIENTE',
        competencia: 'Explica el mundo',
        estudiante: 'm1',
        mensaje: 'd2',
      },
      {
        codigo: 'COBERTURA_ANUAL_INSUFICIENTE',
        competencia: 'Explica el mundo',
        estudiante: 'm2',
        mensaje: 'd3',
      },
    ]);

    expect(resumen).toBe(
      'Falta evaluar 2 competencias en este periodo (mínimo 2 bimestres): «Diseña soluciones» (1 estudiante); «Explica el mundo» (2 estudiantes).',
    );
  });

  it('devuelve null cuando no hay motivos de cobertura anual', () => {
    expect(resumirCoberturaAnual([{ codigo: 'NOTA_PENDIENTE', mensaje: 'falta nota' }])).toBeNull();
  });
});
