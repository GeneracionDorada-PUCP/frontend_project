import { AxiosError, AxiosHeaders } from 'axios';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { interpretarErrorApi } from '@/shared/api/errores';
import { http } from '@/shared/api/http';
import { entregablesApiService } from '../services/entregablesApiService';
import type { CrearEntregablePayload } from '../types/Entregable';
import type { EntregableApiDto, ResumenPonderacionesApiDto } from '../types/EntregablesApi';
import { mapearEntregableApi } from '../utils/entregablesApiMapper';

// Fixtures unitarias, nunca enviadas al servidor ni usadas como datos reales.
const dto: EntregableApiDto = {
  id: 'entregable-prueba',
  asignacionCursoId: 'asignacion-prueba',
  periodoAcademicoId: 'periodo-prueba',
  titulo: 'Investigación',
  descripcion: 'Indicaciones',
  fechaLimite: null,
  pesoComponente: 1,
  estado: 'HABILITADO',
};
const creacion: CrearEntregablePayload = {
  asignacionCursoId: dto.asignacionCursoId,
  periodoAcademicoId: dto.periodoAcademicoId,
  entregablePadreId: null,
  nombre: dto.titulo,
  descripcion: dto.descripcion!,
  fechaLimite: null,
  peso: 1,
};
const resumen: ResumenPonderacionesApiDto = {
  asignacionCursoId: dto.asignacionCursoId,
  periodoAcademicoId: dto.periodoAcademicoId,
  totalPesoPadres: 3,
  cantidadEntregables: 1,
  formulaTexto: 'Nota Final = (3*E1) / 3',
  entregables: [
    { id: dto.id, titulo: dto.titulo, pesoComponente: 3, porcentajeRelativo: 100, esPadre: true },
  ],
};

afterEach(() => vi.restoreAllMocks());

describe('Adaptador del contrato HTTP AC09 / AC10', () => {
  it('consulta asignaciones de la sesión sin sustituir el ID de cuenta por un docenteId', async () => {
    const get = vi.spyOn(http, 'get').mockResolvedValueOnce({ data: [] });
    expect(await entregablesApiService.listarAsignaciones()).toEqual([]);
    expect(get).toHaveBeenCalledExactlyOnceWith('/docentes/me/asignaciones', { params: {} });
  });

  it('obtiene periodos reales filtrando por el año de la asignación', async () => {
    const periodos = [
      {
        id: 'periodo-prueba',
        anioEscolarId: 'anio-prueba',
        orden: 1,
        estado: 'ABIERTO',
        fechaInicio: '2026-03-01',
        fechaFin: '2026-05-01',
      },
    ];
    const get = vi.spyOn(http, 'get').mockResolvedValueOnce({ data: periodos });
    expect(await entregablesApiService.listarPeriodos('anio-prueba')).toEqual(periodos);
    expect(get).toHaveBeenCalledExactlyOnceWith('/periodo-academico', {
      params: { anioEscolarId: 'anio-prueba' },
    });
  });

  it('mapea todos los niveles del curso y periodo y excluye eliminados y otros contextos', async () => {
    const get = vi.spyOn(http, 'get').mockResolvedValueOnce({
      data: [
        dto,
        { ...dto, id: 'hijo', entregablePadreId: dto.id },
        { ...dto, id: 'otro-curso', asignacionCursoId: 'otra-asignacion' },
        { ...dto, id: 'otro-periodo', periodoAcademicoId: 'otro-periodo' },
        { ...dto, id: 'eliminado', fechaEliminacion: '2026-10-21' },
      ],
    });
    const resultado = await entregablesApiService.listar(
      dto.asignacionCursoId,
      dto.periodoAcademicoId,
    );
    expect(resultado).toEqual([
      {
        ...creacion,
        id: dto.id,
        estado: 'HABILITADO',
        jerarquiaVerificable: false,
      },
      { ...creacion, id: 'hijo', entregablePadreId: dto.id, estado: 'HABILITADO' },
    ]);
    expect(get).toHaveBeenCalledExactlyOnceWith('/entregable', {
      params: {
        asignacionCursoId: dto.asignacionCursoId,
        periodoAcademicoId: dto.periodoAcademicoId,
      },
    });
  });

  for (const estado of ['BORRADOR', 'HABILITADO', 'CERRADO'] as const) {
    it(`conserva el estado real ${estado} del servidor`, () => {
      expect(mapearEntregableApi({ ...dto, estado }).estado).toBe(estado);
    });
  }

  it('admite los nulos legados sin inventar descripciones ni fechas', () => {
    const entregable = mapearEntregableApi({ ...dto, descripcion: null, fechaLimite: undefined });
    expect(entregable.descripcion).toBe('');
    expect(entregable.fechaLimite).toBeNull();
  });

  it('crea sin fecha y conserva el identificador devuelto por el servidor', async () => {
    const post = vi.spyOn(http, 'post').mockResolvedValueOnce({ data: dto });
    const resultado = await entregablesApiService.registrar(creacion, 'HABILITADO');
    expect(post).toHaveBeenCalledExactlyOnceWith('/entregable', {
      asignacionCursoId: dto.asignacionCursoId,
      periodoAcademicoId: dto.periodoAcademicoId,
      entregablePadreId: null,
      titulo: dto.titulo,
      descripcion: dto.descripcion,
      fechaLimite: null,
      pesoComponente: 1,
      estado: 'HABILITADO',
    });
    expect(resultado.id).toBe(dto.id);
    expect(resultado.estado).toBe('HABILITADO');
  });

  it('permite crear un borrador solo mediante una decisión explícita del llamador', async () => {
    const post = vi
      .spyOn(http, 'post')
      .mockResolvedValueOnce({ data: { ...dto, estado: 'BORRADOR' } });
    expect((await entregablesApiService.registrar(creacion, 'BORRADOR')).estado).toBe('BORRADOR');
    expect(post).toHaveBeenCalledWith(
      '/entregable',
      expect.objectContaining({ estado: 'BORRADOR' }),
    );
  });

  it('valida descripcion obligatoria antes de enviar la petición', async () => {
    const post = vi.spyOn(http, 'post');
    await expect(
      entregablesApiService.registrar({ ...creacion, descripcion: '  ' }, 'HABILITADO'),
    ).rejects.toThrow('descripción');
    expect(post).not.toHaveBeenCalled();
  });

  it('consulta el resumen del backend sin recalcularlo ni añadir un segundo /api', async () => {
    const get = vi.spyOn(http, 'get').mockResolvedValueOnce({ data: resumen });
    expect(
      await entregablesApiService.obtenerResumen(dto.asignacionCursoId, dto.periodoAcademicoId),
    ).toBe(resumen);
    expect(get).toHaveBeenCalledExactlyOnceWith(
      '/entregable/asignacion/asignacion-prueba/periodo/periodo-prueba/resumen',
    );
  });

  it('envía un único PATCH con items y recibe el resumen, sin PATCH individuales', async () => {
    const patch = vi.spyOn(http, 'patch').mockResolvedValueOnce({ data: resumen });
    expect(
      await entregablesApiService.reponderar({
        asignacionCursoId: dto.asignacionCursoId,
        periodoAcademicoId: dto.periodoAcademicoId,
        ponderaciones: [{ entregableId: dto.id, peso: 3 }],
      }),
    ).toBe(resumen);
    expect(patch).toHaveBeenCalledExactlyOnceWith('/entregable/reponderar', {
      asignacionCursoId: dto.asignacionCursoId,
      periodoAcademicoId: dto.periodoAcademicoId,
      items: [{ id: dto.id, pesoComponente: 3 }],
    });
  });

  it('publica un entregable enviando PATCH con estado HABILITADO', async () => {
    const patch = vi.spyOn(http, 'patch').mockResolvedValueOnce({
      data: { ...dto, estado: 'HABILITADO' },
    });
    const resultado = await entregablesApiService.publicar(dto.id);
    expect(patch).toHaveBeenCalledExactlyOnceWith(`/entregable/${dto.id}`, {
      estado: 'HABILITADO',
    });
    expect(resultado.id).toBe(dto.id);
    expect(resultado.estado).toBe('HABILITADO');
  });

  it.each([
    { id: 'otro-entregable' },
    { estado: 'BORRADOR' },
    { fechaEliminacion: '2026-10-22T00:00:00.000Z' },
  ])('rechaza una respuesta de publicación no confirmada: %o', async (respuesta) => {
    vi.spyOn(http, 'patch').mockResolvedValueOnce({
      data: { ...dto, estado: 'HABILITADO', ...respuesta },
    });
    await expect(entregablesApiService.publicar(dto.id)).rejects.toThrow(
      'El servidor no confirmó la publicación',
    );
  });

  /** Categoría que deben tener los estados con un tratamiento propio en la interfaz */
  const CATEGORIA_POR_STATUS: Partial<Record<number, string>> = { 401: 'sesion', 403: 'permiso' };

  for (const status of [400, 401, 403, 404, 409, 422, 500]) {
    it(`propaga HTTP ${status} al manejo de errores existente`, async () => {
      const error = new AxiosError('Error HTTP', 'ERR_BAD_REQUEST', undefined, undefined, {
        status,
        statusText: 'Error',
        data: { message: 'Mensaje del backend' },
        headers: {},
        config: { headers: new AxiosHeaders() },
      });
      vi.spyOn(http, 'get').mockRejectedValueOnce(error);
      await expect(entregablesApiService.listarAsignaciones()).rejects.toBe(error);
      const interpretado = interpretarErrorApi(error);
      expect(interpretado.mensaje).toBe(
        status >= 500
          ? 'Ocurrió un problema en el servidor. Intente nuevamente más tarde.'
          : 'Mensaje del backend',
      );
      const categoriaEsperada = CATEGORIA_POR_STATUS[status];
      expect(categoriaEsperada === undefined || interpretado.categoria === categoriaEsperada).toBe(
        true,
      );
    });
  }

  it('propaga fallos de red sin devolver datos simulados', async () => {
    const error = new AxiosError('Network Error', 'ERR_NETWORK');
    vi.spyOn(http, 'get').mockRejectedValueOnce(error);
    await expect(entregablesApiService.listarAsignaciones()).rejects.toBe(error);
    expect(interpretarErrorApi(error).mensaje).toContain('No se pudo conectar');
  });
});
