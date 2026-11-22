export type SituacionPromocion =
  | 'PROMOVIDO'
  | 'NO_PROMOVIDO'
  | 'REQUIERE_RECUPERACION'
  | 'PERMANECE'
  | 'PENDIENTE_VALIDACION';

export interface CompetenciaPromocion {
  competenciaId: string;
  competencia: string;
  nivel: 'AD' | 'A' | 'B' | 'C' | 'FALTA' | 'EXONERADO';
}

export interface AreaPromocion {
  areaId: string;
  area: string;
  competencias: CompetenciaPromocion[];
  requiereAtencion: boolean;
  exonerada?: boolean;
}

export interface SituacionAcademica {
  matriculaId: string;
  estudiante: { nombre: string; codigo: string; dni: string | null };
  grado: string;
  seccion: string;
  anio: number;
  situacion: SituacionPromocion;
  politica: { nombre: string; version: string; fuente: string | null };
  fechaCalculo: string;
  detalle: {
    regla: string;
    motivos: string[];
    areas: AreaPromocion[];
    determinadoPorDirector?: boolean;
    decisionManual?: 'PROMOVIDO' | 'NO_PROMOVIDO' | 'AUTOMATICO';
  };
}

export interface AnioPromocion {
  id: string;
  anio: number;
}

export interface SeccionPromocion {
  id: string;
  nombre: string;
  grado: { nombre: string };
}
