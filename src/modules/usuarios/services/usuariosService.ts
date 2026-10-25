import { http } from '@/shared/api/http';
import type {
  AnioEscolarItem,
  ApoderadoItem,
  ComponenteCurricularItem,
  CreateApoderadoPayload,
  CreateDocentePayload,
  CreateEstudiantePayload,
  DocenteItem,
  EstudianteItem,
  PersonaEncontradaDni,
  SeccionDisponibleTutoria,
  UpdateApoderadoPayload,
  UpdateDocentePayload,
  UpdateEstudiantePayload,
} from '../types/usuarios';

export const usuariosService = {
  // --- DOCENTES ---
  async listarDocentes(filtro?: { activo?: boolean }): Promise<DocenteItem[]> {
    const { data } = await http.get<DocenteItem[]>('/docentes', { params: filtro });
    return data;
  },

  async obtenerDocente(id: string): Promise<DocenteItem> {
    const { data } = await http.get<DocenteItem>(`/docentes/${id}`);
    return data;
  },

  async crearDocente(payload: CreateDocentePayload): Promise<DocenteItem> {
    const { data } = await http.post<DocenteItem>('/docentes', payload);
    return data;
  },

  async actualizarDocente(id: string, payload: UpdateDocentePayload): Promise<DocenteItem> {
    const { data } = await http.patch<DocenteItem>(`/docentes/${id}`, payload);
    return data;
  },

  async eliminarDocente(id: string): Promise<{ message: string }> {
    const { data } = await http.delete<{ message: string }>(`/docentes/${id}`);
    return data;
  },

  async obtenerTutoriasDocente(id: string): Promise<any[]> {
    const { data } = await http.get<any[]>(`/docentes/${id}/tutorias`);
    return data;
  },

  async obtenerAsignacionesDocente(id: string): Promise<any[]> {
    const { data } = await http.get<any[]>(`/docentes/${id}/asignaciones`);
    return data;
  },

  // --- ESTUDIANTES ---
  async listarEstudiantes(): Promise<EstudianteItem[]> {
    const { data } = await http.get<EstudianteItem[]>('/estudiantes');
    return data;
  },

  async obtenerEstudiante(id: string): Promise<EstudianteItem> {
    const { data } = await http.get<EstudianteItem>(`/estudiantes/${id}`);
    return data;
  },

  async crearEstudiante(payload: CreateEstudiantePayload): Promise<EstudianteItem> {
    const { data } = await http.post<EstudianteItem>('/estudiantes', payload);
    return data;
  },

  async actualizarEstudiante(
    id: string,
    payload: UpdateEstudiantePayload,
  ): Promise<EstudianteItem> {
    const { data } = await http.patch<EstudianteItem>(`/estudiantes/${id}`, payload);
    return data;
  },

  // --- APODERADOS ---
  async listarApoderados(): Promise<ApoderadoItem[]> {
    const { data } = await http.get<ApoderadoItem[]>('/apoderados');
    return data;
  },

  async obtenerApoderado(id: string): Promise<ApoderadoItem> {
    const { data } = await http.get<ApoderadoItem>(`/apoderados/${id}`);
    return data;
  },

  async crearApoderado(payload: CreateApoderadoPayload): Promise<ApoderadoItem> {
    const { data } = await http.post<ApoderadoItem>('/apoderados', payload);
    return data;
  },

  async actualizarApoderado(
    id: string,
    payload: UpdateApoderadoPayload,
  ): Promise<ApoderadoItem> {
    const { data } = await http.patch<ApoderadoItem>(`/apoderados/${id}`, payload);
    return data;
  },

  // --- CATÁLOGOS AUXILIARES ---
  async listarCursos(): Promise<ComponenteCurricularItem[]> {
    const { data } = await http.get<ComponenteCurricularItem[]>('/componente-curricular');
    return data;
  },

  async listarAniosEscolares(): Promise<AnioEscolarItem[]> {
    const { data } = await http.get<AnioEscolarItem[]>('/anio-escolar');
    return data;
  },

  async listarSeccionesDisponiblesTutoria(
    anioEscolarId: string,
  ): Promise<SeccionDisponibleTutoria[]> {
    const { data } = await http.get<SeccionDisponibleTutoria[]>(
      '/seccion-grado-anio/disponibles-tutoria',
      {
        params: { anioEscolarId },
      },
    );
    return data;
  },

  async asignarTutorSeccion(
    seccionId: string,
    docenteId: string | null,
  ): Promise<any> {
    const { data } = await http.patch(`/seccion-grado-anio/${seccionId}/tutor`, {
      docenteId,
    });
    return data;
  },

  async generarCredencialesPersona(payload: {
    personaId: string;
    correoAcceso: string;
    rol: string;
    nombrePersona?: string;
  }): Promise<{ correoAcceso: string; contrasenaTemporal: string; cuentaUsuarioId: string }> {
    const { data } = await http.post<{
      correoAcceso: string;
      contrasenaTemporal: string;
      cuentaUsuarioId: string;
    }>('/auth/credenciales-persona', payload);
    return data;
  },

  async buscarPersonaPorDni(dni: string): Promise<PersonaEncontradaDni | null> {
    try {
      const { data } = await http.get<PersonaEncontradaDni | null>(`/personas/dni/${dni}`);
      return data;
    } catch {
      return null;
    }
  },
};
