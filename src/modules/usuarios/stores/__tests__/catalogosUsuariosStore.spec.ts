import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { usuariosService } from '../../services/usuariosService';
import type { AnioEscolarItem, ComponenteCurricularItem } from '../../types/usuarios';
import { useCatalogosUsuariosStore } from '../catalogosUsuariosStore';

vi.mock('../../services/usuariosService', () => ({
  usuariosService: {
    listarAniosEscolares: vi.fn<() => Promise<AnioEscolarItem[]>>(),
    listarCursos: vi.fn<() => Promise<ComponenteCurricularItem[]>>(),
    listarCursosPorAnio: vi.fn<(anioId: string) => Promise<ComponenteCurricularItem[]>>(),
  },
}));

const ANIOS: AnioEscolarItem[] = [
  { id: 'a-2026', anio: 2026, activo: 'ACTIVO' },
  { id: 'a-2027', anio: 2027, activo: 'POR_ABRIR' },
];
const CURSOS: ComponenteCurricularItem[] = [
  { id: 'c1', nombre: 'Matemática', codigo: 'MAT' },
  { id: 'c2', nombre: 'Comunicación', codigo: 'COM' },
];

/** Promesa que la prueba resuelve a mano para comprobar qué sale antes de que llegue una respuesta. */
function pendiente<T>(): { promesa: Promise<T>; resolver: (valor: T) => void } {
  let resolver: (valor: T) => void = () => undefined;
  const promesa = new Promise<T>((alResolver) => {
    resolver = alResolver;
  });
  return { promesa, resolver };
}

describe('catalogosUsuariosStore', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.resetAllMocks();
    vi.mocked(usuariosService.listarAniosEscolares).mockResolvedValue(ANIOS);
    vi.mocked(usuariosService.listarCursos).mockResolvedValue(CURSOS);
    vi.mocked(usuariosService.listarCursosPorAnio).mockResolvedValue(CURSOS);
  });

  it('F9: los años se piden una sola vez y las lecturas siguientes reutilizan el resultado', async () => {
    const store = useCatalogosUsuariosStore();

    await store.cargarAnios();
    await store.cargarAnios();

    expect(usuariosService.listarAniosEscolares).toHaveBeenCalledTimes(1);
    expect(store.anios).toEqual(ANIOS);
  });

  it('F9: el catálogo de cursos se pide una sola vez y se reutiliza', async () => {
    const store = useCatalogosUsuariosStore();

    await store.cargarCursos();
    await store.cargarCursos();

    expect(usuariosService.listarCursos).toHaveBeenCalledTimes(1);
    expect(store.cursos).toEqual(CURSOS);
  });

  it('F9: quien pide mientras la primera petición sigue en curso espera esa misma petición', async () => {
    const respuesta = pendiente<AnioEscolarItem[]>();
    vi.mocked(usuariosService.listarAniosEscolares).mockReturnValue(respuesta.promesa);
    const store = useCatalogosUsuariosStore();

    const primera = store.cargarAnios();
    const segunda = store.cargarAnios();
    respuesta.resolver(ANIOS);
    await Promise.all([primera, segunda]);

    expect(usuariosService.listarAniosEscolares).toHaveBeenCalledTimes(1);
    expect(store.anios).toEqual(ANIOS);
  });

  it('F9: los cursos vigentes se piden una vez por año y cada año guarda lo suyo', async () => {
    vi.mocked(usuariosService.listarCursosPorAnio).mockImplementation(async (anioId) =>
      anioId === 'a-2026' ? CURSOS : [CURSOS[0]!],
    );
    const store = useCatalogosUsuariosStore();

    await store.cargarCursosDelAnio('a-2026');
    await store.cargarCursosDelAnio('a-2026');
    await store.cargarCursosDelAnio('a-2027');

    expect(usuariosService.listarCursosPorAnio).toHaveBeenCalledTimes(2);
    expect(store.cursosDelAnio('a-2026')).toEqual(CURSOS);
    expect(store.cursosDelAnio('a-2027')).toEqual([CURSOS[0]]);
    expect(store.cursosDelAnio('a-sin-cargar')).toEqual([]);
  });

  it('F9: invalidar vuelve a pedir años, cursos y cursos por año en la próxima lectura', async () => {
    const store = useCatalogosUsuariosStore();
    await Promise.all([
      store.cargarAnios(),
      store.cargarCursos(),
      store.cargarCursosDelAnio('a-2026'),
    ]);

    store.invalidar();
    await Promise.all([
      store.cargarAnios(),
      store.cargarCursos(),
      store.cargarCursosDelAnio('a-2026'),
    ]);

    expect(usuariosService.listarAniosEscolares).toHaveBeenCalledTimes(2);
    expect(usuariosService.listarCursos).toHaveBeenCalledTimes(2);
    expect(usuariosService.listarCursosPorAnio).toHaveBeenCalledTimes(2);
  });

  it('F9: invalidarCursos vuelve a pedir los cursos pero no los años', async () => {
    const store = useCatalogosUsuariosStore();
    await Promise.all([
      store.cargarAnios(),
      store.cargarCursos(),
      store.cargarCursosDelAnio('a-2026'),
    ]);

    store.invalidarCursos();
    await Promise.all([
      store.cargarAnios(),
      store.cargarCursos(),
      store.cargarCursosDelAnio('a-2026'),
    ]);

    expect(usuariosService.listarAniosEscolares).toHaveBeenCalledTimes(1);
    expect(usuariosService.listarCursos).toHaveBeenCalledTimes(2);
    expect(usuariosService.listarCursosPorAnio).toHaveBeenCalledTimes(2);
  });

  it('F9: tras invalidar se sigue viendo lo anterior hasta que llega lo nuevo', async () => {
    const store = useCatalogosUsuariosStore();
    await store.cargarCursos();
    const nueva = pendiente<ComponenteCurricularItem[]>();
    vi.mocked(usuariosService.listarCursos).mockReturnValue(nueva.promesa);

    store.invalidar();
    const recarga = store.cargarCursos();
    expect(store.cursos).toEqual(CURSOS);
    nueva.resolver([CURSOS[1]!]);
    await recarga;

    expect(store.cursos).toEqual([CURSOS[1]]);
  });

  it('F9: un fallo se propaga, no se recuerda y la siguiente lectura vuelve a intentarlo', async () => {
    vi.mocked(usuariosService.listarAniosEscolares).mockRejectedValueOnce(
      new Error('sin conexión'),
    );
    const store = useCatalogosUsuariosStore();

    await expect(store.cargarAnios()).rejects.toThrow('sin conexión');
    await store.cargarAnios();

    expect(usuariosService.listarAniosEscolares).toHaveBeenCalledTimes(2);
    expect(store.anios).toEqual(ANIOS);
  });

  it('F9: la respuesta de una petición invalidada no pisa la de la petición nueva', async () => {
    const vieja = pendiente<ComponenteCurricularItem[]>();
    vi.mocked(usuariosService.listarCursos)
      .mockReturnValueOnce(vieja.promesa)
      .mockResolvedValueOnce([CURSOS[1]!]);
    const store = useCatalogosUsuariosStore();

    const primera = store.cargarCursos();
    store.invalidar();
    await store.cargarCursos();
    vieja.resolver([CURSOS[0]!]);
    await primera;

    expect(store.cursos).toEqual([CURSOS[1]]);
  });
});
