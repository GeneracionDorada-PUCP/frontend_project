import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { createPinia, setActivePinia } from 'pinia';
import { createMemoryHistory, createRouter } from 'vue-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { espaciosService } from '@/modules/estructura-escolar/services/espaciosService';
import type { Espacio } from '@/modules/estructura-escolar/types/Espacio';
import ConfiguracionEspaciosView from '@/modules/estructura-escolar/views/ConfiguracionEspaciosView.vue';
import { useConfirmacionStore } from '@/shared/stores/useConfirmacionStore';
import { useNotificacionesStore } from '@/shared/stores/useNotificacionesStore';

vi.mock('@/modules/estructura-escolar/services/espaciosService');

const configuracion = { headers: {} } as InternalAxiosRequestConfig;
function errorApi(status: number, codigo: string, message: string, detalle?: unknown): AxiosError {
  return new AxiosError('fallo', AxiosError.ERR_BAD_REQUEST, configuracion, null, {
    status,
    statusText: '',
    headers: {},
    config: configuracion,
    data: { statusCode: status, message, codigo, detalle },
  });
}

function espacio(id: string, nombre: string, extra: Partial<Espacio> = {}): Espacio {
  return { id, nombre, tipo: 'AULA', descripcion: null, capacidad: 30, activo: true, ...extra };
}
const LISTA: Espacio[] = [
  espacio('e1', 'Aula 1.° A', { descripcion: 'Aula base de 1.° A' }),
  espacio('e2', 'Sala de música', { tipo: 'SALA_DE_MUSICA', capacidad: 25 }),
  espacio('e3', 'Taller de arte', { tipo: 'TALLER', activo: false, capacidad: 20 }),
];

const montados: VueWrapper[] = [];
async function montar(lista: Espacio[] = LISTA) {
  vi.mocked(espaciosService.listar).mockResolvedValue(lista);
  const pinia = createPinia();
  setActivePinia(pinia);
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', name: 'inicio', component: { template: '<div />' } },
      { path: '/admin', name: 'director-administracion', component: { template: '<div />' } },
      {
        path: '/esp',
        name: 'director-configuracion-espacios',
        component: ConfiguracionEspaciosView,
      },
    ],
  });
  await router.push({ name: 'director-configuracion-espacios' });
  const wrapper = mount(ConfiguracionEspaciosView, {
    global: { plugins: [pinia, router], stubs: { teleport: true } },
    attachTo: document.body,
  });
  montados.push(wrapper);
  await flushPromises();
  return { wrapper, pinia };
}

const filas = (w: VueWrapper) => w.findAll('tbody tr').map((f) => f.text());
const boton = (w: Pick<VueWrapper, 'findAll'>, texto: string) =>
  w.findAll('button').find((b) => b.text().includes(texto))!;
/** Botón de acción de la fila indicada (0 es la primera). */
const botonDeFila = (w: VueWrapper, fila: number, texto: string) =>
  boton(w.findAll('tbody tr')[fila]!, texto);

async function elegir(wrapper: VueWrapper, indice: number, opcion: string): Promise<void> {
  await wrapper.findAll('[role="combobox"]')[indice]!.trigger('click');
  await wrapper
    .findAll('[role="option"]')
    .find((o) => o.text() === opcion)!
    .trigger('click');
  await flushPromises();
}

beforeEach(() => {
  vi.resetAllMocks();
});
afterEach(() => {
  montados.splice(0).forEach((w) => w.unmount());
  document.body.innerHTML = '';
});

describe('ConfiguracionEspaciosView', () => {
  it('lista los espacios con su tipo, capacidad, uso y estado', async () => {
    const { wrapper } = await montar();

    expect(wrapper.get('h1').text()).toBe('Configuración de espacios');
    expect(filas(wrapper)).toHaveLength(3);
    expect(filas(wrapper)[0]).toContain('Aula 1.° A');
    expect(filas(wrapper)[0]).toContain('Aula base de 1.° A');
    expect(filas(wrapper)[1]).toContain('Sala de música');
    expect(filas(wrapper)[2]).toContain('Inactivo');
    expect(espaciosService.listar).toHaveBeenCalledTimes(1);
  });

  it('cada botón de acción de una fila dice a qué espacio se refiere', async () => {
    const { wrapper } = await montar();

    const etiquetas = wrapper
      .findAll('tbody button')
      .map((b) => b.attributes('aria-label'))
      .filter(Boolean);

    expect(etiquetas).toContain('Editar Sala de música');
    expect(etiquetas).toContain('Desactivar Sala de música');
    expect(etiquetas).toContain('Reactivar Taller de arte');
  });

  it('muestra un aviso cuando no hay espacios', async () => {
    const { wrapper } = await montar([]);

    expect(wrapper.text()).toContain('Aún no hay espacios registrados');
  });

  it('filtra por estado y por tipo sin pedir nada al servidor', async () => {
    const { wrapper } = await montar();

    await elegir(wrapper, 0, 'Inactivos');
    expect(filas(wrapper)).toHaveLength(1);

    await elegir(wrapper, 0, 'Todos los estados');
    await elegir(wrapper, 1, 'Sala de música');
    expect(filas(wrapper)).toHaveLength(1);
    expect(filas(wrapper)[0]).toContain('Sala de música');

    expect(espaciosService.listar).toHaveBeenCalledTimes(1);
  });

  it('«Limpiar filtros» está apagado sin filtros y los restablece', async () => {
    const { wrapper } = await montar();
    expect(boton(wrapper, 'Limpiar filtros').attributes('disabled')).toBeDefined();

    await elegir(wrapper, 0, 'Activos');
    expect(filas(wrapper)).toHaveLength(2);
    expect(boton(wrapper, 'Limpiar filtros').attributes('disabled')).toBeUndefined();

    await boton(wrapper, 'Limpiar filtros').trigger('click');

    expect(filas(wrapper)).toHaveLength(3);
  });

  it('«Agregar espacio» abre el formulario y al guardar el espacio aparece en la tabla', async () => {
    const { wrapper } = await montar();
    vi.mocked(espaciosService.crear).mockResolvedValue(
      espacio('e4', 'Auditorio', { tipo: 'AUDITORIO', capacidad: 150 }),
    );

    await boton(wrapper, 'Agregar espacio').trigger('click');
    await wrapper.get('#espacio-nombre').setValue('Auditorio');
    // El selector de tipo del formulario es el último combobox de la pantalla.
    const combos = wrapper.findAll('[role="combobox"]');
    await combos[combos.length - 1]!.trigger('click');
    await wrapper
      .findAll('[role="option"]')
      .find((o) => o.text() === 'Auditorio')!
      .trigger('click');
    await wrapper.get('#espacio-capacidad').setValue('150');
    await wrapper.get('form').trigger('submit');
    await flushPromises();

    expect(espaciosService.crear).toHaveBeenCalledWith({
      nombre: 'Auditorio',
      tipo: 'AUDITORIO',
      descripcion: null,
      capacidad: 150,
    });
    expect(filas(wrapper).some((f) => f.includes('Auditorio'))).toBe(true);
    expect(wrapper.find('form').exists()).toBe(false);
  });

  it('un nombre repetido se muestra bajo el campo y el formulario sigue abierto', async () => {
    const { wrapper } = await montar();
    vi.mocked(espaciosService.modificar).mockRejectedValue(
      errorApi(409, 'ESPACIO_NOMBRE_DUPLICADO', 'Ya existe un espacio con ese nombre.'),
    );

    await botonDeFila(wrapper, 1, 'Editar').trigger('click');
    await wrapper.get('form').trigger('submit');
    await flushPromises();

    expect(wrapper.get('form').text()).toContain('Ya existe un espacio con ese nombre.');
  });

  it('una capacidad menor que el aforo de una sección se muestra bajo el campo capacidad', async () => {
    const { wrapper } = await montar();
    vi.mocked(espaciosService.modificar).mockRejectedValue(
      errorApi(
        409,
        'ESPACIO_CAPACIDAD_INSUFICIENTE',
        'La capacidad no puede ser menor que el aforo de 1.° A (30), que usa este espacio como aula base.',
      ),
    );

    await botonDeFila(wrapper, 0, 'Editar').trigger('click');
    await wrapper.get('#espacio-capacidad').setValue('20');
    await wrapper.get('form').trigger('submit');
    await flushPromises();

    expect(wrapper.get('form').text()).toContain('aforo de 1.° A (30)');
  });

  it('«Editar» precarga los datos del espacio y guarda los cambios', async () => {
    const { wrapper } = await montar();
    vi.mocked(espaciosService.modificar).mockResolvedValue(
      espacio('e2', 'Sala de música', { tipo: 'SALA_DE_MUSICA', capacidad: 40 }),
    );

    await botonDeFila(wrapper, 1, 'Editar').trigger('click');
    expect((wrapper.get('#espacio-nombre').element as HTMLInputElement).value).toBe(
      'Sala de música',
    );
    await wrapper.get('#espacio-capacidad').setValue('40');
    await wrapper.get('form').trigger('submit');
    await flushPromises();

    expect(espaciosService.modificar).toHaveBeenCalledWith('e2', {
      nombre: 'Sala de música',
      tipo: 'SALA_DE_MUSICA',
      descripcion: null,
      capacidad: 40,
    });
    expect(filas(wrapper)[1]).toContain('40');
  });

  it('«Desactivar» pide confirmación y cambia el estado del espacio', async () => {
    const { wrapper, pinia } = await montar();
    const pedir = vi.spyOn(useConfirmacionStore(pinia), 'pedir').mockResolvedValue(true);
    vi.mocked(espaciosService.desactivar).mockResolvedValue(
      espacio('e2', 'Sala de música', { activo: false }),
    );

    await botonDeFila(wrapper, 1, 'Desactivar').trigger('click');
    await flushPromises();

    expect(pedir).toHaveBeenCalledWith(expect.objectContaining({ peligro: true }));
    expect(espaciosService.desactivar).toHaveBeenCalledWith('e2');
    expect(filas(wrapper)[1]).toContain('Inactivo');
  });

  it('si cancela la confirmación no se desactiva nada', async () => {
    const { wrapper, pinia } = await montar();
    vi.spyOn(useConfirmacionStore(pinia), 'pedir').mockResolvedValue(false);

    await botonDeFila(wrapper, 1, 'Desactivar').trigger('click');
    await flushPromises();

    expect(espaciosService.desactivar).not.toHaveBeenCalled();
  });

  it('un espacio en uso muestra las secciones y la cantidad de clases que lo usan', async () => {
    const { wrapper, pinia } = await montar();
    vi.spyOn(useConfirmacionStore(pinia), 'pedir').mockResolvedValue(true);
    vi.mocked(espaciosService.desactivar).mockRejectedValue(
      errorApi(409, 'ESPACIO_EN_USO', 'En uso.', {
        secciones: [{ id: 's1', nombre: 'A', gradoNombre: '1.°', anio: 2026 }],
        clases: 12,
      }),
    );

    await botonDeFila(wrapper, 0, 'Desactivar').trigger('click');
    await flushPromises();

    expect(wrapper.text()).toContain('No se puede desactivar');
    expect(wrapper.text()).toContain('1.° A');
    expect(wrapper.text()).toContain('12 clases');
    expect(filas(wrapper)[0]).not.toContain('Inactivo');
  });

  it('mientras se desactiva o reactiva, solo el botón pulsado muestra el cargador y los demás se bloquean', async () => {
    const { wrapper } = await montar();
    let terminar: (valor: Espacio) => void = () => undefined;
    vi.mocked(espaciosService.reactivar).mockReturnValue(
      new Promise<Espacio>((resolver) => {
        terminar = resolver;
      }),
    );

    await botonDeFila(wrapper, 2, 'Reactivar').trigger('click');

    expect(botonDeFila(wrapper, 2, 'Reactivar').attributes('aria-busy')).toBe('true');
    expect(botonDeFila(wrapper, 1, 'Desactivar').attributes('aria-busy')).toBeUndefined();
    expect(botonDeFila(wrapper, 1, 'Desactivar').attributes('disabled')).toBeDefined();

    terminar(espacio('e3', 'Taller de arte', { tipo: 'TALLER' }));
    await flushPromises();

    expect(botonDeFila(wrapper, 1, 'Desactivar').attributes('disabled')).toBeUndefined();
  });

  it('«Reactivar» vuelve a activar un espacio inactivo', async () => {
    const { wrapper } = await montar();
    vi.mocked(espaciosService.reactivar).mockResolvedValue(
      espacio('e3', 'Taller de arte', { tipo: 'TALLER' }),
    );

    await botonDeFila(wrapper, 2, 'Reactivar').trigger('click');
    await flushPromises();

    expect(espaciosService.reactivar).toHaveBeenCalledWith('e3');
    expect(filas(wrapper)[2]).not.toContain('Inactivo');
  });

  it('«Actualizar» muestra el cargador sobre la tabla y, si falla, conserva la lista y avisa', async () => {
    const { wrapper } = await montar();
    let terminar: (lista: Espacio[]) => void = () => undefined;
    vi.mocked(espaciosService.listar).mockReturnValue(
      new Promise((resolver) => {
        terminar = resolver;
      }),
    );

    await boton(wrapper, 'Actualizar').trigger('click');
    expect(wrapper.find('[role="status"]').exists()).toBe(true);
    expect(filas(wrapper)).toHaveLength(0);

    terminar([espacio('e9', 'Nueva')]);
    await flushPromises();
    expect(filas(wrapper)).toHaveLength(1);

    vi.mocked(espaciosService.listar).mockRejectedValue(new Error('sin conexión'));
    await boton(wrapper, 'Actualizar').trigger('click');
    await flushPromises();

    expect(filas(wrapper)).toHaveLength(1);
    expect(wrapper.find('.espacios__alerta').exists()).toBe(true);
  });

  it('se actualiza sola pasado un minuto, sin cargador', async () => {
    vi.useFakeTimers();
    try {
      const { wrapper } = await montar();
      vi.mocked(espaciosService.listar).mockClear();

      await vi.advanceTimersByTimeAsync(61_000);

      expect(espaciosService.listar).toHaveBeenCalledTimes(1);
      expect(wrapper.find('[role="status"]').exists()).toBe(false);
      expect(filas(wrapper)).toHaveLength(3);
    } finally {
      vi.useRealTimers();
    }
  });

  it('«Volver a Configuración» está en la cabecera, igual que en las demás configuraciones', async () => {
    const { wrapper } = await montar();

    expect(wrapper.get('.page-header').text()).toContain('Volver a Configuración');
  });

  describe('avisos de éxito y de error', () => {
    const avisos = (pinia: Parameters<typeof useNotificacionesStore>[0]) =>
      useNotificacionesStore(pinia).cola.map((a) => [a.tipo, a.mensaje]);

    it('al agregar un espacio avisa que se agregó', async () => {
      const { wrapper, pinia } = await montar();
      vi.mocked(espaciosService.crear).mockResolvedValue(espacio('e4', 'Auditorio'));

      await boton(wrapper, 'Agregar espacio').trigger('click');
      await wrapper.get('#espacio-nombre').setValue('Auditorio');
      await wrapper.get('#espacio-capacidad').setValue('150');
      const combos = wrapper.findAll('[role="combobox"]');
      await combos[combos.length - 1]!.trigger('click');
      await wrapper.findAll('[role="option"]')[0]!.trigger('click');
      await wrapper.get('form').trigger('submit');
      await flushPromises();

      expect(avisos(pinia)).toEqual([['exito', 'Espacio «Auditorio» agregado.']]);
    });

    it('al editar un espacio avisa que se actualizó', async () => {
      const { wrapper, pinia } = await montar();
      vi.mocked(espaciosService.modificar).mockResolvedValue(espacio('e2', 'Sala de música'));

      await botonDeFila(wrapper, 1, 'Editar').trigger('click');
      await wrapper.get('#espacio-capacidad').setValue('40');
      await wrapper.get('form').trigger('submit');
      await flushPromises();

      expect(avisos(pinia)).toEqual([['exito', 'Espacio «Sala de música» actualizado.']]);
    });

    it('al desactivar avisa que quedó desactivado', async () => {
      const { wrapper, pinia } = await montar();
      vi.spyOn(useConfirmacionStore(pinia), 'pedir').mockResolvedValue(true);
      vi.mocked(espaciosService.desactivar).mockResolvedValue(
        espacio('e2', 'Sala de música', { activo: false }),
      );

      await botonDeFila(wrapper, 1, 'Desactivar').trigger('click');
      await flushPromises();

      expect(avisos(pinia)).toEqual([['exito', '«Sala de música» desactivado.']]);
    });

    it('al reactivar avisa que quedó reactivado', async () => {
      const { wrapper, pinia } = await montar();
      vi.mocked(espaciosService.reactivar).mockResolvedValue(espacio('e3', 'Taller de arte'));

      await botonDeFila(wrapper, 2, 'Reactivar').trigger('click');
      await flushPromises();

      expect(avisos(pinia)).toEqual([['exito', '«Taller de arte» reactivado.']]);
    });

    it('si falla al desactivar o reactivar, lo avisa con un aviso de error y sin alerta fija', async () => {
      const { wrapper, pinia } = await montar();
      vi.spyOn(useConfirmacionStore(pinia), 'pedir').mockResolvedValue(true);
      vi.mocked(espaciosService.desactivar).mockRejectedValue(
        errorApi(500, 'X', 'No se pudo desactivar.'),
      );

      await botonDeFila(wrapper, 1, 'Desactivar').trigger('click');
      await flushPromises();

      expect(avisos(pinia).map(([tipo]) => tipo)).toEqual(['error']);
      expect(wrapper.find('.espacios__alerta').exists()).toBe(false);
    });

    it('un espacio en uso sigue abriendo su ventana y no dispara un aviso de error', async () => {
      const { wrapper, pinia } = await montar();
      vi.spyOn(useConfirmacionStore(pinia), 'pedir').mockResolvedValue(true);
      vi.mocked(espaciosService.desactivar).mockRejectedValue(
        errorApi(409, 'ESPACIO_EN_USO', 'En uso.', { secciones: [], clases: 3 }),
      );

      await botonDeFila(wrapper, 1, 'Desactivar').trigger('click');
      await flushPromises();

      expect(avisos(pinia)).toEqual([]);
    });
  });
});
