import { http } from '@/shared/api/http';
import type {
  ComponenteCurricular,
  CreateComponenteCurricularDto,
  ComponenteCurricularFormularioDto,
  UpdateComponenteCurricularDto,
} from '@/modules/estructura-escolar/types/ComponenteCurricular';

const UUID_V4_OR_COMPATIBLE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function validarAnioEscolarId(anioEscolarId: string): void {
  if (!UUID_V4_OR_COMPATIBLE.test(anioEscolarId)) {
    throw new Error(
      `El año escolar seleccionado no tiene un UUID válido: ${JSON.stringify(anioEscolarId)}`,
    );
  }
}

/** Lista los componentes curriculares de la institución. */
async function listar(): Promise<ComponenteCurricular[]> {
  const respuesta = await http.get<ComponenteCurricular[]>('/componente-curricular');
  return respuesta.data;
}

async function listarCatalogo(anioEscolarId: string): Promise<{ componentes: ComponenteCurricular[]; codigosReservados: string[] }> {
  validarAnioEscolarId(anioEscolarId);
  const respuesta = await http.get('/componente-curricular/catalogo', { params: { anioEscolarId } });
  return respuesta.data;
}

/** Registra un componente curricular con horas semanales y, si se indica, su área curricular. */
async function crear(dto: ComponenteCurricularFormularioDto, anioEscolarId: string): Promise<ComponenteCurricular> {
  const respuesta = await http.post<ComponenteCurricular>('/componente-curricular', { ...dto, anioEscolarId });
  return respuesta.data;
}

/** Actualiza un componente curricular. */
async function actualizar(
  id: string,
  dto: ComponenteCurricularFormularioDto,
  anioEscolarId: string,
): Promise<ComponenteCurricular> {
  const respuesta = await http.patch<ComponenteCurricular>(`/componente-curricular/${id}`, { ...dto, anioEscolarId });
  return respuesta.data;
}

/** Elimina un componente curricular que no tenga docentes ni asignaciones. */
async function eliminar(id: string, anioEscolarId: string): Promise<void> {
  await http.delete<ComponenteCurricular>(`/componente-curricular/${id}`, { params: { anioEscolarId } });
}

/** Servicio HTTP de los componentes curriculares (AC-H22). */
export const componenteCurricularService = { listar, listarCatalogo, crear, actualizar, eliminar };
