import { http } from '@/shared/api/http';
import type {
  AnioEscolar,
  AreaCurricular,
  Grado,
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
};
