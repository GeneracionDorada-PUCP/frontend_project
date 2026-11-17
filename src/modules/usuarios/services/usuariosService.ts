import { http } from '@/shared/api/http';
import { actualizarMiPerfil, obtenerMiPerfil } from './perfilService';
import type {
  ApoderadoDelEstudiante,
  ApoderadoEncontrado,
  ApoderadosReemplazados,
  EstudianteDelApoderado,
  EstudiantesReemplazados,
  EstudianteEncontrado,
  EstudianteRegistrado,
  AnioEscolarItem,
  ApoderadoItem,
  AsignacionDocente,
  ComponenteCurricularItem,
  CreateApoderadoPayload,
  CreateDocentePayload,
  CreateEstudiantePayload,
  DocenteItem,
  EstudianteItem,
  FichaPersona,
  ListaAdministrativos,
  PayloadActualizarPersona,
  PayloadRegistrarEstudiante,
  PayloadRegistrarPersona,
  VinculoConApoderadoPayload,
  VinculoConEstudiantePayload,
  PersonaEncontradaDni,
  PersonaRegistrada,
  ResultadoBloquear,
  ResultadoDesbloquear,
  ResultadoFijarRoles,
  RolNombre,
  SeccionDisponibleTutoria,
  TutoriaDocente,
  UpdateApoderadoPayload,
  UpdateDocentePayload,
  UpdateEstudiantePayload,
  VistaBloqueo,
  VistaRolesPersona,
} from '../types/usuarios';

export const usuariosService = {
  // --- DOCENTES ---
  async listarDocentes(filtro?: {
    activo?: boolean;
    anioEscolarId?: string;
    componenteCurricularId?: string;
  }): Promise<DocenteItem[]> {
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

  async obtenerTutoriasDocente(id: string, anioEscolarId?: string): Promise<TutoriaDocente[]> {
    const { data } = await http.get<TutoriaDocente[]>(`/docentes/${id}/tutorias`, {
      params: anioEscolarId ? { anioEscolarId } : undefined,
    });
    return data;
  },

  async obtenerAsignacionesDocente(
    id: string,
    anioEscolarId?: string,
  ): Promise<AsignacionDocente[]> {
    const { data } = await http.get<AsignacionDocente[]>(`/docentes/${id}/asignaciones`, {
      params: anioEscolarId ? { anioEscolarId } : undefined,
    });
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

  async actualizarApoderado(id: string, payload: UpdateApoderadoPayload): Promise<ApoderadoItem> {
    const { data } = await http.patch<ApoderadoItem>(`/apoderados/${id}`, payload);
    return data;
  },

  // --- CATÁLOGOS AUXILIARES ---
  async listarCursos(): Promise<ComponenteCurricularItem[]> {
    const { data } = await http.get<ComponenteCurricularItem[]>('/componente-curricular');
    return data;
  },

  async listarCursosPorAnio(anioEscolarId: string): Promise<ComponenteCurricularItem[]> {
    const { data } = await http.get<{
      componentes: ComponenteCurricularItem[];
      codigosReservados: string[];
    }>('/componente-curricular/catalogo', { params: { anioEscolarId } });
    return data.componentes;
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

  async asignarTutorSeccion(seccionId: string, docenteId: string | null): Promise<unknown> {
    const { data } = await http.patch<unknown>(`/seccion-grado-anio/${seccionId}/tutor`, {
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

  // --- GESTIÓN DE ROLES (TR-H09) ---
  async obtenerRolesPersona(personaId: string): Promise<VistaRolesPersona> {
    const { data } = await http.get<VistaRolesPersona>(`/usuarios/personas/${personaId}/roles`);
    return data;
  },

  async fijarRolesPersona(
    personaId: string,
    roles: RolNombre[],
    cursosIds?: string[],
  ): Promise<ResultadoFijarRoles> {
    const { data } = await http.put<ResultadoFijarRoles>(`/usuarios/personas/${personaId}/roles`, {
      roles,
      cursosIds,
    });
    return data;
  },

  // --- BLOQUEO DE CUENTAS (TR-H18) ---
  async obtenerBloqueo(personaId: string): Promise<VistaBloqueo> {
    const { data } = await http.get<VistaBloqueo>(`/usuarios/personas/${personaId}/cuenta/bloqueo`);
    return data;
  },

  async bloquearUsuario(personaId: string): Promise<ResultadoBloquear> {
    const { data } = await http.post<ResultadoBloquear>(
      `/usuarios/personas/${personaId}/cuenta/bloquear`,
    );
    return data;
  },

  async desbloquearUsuario(personaId: string): Promise<ResultadoDesbloquear> {
    const { data } = await http.post<ResultadoDesbloquear>(
      `/usuarios/personas/${personaId}/cuenta/desbloquear`,
    );
    return data;
  },

  async listarAdministrativos(filtro?: {
    busqueda?: string;
    rol?: 'Director' | 'Administrador';
  }): Promise<ListaAdministrativos> {
    const { data } = await http.get<ListaAdministrativos>('/usuarios/administrativos', {
      params: filtro,
    });
    return data;
  },

  async registrarPersona(payload: PayloadRegistrarPersona): Promise<PersonaRegistrada> {
    const { data } = await http.post<PersonaRegistrada>('/usuarios/personas', payload);
    return data;
  },

  async buscarApoderados(q: string): Promise<ApoderadoEncontrado[]> {
    const { data } = await http.get<ApoderadoEncontrado[]>('/usuarios/apoderados/buscar', {
      params: { q },
    });
    return data;
  },

  async buscarEstudiantes(q: string): Promise<EstudianteEncontrado[]> {
    const { data } = await http.get<EstudianteEncontrado[]>('/usuarios/estudiantes/buscar', {
      params: { q },
    });
    return data;
  },

  async registrarEstudiante(payload: PayloadRegistrarEstudiante): Promise<EstudianteRegistrado> {
    const { data } = await http.post<EstudianteRegistrado>('/usuarios/estudiantes', payload);
    return data;
  },

  async obtenerApoderadosDeEstudiante(estudianteId: string): Promise<ApoderadoDelEstudiante[]> {
    const { data } = await http.get<ApoderadoDelEstudiante[]>(
      `/usuarios/estudiantes/${estudianteId}/apoderados`,
    );
    return data;
  },

  async reemplazarApoderadosDeEstudiante(
    estudianteId: string,
    apoderados: VinculoConApoderadoPayload[],
  ): Promise<ApoderadosReemplazados> {
    const { data } = await http.put<ApoderadosReemplazados>(
      `/usuarios/estudiantes/${estudianteId}/apoderados`,
      { apoderados },
    );
    return data;
  },

  async obtenerEstudiantesDeApoderado(apoderadoId: string): Promise<EstudianteDelApoderado[]> {
    const { data } = await http.get<EstudianteDelApoderado[]>(
      `/usuarios/apoderados/${apoderadoId}/estudiantes`,
    );
    return data;
  },

  async reemplazarEstudiantesDeApoderado(
    apoderadoId: string,
    estudiantes: VinculoConEstudiantePayload[],
  ): Promise<EstudiantesReemplazados> {
    const { data } = await http.put<EstudiantesReemplazados>(
      `/usuarios/apoderados/${apoderadoId}/estudiantes`,
      { estudiantes },
    );
    return data;
  },

  async actualizarPersona(
    personaId: string,
    payload: PayloadActualizarPersona,
  ): Promise<FichaPersona> {
    const { data } = await http.patch<FichaPersona>(`/usuarios/personas/${personaId}`, payload);
    return data;
  },

  // --- MI PERFIL (TR-H14 / TR-H17) ---
  obtenerMiPerfil,
  actualizarMiPerfil,
};
