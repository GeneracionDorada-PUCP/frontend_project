import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { asistenciaService } from '@/modules/asistencia/services/asistenciaService';
import { useJustificacionesStore } from '@/modules/asistencia/stores/justificacionesStore';
import type { IncidenciaJustificable } from '@/modules/asistencia/types/Asistencia';

vi.mock('@/modules/asistencia/services/asistenciaService');

/** Promesa que se resuelve cuando el test lo decide, para controlar el orden de llegada. */
function diferida<T>() {
  let resolver!: (valor: T) => void;
  const promesa = new Promise<T>((res) => {
    resolver = res;
  });
  return { promesa, resolver };
}

function incidencia(
  id: string,
  fecha: string,
  estado: IncidenciaJustificable['estado'] = 'AUSENTE',
  justificada = false,
): IncidenciaJustificable {
  return {
    registroAsistenciaId: id,
    fecha,
    estado,
    matriculaId: `m-${id}`,
    nombres: `Nombre ${id}`,
    apellidoPaterno: 'Perez',
    apellidoMaterno: null,
    dni: `0000000${id}`,
    justificacion: justificada
      ? {
          id: `j-${id}`,
          motivo: 'ENFERMEDAD',
          fecha: '2026-11-18',
          justificadaPor: 'Tutor',
          fechaModificacion: '2026-11-18',
        }
      : null,
  };
}

const LISTA = [
  incidencia('1', '2026-11-18', 'AUSENTE'),
  incidencia('2', '2026-11-17', 'TARDANZA'),
  incidencia('3', '2026-11-10', 'AUSENTE', true),
  incidencia('4', '2026-10-30', 'TARDANZA', true),
];

const ids = (lista: readonly IncidenciaJustificable[]) => lista.map((i) => i.registroAsistenciaId);

describe('justificacionesStore', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.resetAllMocks();
    vi.mocked(asistenciaService.listarIncidencias).mockResolvedValue(LISTA);
  });

  it('inicializar pide la lista una sola vez y la deja en memoria', async () => {
    const store = useJustificacionesStore();

    await store.inicializar();
    await store.inicializar();

    expect(asistenciaService.listarIncidencias).toHaveBeenCalledTimes(1);
    expect(ids(store.resultados)).toEqual(['1', '2', '3', '4']);
  });

  it('solo la primera carga es visible; después las filas se quedan', async () => {
    const primera = diferida<IncidenciaJustificable[]>();
    vi.mocked(asistenciaService.listarIncidencias).mockReturnValueOnce(primera.promesa);
    const store = useJustificacionesStore();

    const carga = store.inicializar();
    expect(store.cargando).toBe(true);
    primera.resolver(LISTA);
    await carga;
    expect(store.cargando).toBe(false);

    const segunda = diferida<IncidenciaJustificable[]>();
    vi.mocked(asistenciaService.listarIncidencias).mockReturnValueOnce(segunda.promesa);
    const refresco = store.actualizar({ silencioso: true });
    expect(store.cargando).toBe(false);
    expect(store.actualizando).toBe(false);
    segunda.resolver(LISTA);
    await refresco;
  });

  it('«Actualizar» enciende actualizando y vuelve a pedir la lista', async () => {
    const store = useJustificacionesStore();
    await store.inicializar();
    const pendiente = diferida<IncidenciaJustificable[]>();
    vi.mocked(asistenciaService.listarIncidencias).mockReturnValueOnce(pendiente.promesa);

    const accion = store.actualizar();
    expect(store.actualizando).toBe(true);
    pendiente.resolver([incidencia('9', '2026-11-18')]);
    await accion;

    expect(store.actualizando).toBe(false);
    expect(ids(store.resultados)).toEqual(['9']);
  });

  it('si actualizar falla conserva lo que había y propaga el error', async () => {
    const store = useJustificacionesStore();
    await store.inicializar();
    vi.mocked(asistenciaService.listarIncidencias).mockRejectedValueOnce(new Error('caída'));

    await expect(store.actualizar()).rejects.toThrow('caída');

    expect(ids(store.resultados)).toHaveLength(4);
    expect(store.actualizando).toBe(false);
  });

  it('una respuesta atrasada de una carga anterior se descarta', async () => {
    const lenta = diferida<IncidenciaJustificable[]>();
    const rapida = diferida<IncidenciaJustificable[]>();
    vi.mocked(asistenciaService.listarIncidencias)
      .mockReturnValueOnce(lenta.promesa)
      .mockReturnValueOnce(rapida.promesa);
    const store = useJustificacionesStore();

    const primera = store.actualizar({ silencioso: true });
    const segunda = store.actualizar({ silencioso: true });
    rapida.resolver([incidencia('nueva', '2026-11-18')]);
    await segunda;
    lenta.resolver([incidencia('vieja', '2026-01-01')]);
    await primera;

    expect(ids(store.resultados)).toEqual(['nueva']);
  });

  describe('filtros', () => {
    it('el rango de fechas incluye los extremos', async () => {
      const store = useJustificacionesStore();
      await store.inicializar();

      store.desde = '2026-11-10';
      store.hasta = '2026-11-17';

      expect(ids(store.resultados)).toEqual(['2', '3']);
    });

    it('solo «desde» o solo «hasta» también filtra', async () => {
      const store = useJustificacionesStore();
      await store.inicializar();

      store.desde = '2026-11-17';
      expect(ids(store.resultados)).toEqual(['1', '2']);

      store.desde = '';
      store.hasta = '2026-11-10';
      expect(ids(store.resultados)).toEqual(['3', '4']);
    });

    it('un rango invertido no devuelve nada y lo indica', async () => {
      const store = useJustificacionesStore();
      await store.inicializar();

      store.desde = '2026-11-18';
      store.hasta = '2026-11-01';

      expect(store.rangoInvertido).toBe(true);
      expect(store.resultados).toEqual([]);
    });

    it('filtra por tipo de incidencia', async () => {
      const store = useJustificacionesStore();
      await store.inicializar();

      store.tipo = 'TARDANZA';

      expect(ids(store.resultados)).toEqual(['2', '4']);
    });

    it('filtra por justificadas y sin justificar', async () => {
      const store = useJustificacionesStore();
      await store.inicializar();

      store.justificacion = 'SIN_JUSTIFICAR';
      expect(ids(store.resultados)).toEqual(['1', '2']);

      store.justificacion = 'JUSTIFICADAS';
      expect(ids(store.resultados)).toEqual(['3', '4']);
    });

    it('los filtros se combinan', async () => {
      const store = useJustificacionesStore();
      await store.inicializar();

      store.tipo = 'AUSENTE';
      store.justificacion = 'SIN_JUSTIFICAR';
      store.desde = '2026-11-01';

      expect(ids(store.resultados)).toEqual(['1']);
    });

    it('hayFiltros y limpiarFiltros', async () => {
      const store = useJustificacionesStore();
      await store.inicializar();
      expect(store.hayFiltros).toBe(false);

      store.desde = '2026-11-10';
      store.tipo = 'TARDANZA';
      expect(store.hayFiltros).toBe(true);

      store.limpiarFiltros();

      expect(store.hayFiltros).toBe(false);
      expect(ids(store.resultados)).toHaveLength(4);
    });

    it('los filtros se conservan al volver a la pantalla (misma instancia del store)', async () => {
      const store = useJustificacionesStore();
      await store.inicializar();
      store.tipo = 'AUSENTE';

      await useJustificacionesStore().inicializar();

      expect(useJustificacionesStore().tipo).toBe('AUSENTE');
    });
  });

  it('resumen cuenta lo filtrado y lo que falta justificar dentro de ello', async () => {
    const store = useJustificacionesStore();
    await store.inicializar();
    store.tipo = 'TARDANZA';

    expect(store.resumen).toEqual({ total: 2, sinJustificar: 1 });
  });

  describe('guardar', () => {
    it('justificar reemplaza la fila con la respuesta del servidor, sin volver a pedir la lista', async () => {
      const guardada = incidencia('1', '2026-11-18', 'AUSENTE', true);
      vi.mocked(asistenciaService.justificar).mockResolvedValue(guardada);
      const store = useJustificacionesStore();
      await store.inicializar();

      await store.guardar(LISTA[0]!, 'ENFERMEDAD');

      expect(asistenciaService.justificar).toHaveBeenCalledWith('1', 'ENFERMEDAD');
      expect(
        store.resultados.find((i) => i.registroAsistenciaId === '1')?.justificacion,
      ).not.toBeNull();
      expect(asistenciaService.listarIncidencias).toHaveBeenCalledTimes(1);
    });

    it('editar usa el id de la justificación existente', async () => {
      vi.mocked(asistenciaService.editarJustificacion).mockResolvedValue(LISTA[2]!);
      const store = useJustificacionesStore();
      await store.inicializar();

      await store.guardar(LISTA[2]!, 'OTRO');

      expect(asistenciaService.editarJustificacion).toHaveBeenCalledWith('j-3', 'OTRO');
    });

    it('guardando se enciende mientras dura y se apaga aunque falle', async () => {
      vi.mocked(asistenciaService.justificar).mockRejectedValue(new Error('fallo'));
      const store = useJustificacionesStore();
      await store.inicializar();

      await expect(store.guardar(LISTA[0]!, 'OTRO')).rejects.toThrow('fallo');

      expect(store.guardando).toBe(false);
    });
  });
});
