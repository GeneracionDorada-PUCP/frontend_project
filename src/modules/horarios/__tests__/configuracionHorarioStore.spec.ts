import { AxiosError } from 'axios';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { estructuraEscolarService } from '@/modules/estructura-escolar/services/estructuraEscolarService';
import { configuracionHorarioService } from '@/modules/horarios/services/configuracionHorarioService';
import { useConfiguracionHorarioStore } from '@/modules/horarios/stores/configuracionHorarioStore';
import type { ConfiguracionHorario } from '@/modules/horarios/types/ConfiguracionHorario';
import { errorApi, jornadaDePrueba as jornada } from './jornadaDePrueba';

vi.mock('@/modules/estructura-escolar/services/estructuraEscolarService');
vi.mock('@/modules/horarios/services/configuracionHorarioService');

/** Promesa que se resuelve o rechaza cuando el test lo decide, para controlar el orden de llegada. */
function diferida<T>() {
  let resolver!: (valor: T) => void;
  let rechazar!: (error: unknown) => void;
  const promesa = new Promise<T>((res, rej) => {
    resolver = res;
    rechazar = rej;
  });
  return { promesa, resolver, rechazar };
}

beforeEach(() => {
  setActivePinia(createPinia());
  vi.resetAllMocks();
});

describe('configuracionHorarioStore: años escolares', () => {
  it('cargarAnios guarda los años que devuelve el servicio', async () => {
    vi.mocked(estructuraEscolarService.listarAniosEscolares).mockResolvedValue([
      { id: 'a1', anio: 2027, activo: 'POR_ABRIR' },
    ]);
    const store = useConfiguracionHorarioStore();

    await store.cargarAnios();

    expect(store.anios).toEqual([{ id: 'a1', anio: 2027, activo: 'POR_ABRIR' }]);
    expect(store.cargandoAnios).toBe(false);
  });

  it('marca la carga mientras espera la respuesta', async () => {
    const espera = diferida<never[]>();
    vi.mocked(estructuraEscolarService.listarAniosEscolares).mockReturnValue(espera.promesa);
    const store = useConfiguracionHorarioStore();

    const carga = store.cargarAnios();
    expect(store.cargandoAnios).toBe(true);
    espera.resolver([]);
    await carga;

    expect(store.cargandoAnios).toBe(false);
  });

  it('si falla, propaga el error y apaga la carga', async () => {
    vi.mocked(estructuraEscolarService.listarAniosEscolares).mockRejectedValue(errorApi(500));
    const store = useConfiguracionHorarioStore();

    await expect(store.cargarAnios()).rejects.toBeInstanceOf(AxiosError);

    expect(store.cargandoAnios).toBe(false);
  });
});

describe('configuracionHorarioStore: consultar', () => {
  it('guarda la jornada del año', async () => {
    vi.mocked(configuracionHorarioService.consultar).mockResolvedValue(jornada());
    const store = useConfiguracionHorarioStore();

    await store.consultar('a1');

    expect(configuracionHorarioService.consultar).toHaveBeenCalledWith('a1');
    expect(store.configuracion?.cantidadHoras).toBe(8);
    expect(store.cargando).toBe(false);
  });

  it('un año sin jornada deja la configuración en null sin lanzar error', async () => {
    vi.mocked(configuracionHorarioService.consultar).mockRejectedValue(
      errorApi(404, 'JORNADA_NO_CONFIGURADA'),
    );
    const store = useConfiguracionHorarioStore();
    store.configuracion = jornada();

    await expect(store.consultar('a2')).resolves.toBeUndefined();

    expect(store.configuracion).toBeNull();
    expect(store.cargando).toBe(false);
  });

  it('vacía la jornada anterior mientras carga la del año nuevo', async () => {
    const espera = diferida<ConfiguracionHorario>();
    vi.mocked(configuracionHorarioService.consultar).mockReturnValue(espera.promesa);
    const store = useConfiguracionHorarioStore();
    store.configuracion = jornada({ anio: 2026 });

    const consulta = store.consultar('a2');

    expect(store.configuracion).toBeNull();
    expect(store.cargando).toBe(true);
    espera.resolver(jornada({ anio: 2027 }));
    await consulta;
    expect(store.configuracion?.anio).toBe(2027);
  });

  it('propaga cualquier otro error y apaga la carga', async () => {
    vi.mocked(configuracionHorarioService.consultar).mockRejectedValue(errorApi(500));
    const store = useConfiguracionHorarioStore();

    await expect(store.consultar('a1')).rejects.toBeInstanceOf(AxiosError);

    expect(store.cargando).toBe(false);
  });

  it('un 404 sin el código de jornada no configurada sí es un error', async () => {
    vi.mocked(configuracionHorarioService.consultar).mockRejectedValue(errorApi(404));
    const store = useConfiguracionHorarioStore();

    await expect(store.consultar('a1')).rejects.toBeInstanceOf(AxiosError);
  });

  it('descarta la respuesta tardía de un año que ya no es el elegido', async () => {
    const primera = diferida<ConfiguracionHorario>();
    const segunda = diferida<ConfiguracionHorario>();
    vi.mocked(configuracionHorarioService.consultar)
      .mockReturnValueOnce(primera.promesa)
      .mockReturnValueOnce(segunda.promesa);
    const store = useConfiguracionHorarioStore();

    const consultaVieja = store.consultar('a1');
    const consultaNueva = store.consultar('a2');
    segunda.resolver(jornada({ anio: 2027 }));
    await consultaNueva;
    primera.resolver(jornada({ anio: 2026 }));
    await consultaVieja;

    expect(store.configuracion?.anio).toBe(2027);
    expect(store.cargando).toBe(false);
  });

  it('una respuesta vieja no apaga la carga de la consulta más reciente', async () => {
    const primera = diferida<ConfiguracionHorario>();
    const segunda = diferida<ConfiguracionHorario>();
    vi.mocked(configuracionHorarioService.consultar)
      .mockReturnValueOnce(primera.promesa)
      .mockReturnValueOnce(segunda.promesa);
    const store = useConfiguracionHorarioStore();

    const consultaVieja = store.consultar('a1');
    const consultaNueva = store.consultar('a2');
    primera.resolver(jornada({ anio: 2026 }));
    await consultaVieja;

    expect(store.cargando).toBe(true);
    segunda.resolver(jornada({ anio: 2027 }));
    await consultaNueva;
    expect(store.cargando).toBe(false);
  });
});

describe('configuracionHorarioStore: guardar', () => {
  const datos = { horaInicio: '08:00', duracionHoraMin: 45, cantidadHoras: 8, recesos: [] };

  it('envía los datos y deja la jornada que devolvió el servidor', async () => {
    vi.mocked(configuracionHorarioService.guardar).mockResolvedValue(jornada({ cantidadHoras: 8 }));
    const store = useConfiguracionHorarioStore();

    await store.guardar('a1', datos);

    expect(configuracionHorarioService.guardar).toHaveBeenCalledWith('a1', datos);
    expect(store.configuracion?.cantidadHoras).toBe(8);
    expect(store.guardando).toBe(false);
  });

  it('marca que está guardando mientras espera', async () => {
    const espera = diferida<ConfiguracionHorario>();
    vi.mocked(configuracionHorarioService.guardar).mockReturnValue(espera.promesa);
    const store = useConfiguracionHorarioStore();

    const guardado = store.guardar('a1', datos);
    expect(store.guardando).toBe(true);
    espera.resolver(jornada());
    await guardado;

    expect(store.guardando).toBe(false);
  });

  it('si falla, propaga el error, apaga el indicador y no cambia la jornada', async () => {
    vi.mocked(configuracionHorarioService.guardar).mockRejectedValue(
      errorApi(409, 'FRANJA_EN_USO'),
    );
    const store = useConfiguracionHorarioStore();
    store.configuracion = jornada({ cantidadHoras: 8 });

    await expect(store.guardar('a1', datos)).rejects.toBeInstanceOf(AxiosError);

    expect(store.guardando).toBe(false);
    expect(store.configuracion?.cantidadHoras).toBe(8);
  });
});
