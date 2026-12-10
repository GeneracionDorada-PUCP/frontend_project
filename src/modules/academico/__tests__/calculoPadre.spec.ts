import { describe, expect, it } from 'vitest';
import {
  consolidarEstudiantePadre,
  equivalenciaCNEB,
  resolverNivelLogro,
} from '../utils/calculoPadre';

describe('Cálculo ponderado jerárquico de entregables padre (AC-H16)', () => {
  const estudianteMock = {
    matriculaId: 'm1',
    codigo: '2026001',
    nombre: 'Valeria Quispe',
  };

  it('calcula la fórmula cuantitativa institucional exacta: (12*1 + 13*1 + 19*8)/10 = 17.70', () => {
    const notas = {
      h1: {
        hojaId: 'h1',
        hojaTitulo: 'Práctica 1',
        peso: 1,
        pesoRelativo: 10,
        nota: 12,
        nivel: null,
        exonerado: false,
        motivoExoneracion: null,
      },
      h2: {
        hojaId: 'h2',
        hojaTitulo: 'Práctica 2',
        peso: 1,
        pesoRelativo: 10,
        nota: 13,
        nivel: null,
        exonerado: false,
        motivoExoneracion: null,
      },
      h3: {
        hojaId: 'h3',
        hojaTitulo: 'Proyecto Final',
        peso: 8,
        pesoRelativo: 80,
        nota: 19,
        nivel: null,
        exonerado: false,
        motivoExoneracion: null,
      },
    };

    const resultado = consolidarEstudiantePadre(estudianteMock, notas, 'CUANTITATIVO');
    expect(resultado.estado).toBe('COMPLETO');
    // La nota se muestra y se convierte redondeada: 17.70 → 18 (AD)
    expect(resultado.promedioPonderado).toBe(18);
    expect(resultado.promedioFormateado).toBe('18');
    expect(resultado.nivelLogro).toBe('AD');
    expect(resultado.desgloseFormula).toContain('17.70 → 18');
  });

  it('excluye hojas exoneradas y normaliza pesos válidos restantes', () => {
    const notas = {
      h1: {
        hojaId: 'h1',
        hojaTitulo: 'Práctica 1',
        peso: 1,
        pesoRelativo: 10,
        nota: 15,
        nivel: null,
        exonerado: false,
        motivoExoneracion: null,
      },
      h2: {
        hojaId: 'h2',
        hojaTitulo: 'Práctica 2',
        peso: 1,
        pesoRelativo: 10,
        nota: null,
        nivel: null,
        exonerado: true,
        motivoExoneracion: 'Exoneración médica',
      },
      h3: {
        hojaId: 'h3',
        hojaTitulo: 'Proyecto Final',
        peso: 8,
        pesoRelativo: 80,
        nota: 18,
        nivel: null,
        exonerado: false,
        motivoExoneracion: null,
      },
    };

    // (15*1 + 18*8) / 9 = (15 + 144) / 9 = 159 / 9 = 17.6666... -> 17.67 -> se muestra 18
    const resultado = consolidarEstudiantePadre(estudianteMock, notas, 'CUANTITATIVO');
    expect(resultado.estado).toBe('COMPLETO');
    expect(resultado.promedioPonderado).toBe(18);
    expect(resultado.promedioFormateado).toBe('18');
  });

  it('un hijo obligatorio pendiente impide declarar completo al padre', () => {
    const notas = {
      h1: {
        hojaId: 'h1',
        hojaTitulo: 'Práctica 1',
        peso: 5,
        pesoRelativo: 50,
        nota: 16,
        nivel: null,
        exonerado: false,
        motivoExoneracion: null,
      },
      h2: {
        hojaId: 'h2',
        hojaTitulo: 'Examen',
        peso: 5,
        pesoRelativo: 50,
        nota: null,
        nivel: null,
        exonerado: false,
        motivoExoneracion: null,
      },
    };

    const resultado = consolidarEstudiantePadre(estudianteMock, notas, 'CUANTITATIVO');
    expect(resultado.estado).toBe('PENDIENTE');
    expect(resultado.promedioPonderado).toBeNull();
    expect(resultado.promedioFormateado).toBe('—');
    expect(resultado.hojasPendientes).toEqual(['Examen']);
  });

  it('si todas las hojas están exoneradas, no inventa nota y reporta EXONERADO', () => {
    const notas = {
      h1: {
        hojaId: 'h1',
        hojaTitulo: 'Práctica 1',
        peso: 5,
        pesoRelativo: 50,
        nota: null,
        nivel: null,
        exonerado: true,
        motivoExoneracion: 'Resolución Directoral',
      },
      h2: {
        hojaId: 'h2',
        hojaTitulo: 'Examen',
        peso: 5,
        pesoRelativo: 50,
        nota: null,
        nivel: null,
        exonerado: true,
        motivoExoneracion: 'Resolución Directoral',
      },
    };

    const resultado = consolidarEstudiantePadre(estudianteMock, notas, 'CUANTITATIVO');
    expect(resultado.estado).toBe('EXONERADO');
    expect(resultado.promedioPonderado).toBeNull();
    expect(resultado.promedioFormateado).toBe('EXONERADO');
  });

  it('aplica redondeo cualitativo con empate 0.5 hacia el nivel inferior', () => {
    // C=0, B=1 -> Promedio 0.5 -> Redondea hacia abajo a C
    expect(resolverNivelLogro(0.5)).toBe('C');
    // B=1, A=2 -> Promedio 1.5 -> Redondea hacia abajo a B
    expect(resolverNivelLogro(1.5)).toBe('B');
    // A=2, AD=3 -> Promedio 2.5 -> Redondea hacia abajo a A
    expect(resolverNivelLogro(2.5)).toBe('A');

    // Superior a 0.5 pasa a B
    expect(resolverNivelLogro(0.51)).toBe('B');
    expect(resolverNivelLogro(1.51)).toBe('A');
    expect(resolverNivelLogro(2.51)).toBe('AD');
  });

  it('calcula correctamente el régimen cualitativo con pesos', () => {
    const notas = {
      h1: {
        hojaId: 'h1',
        hojaTitulo: 'Actividad B',
        peso: 1,
        pesoRelativo: 50,
        nota: null,
        nivel: 'B', // 1
        exonerado: false,
        motivoExoneracion: null,
      },
      h2: {
        hojaId: 'h2',
        hojaTitulo: 'Actividad A',
        peso: 1,
        pesoRelativo: 50,
        nota: null,
        nivel: 'A', // 2
        exonerado: false,
        motivoExoneracion: null,
      },
    };

    // Ordinal promedio = (1*1 + 2*1) / 2 = 1.5 -> empate exacto hacia abajo -> B
    const resultado = consolidarEstudiantePadre(estudianteMock, notas, 'CUALITATIVO');
    expect(resultado.estado).toBe('COMPLETO');
    expect(resultado.nivelLogro).toBe('B');
    expect(resultado.promedioFormateado).toBe('B');
  });

  it('resuelve equivalencia CNEB correctamente', () => {
    expect(equivalenciaCNEB(20)).toBe('AD');
    expect(equivalenciaCNEB(18)).toBe('AD');
    expect(equivalenciaCNEB(17.99)).toBe('A');
    expect(equivalenciaCNEB(14)).toBe('A');
    expect(equivalenciaCNEB(13.99)).toBe('B');
    expect(equivalenciaCNEB(11)).toBe('B');
    expect(equivalenciaCNEB(10.99)).toBe('C');
    expect(equivalenciaCNEB(0)).toBe('C');
  });
});

