import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useSeccionesStore } from '../stores/seccionesStore';
import { validarSeccion } from '../utils/secciones';
import { matriculaService } from '@/modules/matricula/services/matriculaService';
import { armadoHorariosService } from '@/modules/horarios/services/armadoHorariosService';
import {
  ANIO_ACTIVO,
  ANIO_FUTURO,
  DOCENTE,
  GRADO_UNO,
  instalarApiSecciones,
} from './fixtures/seccionesHttp';

let api: ReturnType<typeof instalarApiSecciones>;
beforeEach(() => {
  vi.restoreAllMocks();
  setActivePinia(createPinia());
  api = instalarApiSecciones();
});
afterEach(() => vi.restoreAllMocks());

describe('Secciones anuales: contexto y consistencia', () => {
  it('reutiliza el mismo ID anual en los contratos existentes de Matrícula y Horarios, sin crear horario', async () => {
    const store = useSeccionesStore();
    await store.cargarCatalogos();
    await store.seleccionarAnio(ANIO_ACTIVO);
    const creada = await store.crear({
      nombre: 'B',
      aforo: 28,
      gradoId: GRADO_UNO,
      anioEscolarId: ANIO_ACTIVO,
    });
    const vacantes = await matriculaService.listarSeccionesConVacantes(ANIO_ACTIVO);
    const horarios = await armadoHorariosService.listarSecciones(ANIO_ACTIVO);
    expect(vacantes.find((s) => s.id === creada?.id)).toMatchObject({
      gradoId: GRADO_UNO,
      aforo: 28,
    });
    expect(horarios.find((s) => s.seccion.id === creada?.id)).toMatchObject({
      seccion: { anioEscolarId: ANIO_ACTIVO, gradoId: GRADO_UNO },
      estadoHorario: null,
    });
    expect(api.post).toHaveBeenCalledTimes(1);
  });
  it('ignora una respuesta tardía del año anterior', async () => {
    const store = useSeccionesStore();
    await store.cargarCatalogos();
    const get = api.get.getMockImplementation()!;
    let resolver!: () => void;
    const espera = new Promise<void>((r) => {
      resolver = r;
    });
    api.get.mockImplementation(async (url, config) => {
      if (
        url === '/seccion-grado-anio' &&
        (config?.params as { anioEscolarId?: string } | undefined)?.anioEscolarId === ANIO_ACTIVO
      ) {
        await espera;
      }
      return get(url, config);
    });
    const anterior = store.seleccionarAnio(ANIO_ACTIVO);
    await store.seleccionarAnio(ANIO_FUTURO);
    resolver();
    await anterior;
    expect(store.anioSeleccionadoId).toBe(ANIO_FUTURO);
    expect(store.secciones).toEqual([]);
    expect(store.listadoDisponible).toBe(true);
    expect(store.cargandoSecciones).toBe(false);
  });

  it('no envía altas de otro año ni edita identificadores ajenos al año consultado', async () => {
    const store = useSeccionesStore();
    await store.cargarCatalogos();
    await store.seleccionarAnio(ANIO_ACTIVO);
    await expect(
      store.crear({ nombre: 'B', aforo: 20, gradoId: GRADO_UNO, anioEscolarId: ANIO_FUTURO }),
    ).rejects.toThrow('El año o el grado seleccionado ya no está disponible.');
    await expect(store.editar('otra-seccion', { nombre: 'B' })).rejects.toThrow(
      'La sección ya no está disponible en el año seleccionado.',
    );
    expect(api.post).not.toHaveBeenCalled();
    expect(api.patch).not.toHaveBeenCalled();
  });

  it('incluye los aforos de secciones cuyo grado ya no aparece en el catálogo vigente', async () => {
    api.grados.splice(0, 1);
    api.registros[0]!.grado = { id: GRADO_UNO, nombre: 'Grado histórico', vigente: false };
    const store = useSeccionesStore();
    await store.cargarCatalogos();
    await store.seleccionarAnio(ANIO_ACTIVO);
    expect(store.grupos.find((g) => g.grado.id === GRADO_UNO)).toMatchObject({ capacidad: 30 });
    expect(store.totalCapacidad).toBe(30);
  });

  it('no consulta secciones sin año y descarta la tabla previa al recargar catálogos', async () => {
    const store = useSeccionesStore();
    await store.cargarCatalogos();
    await store.seleccionarAnio(ANIO_ACTIVO);
    await store.cargarCatalogos();
    expect(store.listadoDisponible).toBe(false);
    expect(store.secciones).toEqual([]);
    const consultas = api.get.mock.calls.length;
    await store.seleccionarAnio(null);
    expect(api.get).toHaveBeenCalledTimes(consultas);
  });

  it('valida longitud del nombre, catálogo y tutor único sin confundir tutoría con cursos', () => {
    const datos = { nombre: 'B', aforo: '20', gradoId: GRADO_UNO, tutorDocenteId: DOCENTE };
    api.registros[0]!.tutorDocenteId = DOCENTE;
    expect(validarSeccion(datos, api.grados, api.registros).tutorDocenteId).toContain(
      'otra sección',
    );
    expect(
      validarSeccion({ ...datos, nombre: 'A'.repeat(101) }, api.grados, api.registros).nombre,
    ).toContain('100');
    expect(
      validarSeccion({ ...datos, gradoId: 'inexistente' }, api.grados, api.registros).gradoId,
    ).toBeDefined();
  });
});
