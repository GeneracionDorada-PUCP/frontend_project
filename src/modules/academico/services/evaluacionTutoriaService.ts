import { http } from '@/shared/api/http';

export interface EstudianteTutoria {
  matriculaId: string;
  estudianteId: string;
  codigo: string;
  dni: string | null;
  nombre: string;
  conducta: string | null;
  apreciacion: string | null;
  estado: 'CALIFICADO' | 'PENDIENTE';
}

export interface PeriodoTutoria {
  id: string;
  orden: number;
  estado: 'POR_ABRIR' | 'ABIERTO' | 'CERRADO';
  abierto: boolean;
}

export interface DetalleSeccionTutoria {
  periodo: PeriodoTutoria;
  periodosDisponibles: PeriodoTutoria[];
  seccion: {
    id: string;
    nombre: string;
    grado: string;
    tutor: string | null;
  };
  puedeEditar: boolean;
  estudiantes: EstudianteTutoria[];
}

export interface ItemGuardarEvaluacionTutoria {
  matriculaId: string;
  conducta?: string | null;
  apreciacion?: string | null;
}

export interface RespuestaGuardarEvaluacionTutoria {
  mensaje: string;
  totalGuardados: number;
}

async function consultar(
  seccionId: string,
  periodoId?: string,
): Promise<DetalleSeccionTutoria> {
  const respuesta = await http.get<DetalleSeccionTutoria>(
    `/evaluacion-tutoria/secciones/${seccionId}`,
    {
      params: periodoId ? { periodoId } : undefined,
    },
  );
  return respuesta.data;
}

async function guardar(
  seccionId: string,
  periodoId: string,
  evaluaciones: ItemGuardarEvaluacionTutoria[],
): Promise<RespuestaGuardarEvaluacionTutoria> {
  const respuesta = await http.put<RespuestaGuardarEvaluacionTutoria>(
    `/evaluacion-tutoria/secciones/${seccionId}/periodos/${periodoId}`,
    { evaluaciones },
  );
  return respuesta.data;
}

export const evaluacionTutoriaService = {
  consultar,
  guardar,
};

