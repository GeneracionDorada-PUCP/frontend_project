import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import BotonBloqueoUsuario from '../components/BotonBloqueoUsuario.vue';
import { usuariosService } from '../services/usuariosService';
import type { VistaBloqueo } from '../types/usuarios';

const confirmar = vi.hoisted(() => vi.fn<(opciones: unknown) => Promise<boolean>>());
const toast = vi.hoisted(() => ({
  exito: vi.fn<(m: string) => void>(),
  error: vi.fn<(m: string) => void>(),
}));

vi.mock('@/shared/composables/useConfirmar', () => ({ useConfirmar: () => confirmar }));
vi.mock('@/shared/composables/useToast', () => ({ useToast: () => toast }));
vi.mock('../services/usuariosService', () => ({
  usuariosService: {
    obtenerBloqueo: vi.fn<(id: string) => Promise<unknown>>(),
    bloquearUsuario: vi.fn<(id: string) => Promise<unknown>>(),
    desbloquearUsuario: vi.fn<(id: string) => Promise<unknown>>(),
  },
}));

function vista(sobrescribir: Partial<VistaBloqueo> = {}): VistaBloqueo {
  return {
    tieneCuenta: true,
    estadoCuenta: 'ACTIVA',
    accion: 'BLOQUEAR',
    permitido: true,
    motivo: null,
    avisaSinDirector: false,
    ...sobrescribir,
  };
}

async function montar(): Promise<VueWrapper> {
  const wrapper = mount(BotonBloqueoUsuario, { props: { personaId: 'p1', nombre: 'Ana Quispe' } });
  await flushPromises();
  return wrapper;
}

describe('BotonBloqueoUsuario', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    confirmar.mockReset();
    toast.exito.mockReset();
    toast.error.mockReset();
    vi.mocked(usuariosService.obtenerBloqueo).mockReset().mockResolvedValue(vista());
    vi.mocked(usuariosService.bloquearUsuario).mockReset();
    vi.mocked(usuariosService.desbloquearUsuario).mockReset();
  });

  it('mientras consulta la situación muestra un botón «Verificando…» cargando y deshabilitado', async () => {
    let responder: (valor: VistaBloqueo) => void = () => undefined;
    vi.mocked(usuariosService.obtenerBloqueo).mockReturnValue(
      new Promise<VistaBloqueo>((r) => (responder = r)),
    );

    const wrapper = mount(BotonBloqueoUsuario, {
      props: { personaId: 'p1', nombre: 'Ana Quispe' },
    });
    await flushPromises();

    const boton = wrapper.get('button');
    expect(boton.text()).toBe('Verificando…');
    expect(boton.attributes('disabled')).toBeDefined();
    expect(boton.attributes('aria-busy')).toBe('true');

    responder(vista());
    await flushPromises();

    expect(wrapper.get('button').text()).toBe('Bloquear usuario');
    expect(wrapper.get('button').attributes('aria-busy')).toBeUndefined();
  });

  it('CA-64: al montar consulta la situación y ofrece «Bloquear usuario»', async () => {
    const wrapper = await montar();

    expect(usuariosService.obtenerBloqueo).toHaveBeenCalledWith('p1');
    expect(wrapper.get('button').text()).toBe('Bloquear usuario');
    expect(wrapper.get('button').attributes('disabled')).toBeUndefined();
  });

  it('CA-64: con la cuenta bloqueada ofrece «Desbloquear usuario»', async () => {
    vi.mocked(usuariosService.obtenerBloqueo).mockResolvedValue(
      vista({ accion: 'DESBLOQUEAR', estadoCuenta: 'BLOQUEADA' }),
    );

    const wrapper = await montar();

    expect(wrapper.get('button').text()).toBe('Desbloquear usuario');
  });

  it('CA-63: sin cuenta no muestra nada', async () => {
    vi.mocked(usuariosService.obtenerBloqueo).mockResolvedValue(
      vista({
        tieneCuenta: false,
        estadoCuenta: null,
        accion: null,
        permitido: false,
        motivo: 'SIN_CUENTA',
      }),
    );

    const wrapper = await montar();

    expect(wrapper.find('button').exists()).toBe(false);
  });

  it('CA-67: el único administrador activo queda deshabilitado y se explica por qué', async () => {
    vi.mocked(usuariosService.obtenerBloqueo).mockResolvedValue(
      vista({ permitido: false, motivo: 'ULTIMO_ADMINISTRADOR' }),
    );

    const wrapper = await montar();

    expect(wrapper.get('button').attributes('disabled')).toBeDefined();
    expect(wrapper.text()).toContain('Es el único administrador activo: no se puede bloquear.');
  });

  it('CA-65 y CA-69: confirmar bloquea, emite bloqueoCambiado y vuelve a consultar la situación', async () => {
    confirmar.mockResolvedValue(true);
    vi.mocked(usuariosService.bloquearUsuario).mockResolvedValue({
      estadoCuenta: 'BLOQUEADA',
      advertencias: [],
    });
    const wrapper = await montar();
    vi.mocked(usuariosService.obtenerBloqueo).mockResolvedValue(
      vista({ accion: 'DESBLOQUEAR', estadoCuenta: 'BLOQUEADA' }),
    );

    await wrapper.get('button').trigger('click');
    await flushPromises();

    expect(confirmar).toHaveBeenCalledWith(
      expect.objectContaining({ titulo: '¿Bloquear a Ana Quispe?' }),
    );
    expect(usuariosService.bloquearUsuario).toHaveBeenCalledWith('p1');
    expect(wrapper.emitted('bloqueoCambiado')).toHaveLength(1);
    expect(wrapper.get('button').text()).toBe('Desbloquear usuario');
  });

  it('cancelar la confirmación no cambia nada', async () => {
    confirmar.mockResolvedValue(false);
    const wrapper = await montar();

    await wrapper.get('button').trigger('click');
    await flushPromises();

    expect(usuariosService.bloquearUsuario).not.toHaveBeenCalled();
    expect(wrapper.emitted('bloqueoCambiado')).toBeUndefined();
  });

  it('si cambia la persona vuelve a consultar su situación', async () => {
    const wrapper = await montar();

    await wrapper.setProps({ personaId: 'p2', nombre: 'Rosa Díaz' });
    await flushPromises();

    expect(usuariosService.obtenerBloqueo).toHaveBeenLastCalledWith('p2');
  });
});
