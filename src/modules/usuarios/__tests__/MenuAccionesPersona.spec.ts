import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import MenuAccionesPersona from '../components/MenuAccionesPersona.vue';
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

const ACCIONES = [
  { clave: 'editar', etiqueta: 'Editar datos' },
  { clave: 'cursos', etiqueta: 'Asignar cursos' },
  { clave: 'roles', etiqueta: 'Gestionar roles' },
];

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

function montar(props: { mostrarBloqueo?: boolean } = {}): VueWrapper {
  return mount(MenuAccionesPersona, {
    props: { personaId: 'p1', nombre: 'Ana Quispe', acciones: ACCIONES, ...props },
    attachTo: document.body,
    global: { stubs: { teleport: true } },
  });
}

async function abrir(wrapper: VueWrapper): Promise<void> {
  await wrapper.get('button[aria-haspopup="menu"]').trigger('click');
  await flushPromises();
}

function opcion(wrapper: VueWrapper, texto: string): ReturnType<VueWrapper['find']> {
  return wrapper.findAll('[role="menuitem"]').find((o) => o.text().includes(texto))!;
}

describe('MenuAccionesPersona', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    document.body.innerHTML = '';
    confirmar.mockReset();
    toast.exito.mockReset();
    toast.error.mockReset();
    vi.mocked(usuariosService.obtenerBloqueo).mockReset().mockResolvedValue(vista());
    vi.mocked(usuariosService.bloquearUsuario).mockReset();
    vi.mocked(usuariosService.desbloquearUsuario).mockReset();
  });

  it('el botón se identifica con el nombre de la persona y el menú empieza cerrado', () => {
    const wrapper = montar();

    const boton = wrapper.get('button[aria-haspopup="menu"]');
    expect(boton.attributes('aria-label')).toBe('Más acciones de Ana Quispe');
    expect(boton.attributes('aria-expanded')).toBe('false');
    expect(wrapper.find('[role="menu"]').exists()).toBe(false);
  });

  it('el menú se dibuja fuera de la tabla, en el body, para no quedar recortado por ella', async () => {
    const wrapper = montar();

    await abrir(wrapper);

    expect(wrapper.get('teleport-stub').attributes('to')).toBe('body');
    expect(wrapper.get('teleport-stub').find('[role="menu"]').exists()).toBe(true);
    wrapper.unmount();
  });

  describe('posición según el espacio disponible', () => {
    /** Mide el botón en `top` y el menú de 220 × 200 px; la ventana de jsdom es de 1024 × 768. */
    function medir(topDelBoton: number): void {
      vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (
        this: Element,
      ) {
        const esMenu = this.getAttribute('role') === 'menu';
        const rect = esMenu
          ? { top: 0, bottom: 200, left: 0, right: 220, width: 220, height: 200 }
          : {
              top: topDelBoton,
              bottom: topDelBoton + 36,
              left: 900,
              right: 936,
              width: 36,
              height: 36,
            };
        return { ...rect, x: rect.left, y: rect.top, toJSON: () => rect } as DOMRect;
      });
    }

    it('se abre hacia abajo cuando hay espacio', async () => {
      medir(100);
      const wrapper = montar();

      await abrir(wrapper);

      expect(wrapper.get('[role="menu"]').attributes('style')).toContain('top: 140px');
      expect(wrapper.get('[role="menu"]').attributes('style')).toContain('left: 716px');
      wrapper.unmount();
      vi.restoreAllMocks();
    });

    it('se abre hacia arriba cuando el botón está al pie de la pantalla', async () => {
      medir(700);
      const wrapper = montar();

      await abrir(wrapper);

      expect(wrapper.get('[role="menu"]').attributes('style')).toContain('top: 496px');
      wrapper.unmount();
      vi.restoreAllMocks();
    });
  });

  it('abre con clic, muestra los atajos recibidos y cierra con Escape', async () => {
    const wrapper = montar();

    await abrir(wrapper);

    expect(wrapper.get('button[aria-haspopup="menu"]').attributes('aria-expanded')).toBe('true');
    const etiquetas = wrapper.findAll('[role="menuitem"]').map((o) => o.text());
    expect(etiquetas).toEqual(
      expect.arrayContaining(['Editar datos', 'Asignar cursos', 'Gestionar roles']),
    );

    await wrapper.get('[role="menu"]').trigger('keydown', { key: 'Escape' });

    expect(wrapper.find('[role="menu"]').exists()).toBe(false);
    wrapper.unmount();
  });

  it('cierra al hacer clic fuera del menú', async () => {
    const wrapper = montar();
    await abrir(wrapper);

    document.body.click();
    await flushPromises();

    expect(wrapper.find('[role="menu"]').exists()).toBe(false);
    wrapper.unmount();
  });

  it('elegir un atajo emite su clave y cierra el menú', async () => {
    const wrapper = montar();
    await abrir(wrapper);

    await opcion(wrapper, 'Gestionar roles').trigger('click');

    expect(wrapper.emitted('accion')).toEqual([['roles']]);
    expect(wrapper.find('[role="menu"]').exists()).toBe(false);
    wrapper.unmount();
  });

  it('mientras consulta el bloqueo muestra «Verificando…» deshabilitado y luego lo reemplaza por la opción', async () => {
    let responder: (valor: VistaBloqueo) => void = () => undefined;
    vi.mocked(usuariosService.obtenerBloqueo).mockReturnValue(
      new Promise<VistaBloqueo>((r) => (responder = r)),
    );
    const wrapper = montar();

    await wrapper.get('button[aria-haspopup="menu"]').trigger('click');
    await flushPromises();

    const verificando = opcion(wrapper, 'Verificando');
    expect(verificando.attributes('disabled')).toBeDefined();
    expect(verificando.attributes('aria-busy')).toBe('true');
    expect(wrapper.text()).not.toContain('Bloquear usuario');

    responder(vista());
    await flushPromises();

    expect(wrapper.text()).not.toContain('Verificando');
    expect(opcion(wrapper, 'Bloquear usuario').exists()).toBe(true);
    wrapper.unmount();
  });

  it('con mostrarBloqueo en falso no muestra «Verificando…»', async () => {
    const wrapper = montar({ mostrarBloqueo: false });

    await abrir(wrapper);

    expect(wrapper.text()).not.toContain('Verificando');
    wrapper.unmount();
  });

  it('CA-77: una acción marcada «alFinal» va tras el separador, antes del bloqueo', async () => {
    const wrapper = mount(MenuAccionesPersona, {
      props: {
        personaId: 'p1',
        nombre: 'Ana Quispe',
        acciones: [...ACCIONES, { clave: 'activo', etiqueta: 'Inactivar docente', alFinal: true }],
      },
      attachTo: document.body,
      global: { stubs: { teleport: true } },
    });

    await abrir(wrapper);

    expect(wrapper.findAll('[role="menuitem"]').map((o) => o.text())).toEqual([
      'Editar datos',
      'Asignar cursos',
      'Gestionar roles',
      'Inactivar docente',
      'Bloquear usuario',
    ]);
    const items = wrapper.get('[role="menu"]').element.children;
    const posicionSeparador = [...items].findIndex((e) => e.getAttribute('role') === 'separator');
    expect(posicionSeparador).toBe(3);
    await wrapper
      .findAll('[role="menuitem"]')
      .find((o) => o.text() === 'Inactivar docente')!
      .trigger('click');
    expect(wrapper.emitted('accion')).toEqual([['activo']]);
    wrapper.unmount();
  });

  it('CA-60: con cuenta activa ofrece Bloquear usuario tras un separador', async () => {
    const wrapper = montar();
    await abrir(wrapper);

    expect(usuariosService.obtenerBloqueo).toHaveBeenCalledWith('p1');
    expect(wrapper.find('[role="separator"]').exists()).toBe(true);
    expect(opcion(wrapper, 'Bloquear usuario').exists()).toBe(true);
    wrapper.unmount();
  });

  it('con la cuenta bloqueada ofrece Desbloquear usuario', async () => {
    vi.mocked(usuariosService.obtenerBloqueo).mockResolvedValue(
      vista({ accion: 'DESBLOQUEAR', estadoCuenta: 'BLOQUEADA' }),
    );
    const wrapper = montar();
    await abrir(wrapper);

    expect(opcion(wrapper, 'Desbloquear usuario').exists()).toBe(true);
    wrapper.unmount();
  });

  it('CA-63: una persona sin cuenta no ofrece bloqueo pero conserva los atajos', async () => {
    vi.mocked(usuariosService.obtenerBloqueo).mockResolvedValue(
      vista({
        tieneCuenta: false,
        estadoCuenta: null,
        accion: null,
        permitido: false,
        motivo: 'SIN_CUENTA',
      }),
    );
    const wrapper = montar();
    await abrir(wrapper);

    expect(wrapper.text()).not.toContain('Bloquear usuario');
    expect(opcion(wrapper, 'Editar datos').exists()).toBe(true);
    wrapper.unmount();
  });

  it('con mostrarBloqueo en falso no consulta ni ofrece el bloqueo', async () => {
    const wrapper = montar({ mostrarBloqueo: false });
    await abrir(wrapper);

    expect(usuariosService.obtenerBloqueo).not.toHaveBeenCalled();
    expect(wrapper.text()).not.toContain('Bloquear usuario');
    wrapper.unmount();
  });

  it('CA-67: la propia cuenta queda deshabilitada y se explica por qué', async () => {
    vi.mocked(usuariosService.obtenerBloqueo).mockResolvedValue(
      vista({ permitido: false, motivo: 'CUENTA_PROPIA' }),
    );
    const wrapper = montar();
    await abrir(wrapper);

    const bloquear = opcion(wrapper, 'Bloquear usuario');
    expect(bloquear.attributes('disabled')).toBeDefined();
    expect(wrapper.text()).toContain('No puede bloquear su propia cuenta.');
    wrapper.unmount();
  });

  it('CA-65 y CA-69: confirmar el bloqueo lo ejecuta, cierra el menú y emite bloqueoCambiado', async () => {
    confirmar.mockResolvedValue(true);
    vi.mocked(usuariosService.bloquearUsuario).mockResolvedValue({
      estadoCuenta: 'BLOQUEADA',
      advertencias: [],
    });
    const wrapper = montar();
    await abrir(wrapper);

    await opcion(wrapper, 'Bloquear usuario').trigger('click');
    await flushPromises();

    expect(confirmar).toHaveBeenCalledWith(
      expect.objectContaining({ titulo: '¿Bloquear a Ana Quispe?' }),
    );
    expect(usuariosService.bloquearUsuario).toHaveBeenCalledWith('p1');
    expect(wrapper.emitted('bloqueoCambiado')).toHaveLength(1);
    expect(wrapper.find('[role="menu"]').exists()).toBe(false);
    wrapper.unmount();
  });

  it('cancelar la confirmación no bloquea ni emite bloqueoCambiado', async () => {
    confirmar.mockResolvedValue(false);
    const wrapper = montar();
    await abrir(wrapper);

    await opcion(wrapper, 'Bloquear usuario').trigger('click');
    await flushPromises();

    expect(usuariosService.bloquearUsuario).not.toHaveBeenCalled();
    expect(wrapper.emitted('bloqueoCambiado')).toBeUndefined();
    wrapper.unmount();
  });

  it('CA-70: si el servidor rechaza no emite bloqueoCambiado', async () => {
    confirmar.mockResolvedValue(true);
    vi.mocked(usuariosService.bloquearUsuario).mockRejectedValue(new Error('rechazo'));
    const wrapper = montar();
    await abrir(wrapper);

    await opcion(wrapper, 'Bloquear usuario').trigger('click');
    await flushPromises();

    expect(toast.error).toHaveBeenCalled();
    expect(wrapper.emitted('bloqueoCambiado')).toBeUndefined();
    wrapper.unmount();
  });
});
