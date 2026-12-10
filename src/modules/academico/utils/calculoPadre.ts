/**
 * @fileoverview Funciones puras para el cálculo ponderado jerárquico de entregables padre (AC-H16).
 * Sigue fielmente la fórmula institucional:
 *   Resultado del padre = sum(hijo * peso) / sum(pesos participantes)
 * Y la equivalencia cualitativa con redondeo institucional (empate 0.5 hacia abajo).
 * @author Generación Dorada
 * @date 11/11/2026
 */

import type {
  ComponenteDesglose,
  EstudianteConsolidacionCurso,
  EstudianteConsolidacionPadre,
  NotaComponenteCurso,
  NotaHijoEstudiante,
} from '../types/CalculoPadre';
import { redondearNota } from './redondeoNota';

const ORDINALES_CUALITATIVOS: Record<string, number> = {
  C: 0,
  B: 1,
  A: 2,
  AD: 3,
};

/**
 * Resuelve el nivel cualitativo a partir de un valor continuo ordinal [0, 3].
 * La regla institucional redondea con empate exacto de 0.5 hacia el nivel inferior.
 */
export function resolverNivelLogro(ordinalContinuo: number): string {
  if (ordinalContinuo <= 0.5) {
    return 'C';
  }
  if (ordinalContinuo <= 1.5) {
    return 'B';
  }
  if (ordinalContinuo <= 2.5) {
    return 'A';
  }
  return 'AD';
}

/**
 * Convierte una nota cuantitativa del sistema peruano (0 a 20) al nivel de logro CNEB.
 */
export function equivalenciaCNEB(nota: number): string {
  if (nota >= 18) {
    return 'AD';
  }
  if (nota >= 14) {
    return 'A';
  }
  if (nota >= 11) {
    return 'B';
  }
  return 'C';
}

/**
 * Calcula el resultado consolidado del entregable padre para un estudiante
 * a partir de las notas de sus hojas hijas participantes.
 */
export function consolidarEstudiantePadre(
  estudiante: {
    matriculaId: string;
    codigo: string;
    nombre: string;
  },
  notasHijos: Record<string, NotaHijoEstudiante>,
  tipoRegistro: 'CUANTITATIVO' | 'CUALITATIVO' = 'CUANTITATIVO',
): EstudianteConsolidacionPadre {
  const lista = Object.values(notasHijos);
  const hojasPendientes: string[] = [];

  for (const item of lista) {
    if (!item.exonerado && item.nota === null && !item.nivel) {
      hojasPendientes.push(item.hojaTitulo);
    }
  }

  // 1. Si todas las hojas están exoneradas
  const todasExoneradas = lista.length > 0 && lista.every((item) => item.exonerado);
  if (todasExoneradas) {
    return {
      matriculaId: estudiante.matriculaId,
      codigo: estudiante.codigo,
      nombre: estudiante.nombre,
      notasHijos,
      estado: 'EXONERADO',
      promedioPonderado: null,
      promedioFormateado: 'EXONERADO',
      nivelLogro: null,
      desgloseFormula: 'Todas las hojas participantes están cubiertas por exoneración autorizada.',
      hojasPendientes: [],
      detalleCalculo: {
        componentes: lista.map((item) => ({
          hojaId: item.hojaId,
          hojaTitulo: item.hojaTitulo,
          peso: item.peso,
          nota: null,
          nivel: null,
          exonerado: true,
          motivoExoneracion: item.motivoExoneracion,
          subtotal: null,
        })),
        sumaPesosParticipantes: 0,
        sumaPonderada: 0,
        divisor: 0,
        promedio: null,
        nivelLogro: null,
        tipoRegistro,
        hojasPendientes: [],
        todasExoneradas: true,
      },
    };
  }

  // 2. Si hay al menos una hoja obligatoria pendiente
  if (hojasPendientes.length > 0) {
    return {
      matriculaId: estudiante.matriculaId,
      codigo: estudiante.codigo,
      nombre: estudiante.nombre,
      notasHijos,
      estado: 'PENDIENTE',
      promedioPonderado: null,
      promedioFormateado: '—',
      nivelLogro: null,
      desgloseFormula: `Pendiente de calificación en: ${hojasPendientes.join(', ')}`,
      hojasPendientes,
      detalleCalculo: {
        componentes: lista.map((item) => ({
          hojaId: item.hojaId,
          hojaTitulo: item.hojaTitulo,
          peso: item.peso,
          nota: item.nota,
          nivel: item.nivel,
          exonerado: item.exonerado,
          motivoExoneracion: item.motivoExoneracion,
          subtotal: item.nota !== null ? item.nota * item.peso : null,
        })),
        sumaPesosParticipantes: 0,
        sumaPonderada: 0,
        divisor: 0,
        promedio: null,
        nivelLogro: null,
        tipoRegistro,
        hojasPendientes,
        todasExoneradas: false,
      },
    };
  }

  // 3. Hojas participantes (excluyendo exoneradas)
  const participantes = lista.filter((item) => !item.exonerado);
  if (participantes.length === 0) {
    return {
      matriculaId: estudiante.matriculaId,
      codigo: estudiante.codigo,
      nombre: estudiante.nombre,
      notasHijos,
      estado: 'PENDIENTE',
      promedioPonderado: null,
      promedioFormateado: '—',
      nivelLogro: null,
      desgloseFormula: 'Sin hojas evaluables aplicables.',
      hojasPendientes: [],
    };
  }

  const sumaPesos = participantes.reduce((acc, item) => acc + item.peso, 0);
  const factorDivisor = sumaPesos > 0 ? sumaPesos : participantes.length;

  if (tipoRegistro === 'CUALITATIVO') {
    const terminos: string[] = [];
    const componentes: ComponenteDesglose[] = [];
    let sumaPonderadaOrdinal = 0;

    for (const item of lista) {
      if (item.exonerado) {
        componentes.push({
          hojaId: item.hojaId,
          hojaTitulo: item.hojaTitulo,
          peso: item.peso,
          nota: null,
          nivel: null,
          exonerado: true,
          motivoExoneracion: item.motivoExoneracion,
          subtotal: null,
        });
        continue;
      }
      const nivel = (item.nivel ?? '').toUpperCase();
      const ordinal = ORDINALES_CUALITATIVOS[nivel] ?? 0;
      const peso = sumaPesos > 0 ? item.peso : 1;
      const subtotal = ordinal * peso;
      sumaPonderadaOrdinal += subtotal;
      terminos.push(`(${nivel}:${ordinal} × ${peso})`);
      componentes.push({
        hojaId: item.hojaId,
        hojaTitulo: item.hojaTitulo,
        peso,
        nota: ordinal,
        nivel,
        exonerado: false,
        motivoExoneracion: null,
        subtotal,
      });
    }

    const promedioOrdinal = sumaPonderadaOrdinal / factorDivisor;
    const nivelFinal = resolverNivelLogro(promedioOrdinal);
    const desglose = `[${terminos.join(' + ')}] / ${factorDivisor} = ${promedioOrdinal.toFixed(2)} → ${nivelFinal}`;

    return {
      matriculaId: estudiante.matriculaId,
      codigo: estudiante.codigo,
      nombre: estudiante.nombre,
      notasHijos,
      estado: 'COMPLETO',
      promedioPonderado: Number(promedioOrdinal.toFixed(2)),
      promedioFormateado: nivelFinal,
      nivelLogro: nivelFinal,
      desgloseFormula: desglose,
      hojasPendientes: [],
      detalleCalculo: {
        componentes,
        sumaPesosParticipantes: sumaPesos,
        sumaPonderada: sumaPonderadaOrdinal,
        divisor: factorDivisor,
        promedio: Number(promedioOrdinal.toFixed(2)),
        promedioOrdinal,
        nivelLogro: nivelFinal,
        tipoRegistro: 'CUALITATIVO',
        hojasPendientes: [],
        todasExoneradas: false,
      },
    };
  }

  // Régimen CUANTITATIVO
  const terminos: string[] = [];
  const componentes: ComponenteDesglose[] = [];
  let sumaPonderada = 0;

  for (const item of lista) {
    if (item.exonerado) {
      componentes.push({
        hojaId: item.hojaId,
        hojaTitulo: item.hojaTitulo,
        peso: item.peso,
        nota: null,
        nivel: null,
        exonerado: true,
        motivoExoneracion: item.motivoExoneracion,
        subtotal: null,
      });
      continue;
    }
    const valorNota = item.nota ?? 0;
    const peso = sumaPesos > 0 ? item.peso : 1;
    const subtotal = Number((valorNota * peso).toFixed(2));
    sumaPonderada += valorNota * peso;
    terminos.push(`(${valorNota.toFixed(2)} × ${peso})`);
    componentes.push({
      hojaId: item.hojaId,
      hojaTitulo: item.hojaTitulo,
      peso,
      nota: valorNota,
      nivel: null,
      exonerado: false,
      motivoExoneracion: null,
      subtotal,
    });
  }

  const promedio = Number((sumaPonderada / factorDivisor).toFixed(2));
  // La nota que se muestra y la que se convierte a nivel es la redondeada (10.5 → 11)
  const promedioRedondeado = redondearNota(promedio);
  const nivelLogro = equivalenciaCNEB(promedioRedondeado);
  const desglose = `[${terminos.join(' + ')}] / ${factorDivisor} = ${promedio.toFixed(2)} → ${promedioRedondeado}`;

  return {
    matriculaId: estudiante.matriculaId,
    codigo: estudiante.codigo,
    nombre: estudiante.nombre,
    notasHijos,
    estado: 'COMPLETO',
    promedioPonderado: promedioRedondeado,
    promedioFormateado: String(promedioRedondeado),
    nivelLogro,
    desgloseFormula: desglose,
    hojasPendientes: [],
    detalleCalculo: {
      componentes,
      sumaPesosParticipantes: sumaPesos,
      sumaPonderada: Number(sumaPonderada.toFixed(2)),
      divisor: factorDivisor,
      promedio,
      nivelLogro,
      tipoRegistro: 'CUANTITATIVO',
      hojasPendientes: [],
      todasExoneradas: false,
    },
  };
}

/**
 * Calcula la consolidación de la nota final del curso en el bimestre para un estudiante,
 * combinando ponderadamente los instrumentos de Nivel 1 (entregables padre y hojas terminales directas).
 */
export function consolidarEstudianteCurso(
  estudiante: {
    matriculaId: string;
    codigo: string;
    nombre: string;
  },
  notasComponentes: Record<string, NotaComponenteCurso>,
  tipoRegistro: 'CUANTITATIVO' | 'CUALITATIVO' = 'CUANTITATIVO',
): EstudianteConsolidacionCurso {
  const lista = Object.values(notasComponentes);
  const componentesPendientes: string[] = [];

  for (const item of lista) {
    if (!item.exonerado && (item.estado === 'PENDIENTE' || (item.nota === null && !item.nivel))) {
      componentesPendientes.push(item.itemTitulo);
    }
  }

  // 1. Todas exoneradas
  const todasExoneradas = lista.length > 0 && lista.every((item) => item.exonerado);
  if (todasExoneradas) {
    return {
      matriculaId: estudiante.matriculaId,
      codigo: estudiante.codigo,
      nombre: estudiante.nombre,
      notasComponentes,
      estado: 'EXONERADO',
      promedioPonderado: null,
      promedioFormateado: 'EXONERADO',
      nivelLogro: null,
      desgloseFormula: 'Todas las evaluaciones del curso están cubiertas por exoneración autorizada.',
      componentesPendientes: [],
    };
  }

  // 2. Al menos una pendiente
  if (componentesPendientes.length > 0) {
    return {
      matriculaId: estudiante.matriculaId,
      codigo: estudiante.codigo,
      nombre: estudiante.nombre,
      notasComponentes,
      estado: 'PENDIENTE',
      promedioPonderado: null,
      promedioFormateado: '—',
      nivelLogro: null,
      desgloseFormula: `Pendiente en: ${componentesPendientes.join(', ')}`,
      componentesPendientes,
    };
  }

  // 3. Participantes
  const participantes = lista.filter((item) => !item.exonerado);
  if (participantes.length === 0) {
    return {
      matriculaId: estudiante.matriculaId,
      codigo: estudiante.codigo,
      nombre: estudiante.nombre,
      notasComponentes,
      estado: 'PENDIENTE',
      promedioPonderado: null,
      promedioFormateado: '—',
      nivelLogro: null,
      desgloseFormula: 'Sin componentes evaluables aplicables.',
      componentesPendientes: [],
    };
  }

  const sumaPesos = participantes.reduce((acc, item) => acc + item.peso, 0);
  const factorDivisor = sumaPesos > 0 ? sumaPesos : participantes.length;

  if (tipoRegistro === 'CUALITATIVO') {
    const terminos: string[] = [];
    let sumaPonderadaOrdinal = 0;

    for (const item of participantes) {
      const nivel = (item.nivel ?? '').toUpperCase();
      const ordinal = ORDINALES_CUALITATIVOS[nivel] ?? 0;
      const peso = sumaPesos > 0 ? item.peso : 1;
      sumaPonderadaOrdinal += ordinal * peso;
      terminos.push(`(${nivel}:${ordinal} × ${peso})`);
    }

    const promedioOrdinal = sumaPonderadaOrdinal / factorDivisor;
    const nivelFinal = resolverNivelLogro(promedioOrdinal);
    const desglose = `[${terminos.join(' + ')}] / ${factorDivisor} = ${promedioOrdinal.toFixed(2)} → ${nivelFinal}`;

    return {
      matriculaId: estudiante.matriculaId,
      codigo: estudiante.codigo,
      nombre: estudiante.nombre,
      notasComponentes,
      estado: 'COMPLETO',
      promedioPonderado: Number(promedioOrdinal.toFixed(2)),
      promedioFormateado: nivelFinal,
      nivelLogro: nivelFinal,
      desgloseFormula: desglose,
      componentesPendientes: [],
    };
  }

  // Cuantitativo
  const terminos: string[] = [];
  let sumaPonderada = 0;

  for (const item of participantes) {
    const valorNota = item.nota ?? 0;
    const peso = sumaPesos > 0 ? item.peso : 1;
    sumaPonderada += valorNota * peso;
    terminos.push(`(${valorNota.toFixed(2)} × ${peso})`);
  }

  const promedio = Number((sumaPonderada / factorDivisor).toFixed(2));
  // La nota que se muestra y la que se convierte a nivel es la redondeada (10.5 → 11)
  const promedioRedondeado = redondearNota(promedio);
  const nivelLogro = equivalenciaCNEB(promedioRedondeado);
  const desglose = `[${terminos.join(' + ')}] / ${factorDivisor} = ${promedio.toFixed(2)} → ${promedioRedondeado}`;

  return {
    matriculaId: estudiante.matriculaId,
    codigo: estudiante.codigo,
    nombre: estudiante.nombre,
    notasComponentes,
    estado: 'COMPLETO',
    promedioPonderado: promedioRedondeado,
    promedioFormateado: String(promedioRedondeado),
    nivelLogro,
    desgloseFormula: desglose,
    componentesPendientes: [],
  };
}
