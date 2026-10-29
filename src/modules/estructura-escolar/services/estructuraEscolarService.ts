import { http } from '@/shared/api/http';
import type {
  AnioEscolar,
  AreaCurricular,
  Grado,
  SeccionGradoAnio,
  CrearSeccionDto,
  EditarSeccionDto,
  ActualizarAnioEscolarDto,
  ActualizarPeriodoAcademicoDto,
  CrearPeriodoAcademicoDto,
  PeriodoAcademico,
} from '@/modules/estructura-escolar/types/EstructuraEscolar';

/** Lista los años escolares registrados. */
async function listarAniosEscolares(): Promise<AnioEscolar[]> {
  const respuesta = await http.get<AnioEscolar[]>('/anio-escolar');
  return respuesta.data;
}

/** Lista los grados vigentes, que son los que se pueden elegir para un componente curricular. */
async function listarGradosVigentes(): Promise<Grado[]> {
  const respuesta = await http.get<Grado[]>('/grado', { params: { vigente: true } });
  return respuesta.data;
}

/** Lista las áreas curriculares vigentes del catálogo del MINEDU. */
async function listarAreasCurriculares(): Promise<AreaCurricular[]> {
  const respuesta = await http.get<AreaCurricular[]>('/area-curricular', {
    params: { vigencia: true },
  });
  return respuesta.data;
}

/**
 * Servicio de consulta de los datos de estructura escolar que usa la configuración académica.
 * Los errores no se capturan aquí: los maneja quien llama con `useErrorApi`.
 */
export const estructuraEscolarService = {
  listarAniosEscolares,
  listarGradosVigentes,
  listarAreasCurriculares,
  async listarSecciones(anioEscolarId: string): Promise<SeccionGradoAnio[]> {
    const { data } = await http.get<SeccionGradoAnio[]>('/seccion-grado-anio', {
      params: { anioEscolarId },
    });
    return data;
  },
  async crearSeccion(datos: CrearSeccionDto): Promise<SeccionGradoAnio> {
    const { data } = await http.post<SeccionGradoAnio>('/seccion-grado-anio', datos);
    return data;
  },
  async editarSeccion(id: string, datos: EditarSeccionDto): Promise<SeccionGradoAnio> {
    const { data } = await http.patch<SeccionGradoAnio>(
      `/seccion-grado-anio/${encodeURIComponent(id)}`,
      datos,
    );
    return data;
  },
  async listarPeriodos(anioEscolarId: string): Promise<PeriodoAcademico[]> {
    const { data } = await http.get<PeriodoAcademico[]>('/periodo-academico', {
      params: { anioEscolarId },
    });
    return data;
  },
  async actualizarAnio(id: string, datos: ActualizarAnioEscolarDto): Promise<AnioEscolar> {
    const { data } = await http.patch<AnioEscolar>(`/anio-escolar/${encodeURIComponent(id)}`, datos);
    return data;
  },
  async crearPeriodo(datos: CrearPeriodoAcademicoDto): Promise<PeriodoAcademico> {
    const { data } = await http.post<PeriodoAcademico>('/periodo-academico', datos);
    return data;
  },
  async actualizarPeriodo(id: string, datos: ActualizarPeriodoAcademicoDto): Promise<PeriodoAcademico> {
    const { data } = await http.patch<PeriodoAcademico>(
      `/periodo-academico/${encodeURIComponent(id)}`,
      datos,
    );
    return data;
  },
};
