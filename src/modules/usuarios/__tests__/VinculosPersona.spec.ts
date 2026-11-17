import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import VinculosPersona from '../components/VinculosPersona.vue';
import { usuariosService } from '../services/usuariosService';
import {
  vinculosDeApoderados,
  vinculosDeEstudiantes,
  type ErrorVinculo,
  type TipoVinculo,
  type Vinculo,
} from '../utils/vinculos';

vi.mock('../services/usuariosService', () => ({
  usuariosService: {
    buscarApoderados: vi.fn<(q: string) => Promise<unknown>>(),
    buscarEstudiantes: vi.fn<(q: string) => Promise<unknown>>(),
  },
}));

interface Montaje {
  wrapper: VueWrapper;
  lista: () => Vinculo[];
}

/** Monta el componente con un estado propio que se actualiza como lo haría el `v-model` del padre. */
function montar(
  tipo: TipoVinculo,
  inicial: Vinculo[] = [],
  errores: ErrorVinculo[] = [],
  mostrarErrores = false,
  teniaEstudiantes = false,
): Montaje {
  let actual = inicial;
  const wrapper = mount(VinculosPersona, {
    props: {
      tipo,
      errores,
      mostrarErrores,
      teniaEstudiantes,
      vinculos: actual,
      'onUpdate:vinculos': async (valor: Vinculo[]) => {
        actual = valor;
        await wrapper.setProps({ vinculos: valor });
      },
    },
  });
  return { wrapper, lista: () => actual };
}

function boton(wrapper: VueWrapper, texto: string) {
  return wrapper.findAll('button').find((b) => b.text() === texto)!;
}

describe('VinculosPersona', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('CA-27: el primer apoderado agregado queda como principal y el segundo no', async () => {
    const { wrapper, lista } = montar('apoderados');

    await boton(wrapper, 'Agregar apoderado').trigger('click');
    await boton(wrapper, 'Agregar apoderado').trigger('click');

    expect(lista().map((v) => v.principal)).toEqual([true, false]);
    expect(wrapper.text()).toContain('Apoderado 1');
    expect(wrapper.text()).toContain('Apoderado 2');
  });

  it('CA-28: los estudiantes agregados no quedan como principal', async () => {
    const { wrapper, lista } = montar('estudiantes');

    await boton(wrapper, 'Agregar estudiante').trigger('click');

    expect(lista().map((v) => v.principal)).toEqual([false]);
  });

  it('CA-27: elegir otro apoderado como principal deja uno solo marcado', async () => {
    const { wrapper, lista } = montar('apoderados');
    await boton(wrapper, 'Agregar apoderado').trigger('click');
    await boton(wrapper, 'Agregar apoderado').trigger('click');

    await wrapper.findAll('input[type="radio"]')[1]!.setValue(true);

    expect(lista().map((v) => v.principal)).toEqual([false, true]);
  });

  it('CA-27: quitar al principal hace principal al primero que queda', async () => {
    const { wrapper, lista } = montar('apoderados');
    await boton(wrapper, 'Agregar apoderado').trigger('click');
    await boton(wrapper, 'Agregar apoderado').trigger('click');

    await boton(wrapper, 'Quitar').trigger('click');

    expect(lista()).toHaveLength(1);
    expect(lista()[0]!.principal).toBe(true);
  });

  it('CA-32: escribir en la búsqueda consulta tras una espera, lista los resultados y elegir uno lo muestra', async () => {
    vi.useFakeTimers();
    vi.mocked(usuariosService.buscarApoderados).mockResolvedValue([
      {
        apoderadoId: 'apo-1',
        nombreCompleto: 'Marta Quispe Rojas',
        dni: '40123456',
        cantidadEstudiantes: 2,
      },
    ]);
    const { wrapper, lista } = montar('apoderados');
    await boton(wrapper, 'Agregar apoderado').trigger('click');

    await wrapper.get('input[type="text"]').setValue('marta');
    expect(usuariosService.buscarApoderados).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(400);
    await flushPromises();

    expect(usuariosService.buscarApoderados).toHaveBeenCalledWith('marta');
    expect(wrapper.text()).toContain('Marta Quispe Rojas');
    expect(wrapper.text()).toContain('DNI 40123456 · 2 estudiantes a cargo');

    await wrapper.get('.resultado').trigger('click');

    expect(lista()[0]).toMatchObject({
      existenteId: 'apo-1',
      resumen: { nombre: 'Marta Quispe Rojas' },
    });
    expect(wrapper.text()).toContain('Cambiar');
  });

  it('CA-32: una búsqueda sin resultados lo dice', async () => {
    vi.useFakeTimers();
    vi.mocked(usuariosService.buscarEstudiantes).mockResolvedValue([]);
    const { wrapper } = montar('estudiantes');
    await boton(wrapper, 'Agregar estudiante').trigger('click');

    await wrapper.get('input[type="text"]').setValue('zzzz');
    await vi.advanceTimersByTimeAsync(400);
    await flushPromises();

    expect(wrapper.text()).toContain('No se encontró a nadie con ese dato.');
  });

  it('CA-26: el modo Nuevo de un apoderado pide correo de acceso y avisa que se creará su cuenta', async () => {
    const { wrapper, lista } = montar('apoderados');
    await boton(wrapper, 'Agregar apoderado').trigger('click');

    await boton(wrapper, 'Nuevo').trigger('click');

    expect(lista()[0]!.modo).toBe('NUEVO');
    expect(wrapper.text()).toContain('Correo de acceso (será su usuario)');
    expect(wrapper.text()).toContain('Se creará su cuenta de acceso');
  });

  it('CA-28: el modo Nuevo de un estudiante pide género y correo de contacto, y avisa que no tiene cuenta', async () => {
    const { wrapper } = montar('estudiantes');
    await boton(wrapper, 'Agregar estudiante').trigger('click');

    await boton(wrapper, 'Nuevo').trigger('click');

    expect(wrapper.text()).toContain('Género');
    expect(wrapper.text()).toContain('Correo de contacto (opcional)');
    expect(wrapper.text()).toContain('Un estudiante no tiene cuenta de acceso');
  });

  it('CA-28: un estudiante existente ofrece la casilla «Marcar como apoderado principal»', async () => {
    const { wrapper, lista } = montar('estudiantes');
    await boton(wrapper, 'Agregar estudiante').trigger('click');

    await wrapper.get('input[type="checkbox"]').setValue(true);

    expect(lista()[0]!.principal).toBe(true);
    expect(wrapper.text()).toContain('Si lo marca, el principal actual pasa a no principal.');
  });

  it('CA-25: muestra los problemas de la lista y de cada campo solo cuando se pide', async () => {
    const errores: ErrorVinculo[] = [
      { indice: -1, campo: 'lista', mensaje: 'Elija quién es el apoderado principal.' },
      { indice: 0, campo: 'existente', mensaje: 'Busque y elija al apoderado.' },
    ];
    const oculto = montar('apoderados', [], errores, false);
    await boton(oculto.wrapper, 'Agregar apoderado').trigger('click');
    expect(oculto.wrapper.text()).not.toContain('Elija quién es el apoderado principal.');

    const visible = montar('apoderados', [], errores, true);
    await boton(visible.wrapper, 'Agregar apoderado').trigger('click');
    expect(visible.wrapper.text()).toContain('Elija quién es el apoderado principal.');
    expect(visible.wrapper.text()).toContain('Busque y elija al apoderado.');
  });

  describe('vínculos ya guardados (editar)', () => {
    const apoderado = (
      id: string,
      extra: Partial<Parameters<typeof vinculosDeApoderados>[0][number]> = {},
    ) => ({
      apoderadoId: id,
      personaId: `per-${id}`,
      nombreCompleto: `Apoderado ${id}`,
      dni: '40123456',
      parentesco: 'MADRE' as const,
      esPrincipal: false,
      cantidadEstudiantes: 2,
      ...extra,
    });
    const estudiante = (
      id: string,
      extra: Partial<Parameters<typeof vinculosDeEstudiantes>[0][number]> = {},
    ) => ({
      estudianteId: id,
      nombreCompleto: `Estudiante ${id}`,
      dni: '71234567',
      gradoActual: null,
      parentesco: 'MADRE' as const,
      esPrincipal: false,
      otrosApoderados: 1,
      apoderadoPrincipal: 'Otro',
      ...extra,
    });

    it('V1: un apoderado guardado se muestra elegido, sin cambiar de modo ni de persona', () => {
      const { wrapper } = montar(
        'apoderados',
        vinculosDeApoderados([apoderado('a', { esPrincipal: true })]),
      );

      expect(wrapper.text()).toContain('Apoderado a');
      expect(wrapper.text()).not.toContain('Existente');
      expect(wrapper.text()).not.toContain('Cambiar');
    });

    it('V3: el único apoderado de un estudiante no se puede quitar y dice por qué', async () => {
      const { wrapper, lista } = montar(
        'apoderados',
        vinculosDeApoderados([apoderado('a', { esPrincipal: true })]),
      );

      const quitar = boton(wrapper, 'Quitar');
      expect(quitar.attributes('disabled')).toBeDefined();
      expect(wrapper.text()).toContain(
        'Es el único apoderado de este estudiante: agregue otro antes de quitarlo.',
      );
      await quitar.trigger('click');
      expect(lista()).toHaveLength(1);
    });

    it('V3: agregar otro apoderado habilita quitar al que tiene más estudiantes', async () => {
      const { wrapper, lista } = montar(
        'apoderados',
        vinculosDeApoderados([apoderado('a', { esPrincipal: true })]),
      );

      await boton(wrapper, 'Agregar apoderado').trigger('click');
      expect(boton(wrapper, 'Quitar').attributes('disabled')).toBeUndefined();

      await wrapper
        .findAll('button')
        .filter((b) => b.text() === 'Quitar')[0]!
        .trigger('click');
      expect(lista()).toHaveLength(1);
    });

    it('V3: no se quita a un apoderado que se quedaría sin estudiantes', () => {
      const { wrapper } = montar(
        'apoderados',
        vinculosDeApoderados([
          apoderado('a', { esPrincipal: true }),
          apoderado('b', { cantidadEstudiantes: 1 }),
        ]),
      );

      const quitar = wrapper.findAll('button').filter((b) => b.text() === 'Quitar');
      expect(quitar[0]!.attributes('disabled')).toBeUndefined();
      expect(quitar[1]!.attributes('disabled')).toBeDefined();
      expect(wrapper.text()).toContain('lo dejaría sin estudiantes a cargo');
    });

    it('V4: no se quita a un estudiante donde es el principal y hay otros apoderados, y su casilla queda fija', () => {
      const { wrapper } = montar(
        'estudiantes',
        vinculosDeEstudiantes([estudiante('e1', { esPrincipal: true }), estudiante('e2')]),
        [],
        false,
        true,
      );

      const quitar = wrapper.findAll('button').filter((b) => b.text() === 'Quitar');
      expect(quitar[0]!.attributes('disabled')).toBeDefined();
      expect(quitar[1]!.attributes('disabled')).toBeUndefined();
      expect(wrapper.text()).toContain(
        'cambie el principal desde la ficha del estudiante antes de quitarlo',
      );
      const casillas = wrapper.findAll('input[type="checkbox"]');
      expect(wrapper.text()).toContain('Es el apoderado principal');
      expect((casillas[0]!.element as HTMLInputElement).disabled).toBe(true);
      expect((casillas[0]!.element as HTMLInputElement).checked).toBe(true);
      expect((casillas[1]!.element as HTMLInputElement).disabled).toBe(false);
    });

    it('V3: un apoderado con estudiantes no puede quedarse sin el último; sin ellos sí puede quitar uno recién agregado', async () => {
      const con = montar('estudiantes', vinculosDeEstudiantes([estudiante('e1')]), [], false, true);
      expect(boton(con.wrapper, 'Quitar').attributes('disabled')).toBeDefined();
      expect(con.wrapper.text()).toContain(
        'Un apoderado con estudiantes a cargo debe conservar al menos uno.',
      );

      const sin = montar('estudiantes', [], [], false, false);
      await boton(sin.wrapper, 'Agregar estudiante').trigger('click');
      expect(boton(sin.wrapper, 'Quitar').attributes('disabled')).toBeUndefined();
    });

    it('V2: quitar a un estudiante que no es principal lo saca de la lista', async () => {
      const { wrapper, lista } = montar(
        'estudiantes',
        vinculosDeEstudiantes([estudiante('e1', { esPrincipal: true }), estudiante('e2')]),
        [],
        false,
        true,
      );

      await wrapper
        .findAll('button')
        .filter((b) => b.text() === 'Quitar')[1]!
        .trigger('click');

      expect(lista().map((v) => v.existenteId)).toEqual(['e1']);
    });
  });
});
