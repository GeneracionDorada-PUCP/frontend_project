/**
 * @fileoverview Tipos para la visualización del árbol de entregables, cálculo del padre y revisión de contenidos (AC-H16).
 * @author Generación Dorada
 * @date 11/11/2026
 */

import type { HojaCursoNotas } from './EvaluacionesNotas';

export type TipoItemArbol = 'PADRE' | 'HOJA_RAIZ';

/** Elemento de nivel 1 en el árbol de entregables del curso (padre o terminal raíz). */
export interface ItemArbolEntregable {
  tipo: TipoItemArbol;
  id: string;
  titulo: string;
  descripcion?: string | null;
  peso: number;
  pesoCursoPorcentaje: number;
  competenciaNombre?: string | null;
  /** Competencias asociadas al propio elemento, no a sus hijos. */
  competencias?: { id: string; nombre: string }[];
  hijos?: HojaCursoNotas[];
  total: number;
  calificados: number;
  porcentaje: number;
  hoja?: HojaCursoNotas;
}

export interface NodoArbolEntregable {
  id: string;
  titulo: string;
  descripcion: string | null;
  nivel: number;
  esPadre: boolean;
  entregablePadreId: string | null;
  peso: number;
  pesoPorcentaje: number;
  competenciaId: string | null;
  competenciaNombre: string | null;
  estado: 'BORRADOR' | 'HABILITADO' | 'CERRADO';
  estadoEvaluacion: 'CALIFICADO' | 'EN_CURSO' | 'PENDIENTE' | 'VACIO';
  totalRegistros: number;
  calificados: number;
  pendientes: number;
  exonerados: number;
  porcentajeAvance: number;
  hijos: NodoArbolEntregable[];
}

export interface ComponenteDesglose {
  hojaId: string;
  hojaTitulo: string;
  peso: number;
  nota: number | null;
  nivel: string | null;
  exonerado: boolean;
  motivoExoneracion: string | null;
  subtotal: number | null;
}

export interface DetalleCalculoPadre {
  componentes: ComponenteDesglose[];
  sumaPesosParticipantes: number;
  sumaPonderada: number;
  divisor: number;
  promedio: number | null;
  promedioOrdinal?: number;
  nivelLogro: string | null;
  tipoRegistro: 'CUANTITATIVO' | 'CUALITATIVO';
  hojasPendientes: string[];
  todasExoneradas: boolean;
}

export interface NotaHijoEstudiante {
  hojaId: string;
  hojaTitulo: string;
  peso: number;
  pesoRelativo: number;
  nota: number | null;
  nivel: string | null;
  exonerado: boolean;
  motivoExoneracion: string | null;
}

export interface EstudianteConsolidacionPadre {
  matriculaId: string;
  codigo: string;
  nombre: string;
  notasHijos: Record<string, NotaHijoEstudiante>;
  estado: 'COMPLETO' | 'PENDIENTE' | 'EXONERADO';
  promedioPonderado: number | null;
  promedioFormateado: string;
  nivelLogro: string | null;
  desgloseFormula: string;
  hojasPendientes: string[];
  detalleCalculo?: DetalleCalculoPadre;
}

export interface ColumnaHijoPadre {
  id: string;
  titulo: string;
  peso: number;
  pesoPorcentaje: number;
  competenciaNombre: string | null;
}

export interface ItemBloqueoContenido {
  matriculaId: string;
  codigoEstudiante: string;
  nombreEstudiante: string;
  hojaId: string;
  hojaTitulo: string;
  motivo: string;
}

export interface NotaComponenteCurso {
  itemId: string;
  itemTitulo: string;
  esPadre: boolean;
  peso: number;
  pesoPorcentaje: number;
  nota: number | null;
  nivel: string | null;
  exonerado: boolean;
  estado: 'COMPLETO' | 'PENDIENTE' | 'EXONERADO';
}

export interface EstudianteConsolidacionCurso {
  matriculaId: string;
  codigo: string;
  nombre: string;
  notasComponentes: Record<string, NotaComponenteCurso>;
  estado: 'COMPLETO' | 'PENDIENTE' | 'EXONERADO';
  promedioPonderado: number | null;
  promedioFormateado: string;
  nivelLogro: string | null;
  desgloseFormula: string;
  componentesPendientes: string[];
}
