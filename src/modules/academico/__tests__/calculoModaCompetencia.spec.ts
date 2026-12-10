import { describe, expect, it } from 'vitest';
import type { AporteCompetencia } from '../types/ConsolidacionCompetencias';
import {
  calcularModaNiveles,
  calcularResumenCompetencia,
  consolidarEstudianteCompetencia,
  determinarNivelCNEB,
} from '../utils/calculoModaCompetencia';

describe('Cálculo de Moda y Consolidación de Competencia (AC-H11)', () => {
  it('determina niveles CNEB correctos según la escala oficial', () => {
    expect(determinarNivelCNEB(18)).toBe('AD');
    expect(determinarNivelCNEB(17.99)).toBe('AD');
    expect(determinarNivelCNEB(17.49)).toBe('A');
    expect(determinarNivelCNEB(15.0)).toBe('A');
    expect(determinarNivelCNEB(14.0)).toBe('A');
    expect(determinarNivelCNEB(12.0)).toBe('B');
    expect(determinarNivelCNEB(10.99)).toBe('B');
    expect(determinarNivelCNEB(10.49)).toBe('C');
    expect(determinarNivelCNEB(11.0)).toBe('B');
    expect(determinarNivelCNEB(8.0)).toBe('C');
    expect(determinarNivelCNEB(null)).toBeNull();
  });

  it('CP-H11-01: Calcula la moda correctamente cuando hay una frecuencia ganadora (2 aportes A y 1 B)', () => {
    const aportes: AporteCompetencia[] = [
      {
        id: 'a1',
        entregableId: 'e1',
        entregableTitulo: 'Proyecto P (Padre consolidado)',
        esPadre: true,
        cursoNombre: 'Física',
        notaOriginal: 17.7,
        nivelLogro: 'A',
        estado: 'CALIFICADO',
        peso: 1,
      },
      {
        id: 'a2',
        entregableId: 'e2',
        entregableTitulo: 'Laboratorio L',
        esPadre: false,
        cursoNombre: 'Química',
        notaOriginal: 12.0,
        nivelLogro: 'B',
        estado: 'CALIFICADO',
        peso: 1,
      },
      {
        id: 'a3',
        entregableId: 'e3',
        entregableTitulo: 'Evaluación E',
        esPadre: false,
        cursoNombre: 'Biología',
        notaOriginal: 15.0,
        nivelLogro: 'A',
        estado: 'CALIFICADO',
        peso: 1,
      },
    ];

    const moda = calcularModaNiveles(aportes);
    expect(moda.esEmpate).toBe(false);
    expect(moda.nivel).toBe('A');
    expect(moda.totalVotos).toBe(3);
    expect(moda.frecuencias.A).toBe(2);
    expect(moda.frecuencias.B).toBe(1);
    expect(moda.textoResumen).toBe('A (2 de 3)');
  });

  it('CP-H11-02: Detecta empate bimodal 1:1 entre Física (A) y Química (B)', () => {
    const aportes: AporteCompetencia[] = [
      {
        id: 'a1',
        entregableId: 'e1',
        entregableTitulo: 'Guía de óptica',
        esPadre: false,
        cursoNombre: 'Física',
        notaOriginal: 15.5,
        nivelLogro: 'A',
        estado: 'CALIFICADO',
        peso: 1,
      },
      {
        id: 'a2',
        entregableId: 'e2',
        entregableTitulo: 'Soluciones químicas',
        esPadre: false,
        cursoNombre: 'Química',
        notaOriginal: 13.0,
        nivelLogro: 'B',
        estado: 'CALIFICADO',
        peso: 1,
      },
    ];

    const moda = calcularModaNiveles(aportes);
    expect(moda.esEmpate).toBe(true);
    expect(moda.nivel).toBeNull();
    expect(moda.nivelesEmpate).toEqual(['A', 'B']);
    expect(moda.textoResumen).toBe('Empate (A:B)');
  });

  it('CP-H11-03: Marca EMPATE_CRITICO para estudiante con empate bimodal sin decisión docente manual', () => {
    const aportes: AporteCompetencia[] = [
      {
        id: 'a1',
        entregableId: 'e1',
        entregableTitulo: 'Examen 1',
        esPadre: false,
        notaOriginal: 15,
        nivelLogro: 'A',
        estado: 'CALIFICADO',
        peso: 1,
      },
      {
        id: 'a2',
        entregableId: 'e2',
        entregableTitulo: 'Examen 2',
        esPadre: false,
        notaOriginal: 12,
        nivelLogro: 'B',
        estado: 'CALIFICADO',
        peso: 1,
      },
    ];

    const est = consolidarEstudianteCompetencia({
      matriculaId: 'm1',
      nombres: 'Gabriel',
      apellidoPaterno: 'Saire',
      apellidoMaterno: 'Vargas',
      documento: '71234567',
      aportes,
    });

    expect(est.estadoValidacion).toBe('EMPATE_CRITICO');
    expect(est.nivelFinal).toBeNull();
    expect(est.modaSugerida.esEmpate).toBe(true);
  });

  it('CP-H11-04: Permite resolución pedagógica manual en caso de empate con justificación', () => {
    const aportes: AporteCompetencia[] = [
      {
        id: 'a1',
        entregableId: 'e1',
        entregableTitulo: 'Examen 1',
        esPadre: false,
        notaOriginal: 15,
        nivelLogro: 'A',
        estado: 'CALIFICADO',
        peso: 1,
      },
      {
        id: 'a2',
        entregableId: 'e2',
        entregableTitulo: 'Examen 2',
        esPadre: false,
        notaOriginal: 12,
        nivelLogro: 'B',
        estado: 'CALIFICADO',
        peso: 1,
      },
    ];

    const est = consolidarEstudianteCompetencia({
      matriculaId: 'm1',
      nombres: 'Gabriel',
      apellidoPaterno: 'Saire',
      apellidoMaterno: 'Vargas',
      documento: '71234567',
      aportes,
      nivelManual: 'A',
      observacionManual: 'Se acordó en reunión técnica dar prevalencia al logro de Física.',
      ultimoDocente: 'Prof. Ana Salas',
    });

    expect(est.estadoValidacion).toBe('VALIDADO');
    expect(est.nivelFinal).toBe('A');
    expect(est.observacion).toContain('reunión técnica');
  });

  it('CP-H11-05: Si un aporte obligatorio está PENDIENTE, la competencia permanece PENDIENTE', () => {
    const aportes: AporteCompetencia[] = [
      {
        id: 'a1',
        entregableId: 'e1',
        entregableTitulo: 'Examen 1',
        esPadre: false,
        notaOriginal: 16,
        nivelLogro: 'A',
        estado: 'CALIFICADO',
        peso: 1,
      },
      {
        id: 'a2',
        entregableId: 'e2',
        entregableTitulo: 'Examen 2',
        esPadre: false,
        notaOriginal: null,
        nivelLogro: null,
        estado: 'PENDIENTE',
        peso: 1,
      },
    ];

    const est = consolidarEstudianteCompetencia({
      matriculaId: 'm2',
      nombres: 'Diego',
      apellidoPaterno: 'Gómez',
      apellidoMaterno: 'Salazar',
      documento: '71234568',
      aportes,
    });

    expect(est.estadoValidacion).toBe('PENDIENTE');
    expect(est.bloqueadoPorPendiente).toBe(true);
    expect(est.nivelFinal).toBeNull();
  });

  it('CP-H11-06: Si todos los aportes están EXONERADOS, no genera nota ficticia y marca EXONERADO', () => {
    const aportes: AporteCompetencia[] = [
      {
        id: 'a1',
        entregableId: 'e1',
        entregableTitulo: 'Examen 1',
        esPadre: false,
        notaOriginal: null,
        nivelLogro: null,
        estado: 'EXONERADO',
        peso: 1,
      },
    ];

    const est = consolidarEstudianteCompetencia({
      matriculaId: 'm3',
      nombres: 'Valeria',
      apellidoPaterno: 'Mendoza',
      apellidoMaterno: 'Lozano',
      documento: '71234569',
      aportes,
    });

    expect(est.estadoValidacion).toBe('EXONERADO');
    expect(est.nivelFinal).toBeNull();
    expect(est.modaSugerida.textoResumen).toBe('Exonerado sin nota');
  });

  it('CP-H11-07: Calcula métricas para la tarjeta de resumen del área', () => {
    const aportesValidados: AporteCompetencia[] = [
      {
        id: 'a1',
        entregableId: 'e1',
        entregableTitulo: 'P1',
        esPadre: false,
        notaOriginal: 16,
        nivelLogro: 'A',
        estado: 'CALIFICADO',
        peso: 1,
      },
    ];

    const estudiantes = [
      consolidarEstudianteCompetencia({
        matriculaId: '1',
        nombres: 'A',
        apellidoPaterno: 'B',
        apellidoMaterno: 'C',
        documento: '1',
        aportes: aportesValidados,
      }),
      consolidarEstudianteCompetencia({
        matriculaId: '2',
        nombres: 'D',
        apellidoPaterno: 'E',
        apellidoMaterno: 'F',
        documento: '2',
        aportes: [
          {
            id: 'a2',
            entregableId: 'e1',
            entregableTitulo: 'P1',
            esPadre: false,
            notaOriginal: 16,
            nivelLogro: 'A',
            estado: 'CALIFICADO',
            peso: 1,
          },
          {
            id: 'a3',
            entregableId: 'e2',
            entregableTitulo: 'P2',
            esPadre: false,
            notaOriginal: 12,
            nivelLogro: 'B',
            estado: 'CALIFICADO',
            peso: 1,
          },
        ],
      }),
    ];

    const resumen = calcularResumenCompetencia({
      competenciaId: 'comp1',
      codigo: 'C1',
      nombre: 'Explica el mundo físico',
      descripcion: 'Comprende y usa conocimientos científicos...',
      cursosAportantes: ['Física', 'Química'],
      totalEntregables: 2,
      entregablesCompletados: 2,
      estudiantes,
    });

    expect(resumen.totalEstudiantes).toBe(2);
    expect(resumen.estudiantesValidados).toBe(1);
    expect(resumen.empatesCriticos).toBe(1);
    expect(resumen.estado).toBe('PENDIENTE_VALIDAR');
  });

  it('distingue el resultado calculado automáticamente de una validación manual', () => {
    const est = consolidarEstudianteCompetencia({
      matriculaId: 'm-auto',
      nombres: 'Ana',
      apellidoPaterno: 'QA',
      apellidoMaterno: '',
      documento: '70000001',
      aportes: [
        {
          id: 'aporte-auto',
          entregableId: 'e-auto',
          entregableTitulo: 'Evidencia automática',
          esPadre: false,
          notaOriginal: 15,
          nivelLogro: 'A',
          estado: 'CALIFICADO',
          peso: 1,
        },
      ],
    });

    expect(est.estadoValidacion).toBe('VALIDADO');
    expect(est.esValidacionManual).toBe(false);
    expect(est.nivelFinal).toBe('A');
  });

  it('cuenta a estudiantes exonerados como resueltos para el estado de la competencia', () => {
    const estudiantes = [
      consolidarEstudianteCompetencia({
        matriculaId: 'm1',
        nombres: 'Diego',
        apellidoPaterno: 'Gómez',
        apellidoMaterno: '',
        documento: '71234568',
        aportes: [
          {
            id: 'a1',
            entregableId: 'e1',
            entregableTitulo: 'Evidencia',
            esPadre: false,
            notaOriginal: 16,
            nivelLogro: 'A',
            estado: 'CALIFICADO',
            peso: 1,
          },
        ],
      }),
      consolidarEstudianteCompetencia({
        matriculaId: 'm2',
        nombres: 'Patricia',
        apellidoPaterno: 'Rosas',
        apellidoMaterno: '',
        documento: '77665544',
        aportes: [
          {
            id: 'a2',
            entregableId: 'e1',
            entregableTitulo: 'Evidencia',
            esPadre: false,
            notaOriginal: null,
            nivelLogro: null,
            estado: 'EXONERADO',
            peso: 1,
          },
        ],
      }),
    ];

    const resumen = calcularResumenCompetencia({
      competenciaId: 'comp-ef',
      codigo: 'C1',
      nombre: 'Se desenvuelve de manera autónoma',
      descripcion: 'Motricidad',
      cursosAportantes: ['Educación Física'],
      totalEntregables: 1,
      entregablesCompletados: 1,
      estudiantes,
    });

    expect(resumen.totalEstudiantes).toBe(2);
    expect(resumen.estudiantesValidados).toBe(1);
    expect(resumen.exonerados).toBe(1);
    expect(resumen.empatesCriticos).toBe(0);
    expect(resumen.estado).toBe('CALCULADA');
  });
});

