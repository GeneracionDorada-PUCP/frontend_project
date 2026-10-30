import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { asistenciaService } from '@/modules/asistencia/services/asistenciaService';
import { useAsistenciaStore } from '@/modules/asistencia/stores/asistenciaStore';
import type {
  AlumnoDelDia,
  DatosRegistro,
  DiaDeAsistencia,
  TipoDia,
} from '@/modules/asistencia/types/Asistencia';

vi.mock('@/modules/asistencia/services/asistenciaService');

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

function alumno(id: string, registro: DatosRegistro | null = null): AlumnoDelDia {
  return {
    matriculaId: id,
    nombres: `Nombre ${id}`,
    apellidoPaterno: 'Perez',
    apellidoMaterno: null,
    dni: `0000000${id}`,
    registro,
  };
}

function dia(
  tipoDia: TipoDia,
  registroExiste: boolean,
  alumnos: AlumnoDelDia[] = [alumno('1'), alumno('2'), alumno('3')],
): DiaDeAsistencia {
  return {
    seccion: { id: 's1', nombre: 'A', grado: '1ro' },
    fecha: '2026-10-29',
    tipoDia,
    anioEscolar: { inicio: '2026-03-16', fin: '2026-12-18' },
    editable: tipoDia === 'HOY',
    registroExiste,
    alumnos,
  };
}

/** Día de hoy ya registrado: 1 presente, 2 tardanza con observación, 3 ausente. */
function hoyRegistrado(): DiaDeAsistencia {
  return dia('HOY', true, [
    alumno('1', { estado: 'PRESENTE', observacion: null }),
    alumno('2', { estado: 'TARDANZA', observacion: 'Bus' }),
    alumno('3', { estado: 'AUSENTE', observacion: null }),
  ]);
}

async function tiendaCon(respuesta: DiaDeAsistencia) {
  vi.mocked(asistenciaService.consultar).mockResolvedValue(respuesta);
  const store = useAsistenciaStore();
  await store.cargar();
  return store;
}

beforeEach(() => {
  setActivePinia(createPinia());
  vi.resetAllMocks();
});

describe('asistenciaStore: cargar y modo', () => {
  it('sin día cargado el modo es null', () => {
    expect(useAsistenciaStore().modo).toBeNull();
  });

  it.each([
    ['FUERA_DEL_ANIO', false, 'fueraDelAnio'],
    ['SIN_CLASES', false, 'sinClases'],
    ['FUTURO', false, 'futuro'],
    ['HOY', false, 'pendiente'],
    ['HOY', true, 'registrado'],
    ['PASADO', true, 'consulta'],
    ['PASADO', false, 'sinRegistro'],
  ] as const)('%s con registroExiste=%s da el modo %s', async (tipoDia, existe, modo) => {
    const store = await tiendaCon(dia(tipoDia, existe));

    expect(store.modo).toBe(modo);
  });

  it('pasa la fecha al servicio y apaga la carga', async () => {
    const store = await tiendaCon(dia('PASADO', true));
    await store.cargar('2026-10-28');

    expect(asistenciaService.consultar).toHaveBeenLastCalledWith('2026-10-28');
    expect(store.cargando).toBe(false);
  });

  it('marca la carga mientras espera', async () => {
    const espera = diferida<DiaDeAsistencia>();
    vi.mocked(asistenciaService.consultar).mockReturnValue(espera.promesa);
    const store = useAsistenciaStore();

    const carga = store.cargar();
    expect(store.cargando).toBe(true);
    espera.resolver(dia('HOY', false));
    await carga;

    expect(store.cargando).toBe(false);
  });

  it('arma el borrador desde el servidor: sin registro es null y observación null es vacía', async () => {
    const store = await tiendaCon(
      dia('HOY', true, [alumno('1'), alumno('2', { estado: 'TARDANZA', observacion: null })]),
    );

    expect(store.borrador).toEqual({
      '1': { estado: null, observacion: '' },
      '2': { estado: 'TARDANZA', observacion: '' },
    });
  });

  it('cargar apaga la edición', async () => {
    const store = await tiendaCon(hoyRegistrado());
    store.iniciarEdicion();
    expect(store.modo).toBe('editando');

    await store.cargar();

    expect(store.editando).toBe(false);
    expect(store.modo).toBe('registrado');
  });

  it('si falla, propaga el error y apaga la carga', async () => {
    vi.mocked(asistenciaService.consultar).mockRejectedValue(new Error('falla'));
    const store = useAsistenciaStore();

    await expect(store.cargar()).rejects.toThrow('falla');

    expect(store.cargando).toBe(false);
  });

  it('descarta la respuesta tardía de una fecha que ya no es la pedida', async () => {
    const primera = diferida<DiaDeAsistencia>();
    const segunda = diferida<DiaDeAsistencia>();
    vi.mocked(asistenciaService.consultar)
      .mockReturnValueOnce(primera.promesa)
      .mockReturnValueOnce(segunda.promesa);
    const store = useAsistenciaStore();

    const cargaVieja = store.cargar('2026-10-27');
    const cargaNueva = store.cargar('2026-10-28');
    segunda.resolver({ ...dia('PASADO', true), fecha: '2026-10-28' });
    await cargaNueva;
    primera.resolver({ ...dia('PASADO', true), fecha: '2026-10-27' });
    await cargaVieja;

    expect(store.dia?.fecha).toBe('2026-10-28');
    expect(store.cargando).toBe(false);
  });

  it('una respuesta vieja no apaga la carga de la consulta más reciente', async () => {
    const primera = diferida<DiaDeAsistencia>();
    const segunda = diferida<DiaDeAsistencia>();
    vi.mocked(asistenciaService.consultar)
      .mockReturnValueOnce(primera.promesa)
      .mockReturnValueOnce(segunda.promesa);
    const store = useAsistenciaStore();

    const cargaVieja = store.cargar('2026-10-27');
    const cargaNueva = store.cargar('2026-10-28');
    primera.resolver(dia('PASADO', true));
    await cargaVieja;

    expect(store.cargando).toBe(true);
    segunda.resolver(dia('PASADO', true));
    await cargaNueva;
    expect(store.cargando).toBe(false);
  });

  it('el error tardío de una consulta ya reemplazada no se propaga ni toca el día', async () => {
    const primera = diferida<DiaDeAsistencia>();
    const segunda = diferida<DiaDeAsistencia>();
    vi.mocked(asistenciaService.consultar)
      .mockReturnValueOnce(primera.promesa)
      .mockReturnValueOnce(segunda.promesa);
    const store = useAsistenciaStore();

    const cargaVieja = store.cargar('2026-10-02');
    const cargaNueva = store.cargar('2026-10-28');
    segunda.resolver({ ...dia('PASADO', true), fecha: '2026-10-28' });
    await cargaNueva;
    primera.rechazar(new Error('La fecha debe existir en el calendario.'));

    await expect(cargaVieja).resolves.toBeUndefined();
    expect(store.dia?.fecha).toBe('2026-10-28');
    expect(store.cargando).toBe(false);
  });

  it('el error de una consulta reemplazada que llega antes que la nueva tampoco se propaga ni apaga la carga', async () => {
    const primera = diferida<DiaDeAsistencia>();
    const segunda = diferida<DiaDeAsistencia>();
    vi.mocked(asistenciaService.consultar)
      .mockReturnValueOnce(primera.promesa)
      .mockReturnValueOnce(segunda.promesa);
    const store = useAsistenciaStore();

    const cargaVieja = store.cargar('2026-10-02');
    const cargaNueva = store.cargar('2026-10-28');
    primera.rechazar(new Error('La fecha debe existir en el calendario.'));

    await expect(cargaVieja).resolves.toBeUndefined();
    expect(store.cargando).toBe(true);
    segunda.resolver({ ...dia('PASADO', true), fecha: '2026-10-28' });
    await cargaNueva;
    expect(store.dia?.fecha).toBe('2026-10-28');
    expect(store.cargando).toBe(false);
  });

  it('el error de la consulta más reciente sí se propaga aunque una anterior siga pendiente', async () => {
    const primera = diferida<DiaDeAsistencia>();
    const segunda = diferida<DiaDeAsistencia>();
    vi.mocked(asistenciaService.consultar)
      .mockReturnValueOnce(primera.promesa)
      .mockReturnValueOnce(segunda.promesa);
    const store = useAsistenciaStore();

    const cargaVieja = store.cargar('2026-10-02');
    const cargaNueva = store.cargar('2026-10-28');
    segunda.rechazar(new Error('falla'));

    await expect(cargaNueva).rejects.toThrow('falla');
    expect(store.cargando).toBe(false);
    primera.resolver(dia('PASADO', true));
    await cargaVieja;
  });
});

describe('asistenciaStore: marcar y observar', () => {
  it('marcar y observar escriben en el borrador de hoy sin registro', async () => {
    const store = await tiendaCon(dia('HOY', false));

    store.marcar('1', 'TARDANZA');
    store.observar('1', 'Llegó tarde');

    expect(store.borrador['1']).toEqual({ estado: 'TARDANZA', observacion: 'Llegó tarde' });
    expect(asistenciaService.registrarHoy).not.toHaveBeenCalled();
  });

  it('marcarTodosPresente rellena todo el borrador y no llama al servicio', async () => {
    const store = await tiendaCon(dia('HOY', false));
    store.observar('2', 'Nota');

    store.marcarTodosPresente();

    expect(Object.values(store.borrador).map((b) => b.estado)).toEqual([
      'PRESENTE',
      'PRESENTE',
      'PRESENTE',
    ]);
    expect(store.borrador['2']?.observacion).toBe('Nota');
    expect(asistenciaService.registrarHoy).not.toHaveBeenCalled();
    expect(asistenciaService.corregirHoy).not.toHaveBeenCalled();
  });

  it.each([
    ['fueraDelAnio', dia('FUERA_DEL_ANIO', false, [])],
    ['sinClases', dia('SIN_CLASES', false)],
    ['futuro', dia('FUTURO', false)],
    ['registrado', hoyRegistrado()],
    [
      'consulta',
      dia('PASADO', true, [alumno('1', { estado: 'PRESENTE', observacion: null }), alumno('2')]),
    ],
    ['sinRegistro', dia('PASADO', false)],
  ])('en modo %s no se puede modificar el borrador', async (_modo, respuesta) => {
    const store = await tiendaCon(respuesta);
    const antes = JSON.parse(JSON.stringify(store.borrador));

    store.marcar('1', 'AUSENTE');
    store.observar('1', 'x');
    store.marcarTodosPresente();

    expect(store.borrador).toEqual(antes);
  });
});

describe('asistenciaStore: iniciarEdicion y cancelar', () => {
  it('iniciarEdicion solo actúa en modo registrado', async () => {
    const pendiente = await tiendaCon(dia('HOY', false));
    pendiente.iniciarEdicion();
    expect(pendiente.editando).toBe(false);
    expect(pendiente.modo).toBe('pendiente');

    const consulta = await tiendaCon(dia('PASADO', true));
    consulta.iniciarEdicion();
    expect(consulta.editando).toBe(false);
    expect(consulta.modo).toBe('consulta');

    const fuera = await tiendaCon(dia('FUERA_DEL_ANIO', false, []));
    fuera.iniciarEdicion();
    expect(fuera.editando).toBe(false);
    expect(fuera.modo).toBe('fueraDelAnio');
  });

  it('iniciarEdicion pasa de registrado a editando', async () => {
    const store = await tiendaCon(hoyRegistrado());

    store.iniciarEdicion();

    expect(store.modo).toBe('editando');
  });

  it('cancelar restaura el borrador desde el día original y apaga la edición', async () => {
    const store = await tiendaCon(hoyRegistrado());
    store.iniciarEdicion();
    store.marcar('1', 'AUSENTE');
    store.observar('2', 'Otra');

    store.cancelar();

    expect(store.modo).toBe('registrado');
    expect(store.borrador).toEqual({
      '1': { estado: 'PRESENTE', observacion: '' },
      '2': { estado: 'TARDANZA', observacion: 'Bus' },
      '3': { estado: 'AUSENTE', observacion: '' },
    });
  });

  it('cancelar en pendiente vacía lo marcado', async () => {
    const store = await tiendaCon(dia('HOY', false));
    store.marcarTodosPresente();

    store.cancelar();

    expect(store.borrador['1']).toEqual({ estado: null, observacion: '' });
  });
});

describe('asistenciaStore: totales', () => {
  it('cuenta desde el día en modo registrado', async () => {
    const store = await tiendaCon(hoyRegistrado());

    expect(store.totales).toEqual({
      alumnos: 3,
      presentes: 1,
      tardanzas: 1,
      ausentes: 1,
      porcentajePresentes: 33.3,
      porcentajeTardanzas: 33.3,
      porcentajeAusentes: 33.3,
    });
  });

  it('cuenta desde el borrador en vivo en modo pendiente', async () => {
    const store = await tiendaCon(dia('HOY', false));

    store.marcar('1', 'PRESENTE');
    store.marcar('2', 'AUSENTE');

    expect(store.totales.presentes).toBe(1);
    expect(store.totales.ausentes).toBe(1);
    expect(store.totales.tardanzas).toBe(0);
    expect(store.totales.alumnos).toBe(3);
  });

  it('cuenta desde el borrador en vivo al editar', async () => {
    const store = await tiendaCon(hoyRegistrado());
    store.iniciarEdicion();

    store.marcar('3', 'PRESENTE');

    expect(store.totales.presentes).toBe(2);
    expect(store.totales.ausentes).toBe(0);
  });

  it('redondea a un decimal: 1 de 8 es 12.5 y 6 de 8 es 75', async () => {
    const alumnos = Array.from({ length: 8 }, (_, i) =>
      alumno(String(i + 1), {
        estado: i < 6 ? 'PRESENTE' : i === 6 ? 'TARDANZA' : 'AUSENTE',
        observacion: null,
      }),
    );
    const store = await tiendaCon(dia('PASADO', true, alumnos));

    expect(store.totales.porcentajePresentes).toBe(75);
    expect(store.totales.porcentajeTardanzas).toBe(12.5);
    expect(store.totales.porcentajeAusentes).toBe(12.5);
  });

  it('sin alumnos los porcentajes son 0, no NaN', async () => {
    const store = await tiendaCon(dia('HOY', false, []));

    expect(store.totales).toEqual({
      alumnos: 0,
      presentes: 0,
      tardanzas: 0,
      ausentes: 0,
      porcentajePresentes: 0,
      porcentajeTardanzas: 0,
      porcentajeAusentes: 0,
    });
  });

  it('sin día cargado todo es 0', () => {
    expect(useAsistenciaStore().totales.alumnos).toBe(0);
  });
});

describe('asistenciaStore: puedeGuardar', () => {
  it('es false mientras falte un estado y true cuando están todos', async () => {
    const store = await tiendaCon(dia('HOY', false));
    expect(store.puedeGuardar).toBe(false);

    store.marcar('1', 'PRESENTE');
    store.marcar('2', 'PRESENTE');
    expect(store.puedeGuardar).toBe(false);

    store.marcar('3', 'AUSENTE');
    expect(store.puedeGuardar).toBe(true);
  });

  it('al editar es false sin cambios y true con un cambio de estado', async () => {
    const store = await tiendaCon(hoyRegistrado());
    store.iniciarEdicion();
    expect(store.puedeGuardar).toBe(false);

    store.marcar('1', 'TARDANZA');
    expect(store.puedeGuardar).toBe(true);

    store.marcar('1', 'PRESENTE');
    expect(store.puedeGuardar).toBe(false);
  });

  it('al editar un cambio de observación habilita guardar; solo espacios equivale a vacío', async () => {
    const store = await tiendaCon(hoyRegistrado());
    store.iniciarEdicion();

    store.observar('1', '   ');
    expect(store.puedeGuardar).toBe(false);

    store.observar('1', 'Nota');
    expect(store.puedeGuardar).toBe(true);
  });

  it('con una sección sin alumnos es false, en pendiente y en editando', async () => {
    const pendiente = await tiendaCon(dia('HOY', false, []));
    expect(pendiente.puedeGuardar).toBe(false);

    const editando = await tiendaCon(dia('HOY', true, []));
    editando.iniciarEdicion();
    expect(editando.modo).toBe('editando');
    expect(editando.puedeGuardar).toBe(false);
  });

  it('es false en los modos de solo lectura', async () => {
    expect((await tiendaCon(hoyRegistrado())).puedeGuardar).toBe(false);
    expect((await tiendaCon(dia('PASADO', true))).puedeGuardar).toBe(false);
    expect((await tiendaCon(dia('SIN_CLASES', false))).puedeGuardar).toBe(false);
    expect((await tiendaCon(dia('FUERA_DEL_ANIO', false, []))).puedeGuardar).toBe(false);
  });
});

describe('asistenciaStore: guardar', () => {
  it('en pendiente llama a registrarHoy con todos los alumnos y la observación recortada o null', async () => {
    const guardado = hoyRegistrado();
    vi.mocked(asistenciaService.registrarHoy).mockResolvedValue(guardado);
    const store = await tiendaCon(dia('HOY', false));
    store.marcar('1', 'PRESENTE');
    store.marcar('2', 'TARDANZA');
    store.observar('2', '  Bus  ');
    store.marcar('3', 'AUSENTE');
    store.observar('3', '   ');

    await store.guardar();

    expect(asistenciaService.registrarHoy).toHaveBeenCalledWith([
      { matriculaId: '1', estado: 'PRESENTE', observacion: null },
      { matriculaId: '2', estado: 'TARDANZA', observacion: 'Bus' },
      { matriculaId: '3', estado: 'AUSENTE', observacion: null },
    ]);
    expect(asistenciaService.corregirHoy).not.toHaveBeenCalled();
  });

  it('tras guardar reemplaza el día con la respuesta, rearma el borrador y no vuelve a consultar', async () => {
    vi.mocked(asistenciaService.registrarHoy).mockResolvedValue(hoyRegistrado());
    const store = await tiendaCon(dia('HOY', false));
    store.marcarTodosPresente();

    await store.guardar();

    expect(store.modo).toBe('registrado');
    expect(store.dia?.registroExiste).toBe(true);
    expect(store.borrador['2']).toEqual({ estado: 'TARDANZA', observacion: 'Bus' });
    expect(store.guardando).toBe(false);
    expect(asistenciaService.consultar).toHaveBeenCalledTimes(1);
  });

  it('en editando llama a corregirHoy solo con los alumnos y columnas que cambiaron', async () => {
    vi.mocked(asistenciaService.corregirHoy).mockResolvedValue(hoyRegistrado());
    const store = await tiendaCon(hoyRegistrado());
    store.iniciarEdicion();
    store.marcar('1', 'AUSENTE'); // solo estado
    store.observar('2', 'Lluvia'); // solo observación
    store.observar('3', 'Falta'); // observación y estado
    store.marcar('3', 'TARDANZA');

    await store.guardar();

    expect(asistenciaService.corregirHoy).toHaveBeenCalledWith([
      { matriculaId: '1', estado: 'AUSENTE' },
      { matriculaId: '2', observacion: 'Lluvia' },
      { matriculaId: '3', estado: 'TARDANZA', observacion: 'Falta' },
    ]);
    expect(asistenciaService.registrarHoy).not.toHaveBeenCalled();
  });

  it('al vaciar una observación existente envía null', async () => {
    vi.mocked(asistenciaService.corregirHoy).mockResolvedValue(hoyRegistrado());
    const store = await tiendaCon(hoyRegistrado());
    store.iniciarEdicion();
    store.observar('2', '  ');

    await store.guardar();

    expect(asistenciaService.corregirHoy).toHaveBeenCalledWith([
      { matriculaId: '2', observacion: null },
    ]);
  });

  it('tras corregir reemplaza el día, apaga la edición y no vuelve a consultar', async () => {
    const corregido = dia('HOY', true, [
      alumno('1', { estado: 'AUSENTE', observacion: null }),
      alumno('2', { estado: 'TARDANZA', observacion: 'Bus' }),
      alumno('3', { estado: 'AUSENTE', observacion: null }),
    ]);
    vi.mocked(asistenciaService.corregirHoy).mockResolvedValue(corregido);
    const store = await tiendaCon(hoyRegistrado());
    store.iniciarEdicion();
    store.marcar('1', 'AUSENTE');

    await store.guardar();

    expect(store.modo).toBe('registrado');
    expect(store.editando).toBe(false);
    expect(store.dia).toEqual(corregido);
    expect(store.borrador['1']?.estado).toBe('AUSENTE');
    expect(asistenciaService.consultar).toHaveBeenCalledTimes(1);
  });

  it('no hace nada si no se puede guardar', async () => {
    const store = await tiendaCon(dia('HOY', false));
    store.marcar('1', 'PRESENTE');

    await store.guardar();

    expect(asistenciaService.registrarHoy).not.toHaveBeenCalled();
    expect(store.guardando).toBe(false);
  });

  it('un segundo guardar durante un guardado en curso no envía otra solicitud', async () => {
    const espera = diferida<DiaDeAsistencia>();
    vi.mocked(asistenciaService.registrarHoy).mockReturnValue(espera.promesa);
    const store = await tiendaCon(dia('HOY', false));
    store.marcarTodosPresente();

    const primero = store.guardar();
    expect(store.guardando).toBe(true);
    await store.guardar();
    espera.resolver(hoyRegistrado());
    await primero;

    expect(asistenciaService.registrarHoy).toHaveBeenCalledTimes(1);
    expect(store.guardando).toBe(false);
  });

  it('descarta la respuesta del guardado si mientras tanto se pidió otra fecha', async () => {
    const espera = diferida<DiaDeAsistencia>();
    vi.mocked(asistenciaService.registrarHoy).mockReturnValue(espera.promesa);
    const store = await tiendaCon(dia('HOY', false));
    store.marcarTodosPresente();

    const guardado = store.guardar();
    const otro = { ...dia('PASADO', true), fecha: '2026-10-28' };
    vi.mocked(asistenciaService.consultar).mockResolvedValue(otro);
    await store.cargar('2026-10-28');
    espera.resolver(hoyRegistrado());
    await guardado;

    expect(asistenciaService.registrarHoy).toHaveBeenCalledTimes(1);
    expect(store.dia?.fecha).toBe('2026-10-28');
    expect(store.modo).toBe('consulta');
    expect(store.guardando).toBe(false);
  });

  it('si falla, propaga el error, apaga el indicador y deja el borrador como estaba', async () => {
    vi.mocked(asistenciaService.registrarHoy).mockRejectedValue(new Error('409'));
    const store = await tiendaCon(dia('HOY', false));
    store.marcarTodosPresente();
    store.observar('1', 'Nota');

    await expect(store.guardar()).rejects.toThrow('409');

    expect(store.guardando).toBe(false);
    expect(store.modo).toBe('pendiente');
    expect(store.borrador['1']).toEqual({ estado: 'PRESENTE', observacion: 'Nota' });
  });

  it('si falla al corregir, sigue en edición con los cambios hechos', async () => {
    vi.mocked(asistenciaService.corregirHoy).mockRejectedValue(new Error('500'));
    const store = await tiendaCon(hoyRegistrado());
    store.iniciarEdicion();
    store.marcar('1', 'AUSENTE');

    await expect(store.guardar()).rejects.toThrow('500');

    expect(store.modo).toBe('editando');
    expect(store.borrador['1']?.estado).toBe('AUSENTE');
  });
});
