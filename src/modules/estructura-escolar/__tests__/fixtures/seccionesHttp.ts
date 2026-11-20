import { vi } from 'vitest';
import { AxiosError, AxiosHeaders } from 'axios';
import { http } from '@/shared/api/http';
import type { Espacio } from '../../types/Espacio';
import type {
  AnioEscolar,
  CrearSeccionDto,
  EditarSeccionDto,
  Grado,
  SeccionGradoAnio,
} from '../../types/EstructuraEscolar';
import type { DocenteItem } from '@/modules/usuarios/types/usuarios';
import type { ConfiguracionEvaluacion } from '@/modules/academico/types/ConfiguracionEvaluacion';

export const ANIO_ACTIVO = '11111111-1111-4111-8111-111111111111';
export const ANIO_FUTURO = '22222222-2222-4222-8222-222222222222';
export const GRADO_UNO = '33333333-3333-4333-8333-333333333333';
export const GRADO_DOS = '44444444-4444-4444-8444-444444444444';
export const DOCENTE = '55555555-5555-4555-8555-555555555555';
export const AULA_GRANDE = '88888888-8888-4888-8888-888888888881';
export const AULA_CHICA = '88888888-8888-4888-8888-888888888882';
export const AULA_INACTIVA = '88888888-8888-4888-8888-888888888883';

export function errorHttp(status: number, message: string) {
  return new AxiosError('Error simulado', 'ERR_BAD_REQUEST', undefined, undefined, {
    status,
    statusText: 'Error',
    config: { headers: new AxiosHeaders() },
    headers: {},
    data: { message },
  });
}

/** Única persistencia de estas pruebas: memoria local. Todo HTTP inesperado falla aquí. */
export function instalarApiSecciones() {
  const anios: AnioEscolar[] = [
    { id: ANIO_FUTURO, anio: 2027, activo: 'POR_ABRIR', numPeriodos: 'BIMESTRE' },
    { id: ANIO_ACTIVO, anio: 2026, activo: 'ACTIVO', numPeriodos: 'BIMESTRE' },
  ];
  const grados: Grado[] = [
    { id: GRADO_UNO, nombre: '1.º de Secundaria', vigente: true },
    { id: GRADO_DOS, nombre: '2.º de Secundaria', vigente: true },
  ];
  const docentes: DocenteItem[] = [
    {
      id: DOCENTE,
      personaId: DOCENTE,
      codigoDocente: 'DOC-PRUEBA',
      fechaIngreso: '2020-01-01',
      activo: true,
      persona: { id: DOCENTE, nombres: 'Docente', apellidoPaterno: 'Prueba', dni: '70000001' },
    },
  ];
  const espacios: Espacio[] = [
    {
      id: AULA_GRANDE,
      nombre: 'Aula 1.° A',
      tipo: 'AULA',
      descripcion: null,
      capacidad: 35,
      activo: true,
    },
    {
      id: AULA_CHICA,
      nombre: 'Aula chica',
      tipo: 'AULA',
      descripcion: null,
      capacidad: 20,
      activo: true,
    },
    {
      id: AULA_INACTIVA,
      nombre: 'Aula cerrada',
      tipo: 'AULA',
      descripcion: null,
      capacidad: 40,
      activo: false,
    },
  ];
  const registros: SeccionGradoAnio[] = [
    {
      id: '66666666-6666-4666-8666-666666666666',
      anioEscolarId: ANIO_ACTIVO,
      gradoId: GRADO_UNO,
      nombre: 'A',
      aforo: 30,
      tutorDocenteId: null,
      grado: grados[0],
    },
  ];
  function completar(datos: SeccionGradoAnio): SeccionGradoAnio {
    const aula = espacios.find((e) => e.id === datos.espacioId);
    return {
      ...datos,
      grado: grados.find((g) => g.id === datos.gradoId),
      docente: docentes.find((d) => d.id === datos.tutorDocenteId) ?? null,
      espacioId: datos.espacioId ?? null,
      espacio: aula ? { id: aula.id, nombre: aula.nombre, capacidad: aula.capacidad } : null,
    };
  }
  function configuracion(anioId: string): ConfiguracionEvaluacion {
    return {
      id: null,
      anioEscolarId: anioId,
      anio: anios.find((a) => a.id === anioId)!.anio,
      configurada: false,
      tipoRegistro: null,
      idStep: null,
      valorMinimo: null,
      valorMaximo: null,
      notaMinimaAprobatoria: null,
      equivalencias: [],
      bloqueado: false,
      motivosBloqueo: [],
    };
  }
  const get = vi.spyOn(http, 'get').mockImplementation(async (url, config) => {
    if (url === '/anio-escolar') {
      return { data: structuredClone(anios) };
    }
    if (url === '/grado') {
      return { data: structuredClone(grados) };
    }
    if (url === '/docentes') {
      return { data: structuredClone(docentes) };
    }
    if (url === '/espacios') {
      return { data: structuredClone(espacios) };
    }
    if (url === '/seccion-grado-anio') {
      const anioId = (config?.params as { anioEscolarId?: string })?.anioEscolarId;
      if (!anioId) {
        throw new Error('La consulta de secciones exige un año');
      }
      return {
        data: structuredClone(registros.filter((s) => s.anioEscolarId === anioId).map(completar)),
      };
    }
    if (url === '/matriculas/secciones-vacantes' || url === '/horarios/secciones') {
      const anioId = (config?.params as { anioEscolarId: string } | undefined)?.anioEscolarId;
      const lista = registros.filter((s) => s.anioEscolarId === anioId);
      return {
        data: lista.map((s) =>
          url === '/matriculas/secciones-vacantes'
            ? {
                id: s.id,
                nombre: s.nombre,
                gradoId: s.gradoId,
                gradoNombre: grados.find((g) => g.id === s.gradoId)!.nombre,
                aforo: s.aforo,
                matriculados: 0,
                vacantes: s.aforo,
              }
            : {
                seccion: {
                  id: s.id,
                  nombre: s.nombre,
                  gradoId: s.gradoId,
                  gradoNombre: grados.find((g) => g.id === s.gradoId)!.nombre,
                  aforo: s.aforo,
                  anioEscolarId: anioId,
                  estadoAnio: anios.find((a) => a.id === anioId)!.activo,
                },
                estadoHorario: null,
              },
        ),
      };
    }
    if (url === '/nivel-logro') {
      return { data: [] };
    }
    if (url === '/periodo-academico') {
      return { data: [] };
    }
    if (url.startsWith('/configuracion-evaluacion/anio-escolar/')) {
      return { data: configuracion(url.split('/').pop()!) };
    }
    throw new Error(`GET inesperado: ${url}`);
  });
  const post = vi.spyOn(http, 'post').mockImplementation(async (url, datos) => {
    if (url !== '/seccion-grado-anio') {
      throw new Error(`POST no autorizado en prueba: ${url}`);
    }
    const dto = datos as CrearSeccionDto;
    const nueva = completar({ ...dto, id: crypto.randomUUID() });
    registros.push(nueva);
    return { data: structuredClone(nueva) };
  });
  const patch = vi.spyOn(http, 'patch').mockImplementation(async (url, datos) => {
    const id = url.split('/').pop();
    const indice = registros.findIndex((s) => s.id === id);
    if (!url.startsWith('/seccion-grado-anio/') || indice < 0) {
      throw new Error(`PATCH inesperado: ${url}`);
    }
    const editada = completar({ ...registros[indice]!, ...(datos as EditarSeccionDto) });
    registros[indice] = editada;
    return { data: structuredClone(editada) };
  });
  const put = vi.spyOn(http, 'put').mockImplementation(async () => {
    throw new Error('No se permite modificar evaluación o periodos en CF-H07');
  });
  const eliminar = vi.spyOn(http, 'delete').mockImplementation(async () => {
    throw new Error('CF-H07 no elimina secciones');
  });
  return { anios, grados, docentes, espacios, registros, get, post, patch, put, eliminar };
}
