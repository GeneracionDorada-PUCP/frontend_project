import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { espaciosService } from '@/modules/estructura-escolar/services/espaciosService';
import { useEspaciosStore } from '@/modules/estructura-escolar/stores/espaciosStore';
import type { Espacio } from '@/modules/estructura-escolar/types/Espacio';

vi.mock('@/modules/estructura-escolar/services/espaciosService');

function espacio(id: string, nombre: string, extra: Partial<Espacio> = {}): Espacio {
  return {
    id,
    nombre,
    tipo: 'AULA',
    descripcion: null,
    capacidad: 30,
    activo: true,
    ...extra,
  };
}

const LISTA: Espacio[] = [
  espacio('e1', 'Aula 1.° A'),
  espacio('e2', 'Sala de música', { tipo: 'SALA_DE_MUSICA', capacidad: 25 }),
  espacio('e3', 'Taller de arte', { tipo: 'TALLER', activo: false }),
];

const nombres = (lista: Espacio[]) => lista.map((e) => e.nombre);

describe('useEspaciosStore', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.resetAllMocks();
    vi.mocked(espaciosService.listar).mockResolvedValue(LISTA);
  });

  it('inicializar pide la lista una sola vez; los filtros no vuelven a pedir', async () => {
    const store = useEspaciosStore();

    await store.inicializar();
    await store.inicializar();
    store.filtroEstado = 'activos';
    store.filtroTipo = 'AULA';

    expect(espaciosService.listar).toHaveBeenCalledTimes(1);
    expect(store.cargada).toBe(true);
    expect(store.cargando).toBe(false);
  });

  it('filtra por estado y por tipo en memoria', async () => {
    const store = useEspaciosStore();
    await store.inicializar();

    store.filtroEstado = 'activos';
    expect(nombres(store.espaciosFiltrados)).toEqual(['Aula 1.° A', 'Sala de música']);

    store.filtroEstado = 'inactivos';
    expect(nombres(store.espaciosFiltrados)).toEqual(['Taller de arte']);

    store.filtroEstado = 'todos';
    store.filtroTipo = 'SALA_DE_MUSICA';
    expect(nombres(store.espaciosFiltrados)).toEqual(['Sala de música']);
  });

  it('limpiarFiltros restablece y hayFiltros lo refleja', async () => {
    const store = useEspaciosStore();
    await store.inicializar();
    expect(store.hayFiltros).toBe(false);

    store.filtroEstado = 'inactivos';
    store.filtroTipo = 'TALLER';
    expect(store.hayFiltros).toBe(true);

    store.limpiarFiltros();

    expect(store.filtroEstado).toBe('todos');
    expect(store.filtroTipo).toBe('todos');
    expect(store.hayFiltros).toBe(false);
  });

  it('cuenta los espacios activos sin importar los filtros', async () => {
    const store = useEspaciosStore();
    await store.inicializar();
    store.filtroEstado = 'inactivos';

    expect(store.totalActivos).toBe(2);
  });

  it('crear agrega el espacio y deja la lista ordenada por nombre', async () => {
    const store = useEspaciosStore();
    await store.inicializar();
    vi.mocked(espaciosService.crear).mockResolvedValue(espacio('e4', 'Auditorio'));

    const creado = await store.crear({
      nombre: 'Auditorio',
      tipo: 'AUDITORIO',
      descripcion: null,
      capacidad: 150,
    });

    expect(creado.id).toBe('e4');
    expect(nombres(store.espacios)).toEqual([
      'Auditorio',
      'Aula 1.° A',
      'Sala de música',
      'Taller de arte',
    ]);
  });

  it('modificar, desactivar y reactivar reemplazan el espacio con lo que responde el servidor', async () => {
    const store = useEspaciosStore();
    await store.inicializar();

    vi.mocked(espaciosService.modificar).mockResolvedValue(
      espacio('e1', 'Aula 1.° A', { capacidad: 35 }),
    );
    await store.modificar('e1', {
      nombre: 'Aula 1.° A',
      tipo: 'AULA',
      descripcion: null,
      capacidad: 35,
    });
    expect(store.espacios.find((e) => e.id === 'e1')?.capacidad).toBe(35);

    vi.mocked(espaciosService.desactivar).mockResolvedValue(
      espacio('e1', 'Aula 1.° A', { activo: false }),
    );
    await store.desactivar('e1');
    expect(store.espacios.find((e) => e.id === 'e1')?.activo).toBe(false);

    vi.mocked(espaciosService.reactivar).mockResolvedValue(espacio('e1', 'Aula 1.° A'));
    await store.reactivar('e1');
    expect(store.espacios.find((e) => e.id === 'e1')?.activo).toBe(true);
    expect(espaciosService.listar).toHaveBeenCalledTimes(1);
  });

  it('si una escritura falla se propaga el error y la lista queda igual', async () => {
    const store = useEspaciosStore();
    await store.inicializar();
    vi.mocked(espaciosService.desactivar).mockRejectedValue(new Error('en uso'));

    await expect(store.desactivar('e1')).rejects.toThrow('en uso');

    expect(store.espacios.find((e) => e.id === 'e1')?.activo).toBe(true);
  });

  it('actualizar vuelve a pedir la lista, conserva los filtros y enciende «actualizando» salvo en silencio', async () => {
    const store = useEspaciosStore();
    await store.inicializar();
    store.filtroTipo = 'TALLER';
    let terminar: (lista: Espacio[]) => void = () => undefined;
    vi.mocked(espaciosService.listar).mockReturnValue(
      new Promise((resolver) => {
        terminar = resolver;
      }),
    );

    const manual = store.actualizar();
    expect(store.actualizando).toBe(true);
    terminar([espacio('e9', 'Nueva', { tipo: 'TALLER' })]);
    await manual;
    expect(store.actualizando).toBe(false);
    expect(store.filtroTipo).toBe('TALLER');
    expect(nombres(store.espaciosFiltrados)).toEqual(['Nueva']);

    const silenciosa = store.actualizar({ silencioso: true });
    expect(store.actualizando).toBe(false);
    terminar([]);
    await silenciosa;
  });

  it('un refresco que empezó antes de una escritura no la borra al responder', async () => {
    const store = useEspaciosStore();
    await store.inicializar();
    let responderRefresco: (lista: Espacio[]) => void = () => undefined;
    vi.mocked(espaciosService.listar).mockReturnValue(
      new Promise((resolver) => {
        responderRefresco = resolver;
      }),
    );
    const refresco = store.actualizar({ silencioso: true });
    vi.mocked(espaciosService.desactivar).mockResolvedValue(
      espacio('e1', 'Aula 1.° A', { activo: false }),
    );

    await store.desactivar('e1');
    responderRefresco(LISTA);
    await refresco;

    expect(store.espacios.find((e) => e.id === 'e1')?.activo).toBe(false);
  });

  it('con dos actualizaciones a la vez gana la más reciente, aunque la vieja responda al final', async () => {
    const store = useEspaciosStore();
    await store.inicializar();
    const respuestas: Array<(lista: Espacio[]) => void> = [];
    vi.mocked(espaciosService.listar).mockImplementation(
      () =>
        new Promise((resolver) => {
          respuestas.push(resolver);
        }),
    );

    const vieja = store.actualizar({ silencioso: true });
    const nueva = store.actualizar();
    respuestas[1]!([espacio('e9', 'Reciente')]);
    await nueva;
    respuestas[0]!([espacio('e8', 'Vieja')]);
    await vieja;

    expect(nombres(store.espacios)).toEqual(['Reciente']);
    expect(store.actualizando).toBe(false);
  });

  it('si falla actualizar se conserva la lista y se propaga el error', async () => {
    const store = useEspaciosStore();
    await store.inicializar();
    vi.mocked(espaciosService.listar).mockRejectedValue(new Error('sin red'));

    await expect(store.actualizar()).rejects.toThrow('sin red');

    expect(store.espacios).toHaveLength(3);
    expect(store.actualizando).toBe(false);
  });
});
