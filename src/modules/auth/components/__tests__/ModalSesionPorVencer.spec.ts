import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { defineComponent, h } from 'vue';
import { createMemoryHistory, createRouter } from 'vue-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import ModalSesionPorVencer from '@/modules/auth/components/ModalSesionPorVencer.vue';
import { authService } from '@/modules/auth/services/authService';
import { useAuthStore } from '@/modules/auth/stores/authStore';
import type { Usuario } from '@/modules/auth/types/Auth';
import { crearToken } from '@/modules/auth/utils/__tests__/crearToken';
import { useNotificacionesStore } from '@/shared/stores/useNotificacionesStore';

vi.mock('@/modules/auth/services/authService');

const AHORA = new Date('2026-10-30T10:00:00Z');
const seg = (fecha: Date) => Math.floor(fecha.getTime() / 1000);
const VIDA = 1800;
// El aviso sale a los 180 s del vencimiento: 10 % de la vida del token.
const AVISO = 180;

const Vacio = defineComponent({ render: () => h('div') });

/** Token que vence dentro de `restante` segundos, con `ext` extensiones ya usadas. */
function tokenQueVenceEn(restante: number, ext = 0): string {
  const expiraEn = seg(AHORA) + restante;
  return crearToken({ iat: expiraEn - VIDA, exp: expiraEn, ext });
}

async function montar(restante: number, ext = 0) {
  const store = useAuthStore();
  store.token = tokenQueVenceEn(restante, ext);
  store.usuario = { id: 'cta-1', roles: ['Tutor'] } as unknown as Usuario;
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/login', name: 'login', component: Vacio },
      { path: '/tutor/asistencia', name: 'tutor-asistencia', component: Vacio },
    ],
  });
  await router.push('/tutor/asistencia');
  const vista = mount(ModalSesionPorVencer, {
    global: { plugins: [router] },
    attachTo: document.body,
  });
  await flushPromises();
  return { vista, store, router };
}

function boton(texto: string): HTMLButtonElement | undefined {
  return [...document.body.querySelectorAll('button')].find((b) => b.textContent?.trim() === texto);
}

function textoDelModal(): string {
  return document.body.querySelector('[role="alertdialog"], [role="dialog"]')?.textContent ?? '';
}

describe('ModalSesionPorVencer', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'] });
    vi.setSystemTime(AHORA);
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    document.body.innerHTML = '';
  });

  it('con tiempo de sobra no muestra nada', async () => {
    await montar(AVISO + 60);

    expect(textoDelModal()).toBe('');
  });

  it('cuando queda el tiempo de aviso ofrece extender la sesión, con la cuenta regresiva', async () => {
    await montar(AVISO - 1);

    expect(textoDelModal()).toContain('Su sesión está por vencer');
    expect(textoDelModal()).toContain('2:59');
    expect(boton('Extender sesión')).toBeDefined();
    expect(boton('Cerrar sesión')).toBeDefined();
  });

  it('la cuenta regresiva baja cada segundo y el aviso aparece al llegar al tiempo de aviso', async () => {
    await montar(AVISO + 2);
    expect(textoDelModal()).toBe('');

    await vi.advanceTimersByTimeAsync(2000);
    expect(textoDelModal()).toContain('Su sesión está por vencer');
    expect(textoDelModal()).toContain('3:00');

    await vi.advanceTimersByTimeAsync(5000);
    expect(textoDelModal()).toContain('2:55');
  });

  it('el tiempo de aviso depende de la duración del token: con 1 minuto avisa 10 segundos antes', async () => {
    const store = useAuthStore();
    const expiraEn = seg(AHORA) + 11;
    store.token = crearToken({ iat: expiraEn - 60, exp: expiraEn, ext: 0 });
    store.usuario = { id: 'cta-1', roles: [] } as unknown as Usuario;
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: '/', component: Vacio }],
    });
    mount(ModalSesionPorVencer, { global: { plugins: [router] }, attachTo: document.body });
    await flushPromises();
    expect(textoDelModal()).toBe('');

    await vi.advanceTimersByTimeAsync(1000);

    expect(textoDelModal()).toContain('Su sesión está por vencer');
  });

  it('«Extender sesión» pide el token nuevo, lo guarda, cierra el aviso y avisa con un mensaje', async () => {
    vi.mocked(authService.extenderSesion).mockResolvedValue({
      access_token: tokenQueVenceEn(VIDA, 1),
    });
    const { store } = await montar(AVISO - 1);

    boton('Extender sesión')?.click();
    await flushPromises();

    expect(authService.extenderSesion).toHaveBeenCalledOnce();
    expect(store.token).toBe(tokenQueVenceEn(VIDA, 1));
    expect(textoDelModal()).toBe('');
    expect(useNotificacionesStore().cola.map((n) => [n.tipo, n.mensaje])).toEqual([
      ['exito', 'Sesión extendida'],
    ]);
  });

  it('si no se puede extender, muestra el motivo y el aviso sigue abierto', async () => {
    vi.mocked(authService.extenderSesion).mockRejectedValue(new Error('fallo'));
    await montar(AVISO - 1);

    boton('Extender sesión')?.click();
    await flushPromises();

    expect(textoDelModal()).toContain('Su sesión está por vencer');
    expect(document.body.querySelector('[role="alert"]')).not.toBeNull();
  });

  it('la segunda vez ya no ofrece extender: pide iniciar sesión de nuevo', async () => {
    await montar(AVISO - 1, 1);

    expect(textoDelModal()).toContain('Su sesión llegó al límite');
    expect(boton('Extender sesión')).toBeUndefined();
    expect(boton('Iniciar sesión de nuevo')).toBeDefined();
  });

  it('«Iniciar sesión de nuevo» cierra la sesión y recarga en el login', async () => {
    const asignar = vi.fn<(url: string) => void>();
    vi.stubGlobal('location', { assign: asignar });
    vi.mocked(authService.logout).mockResolvedValue();
    await montar(AVISO - 1, 1);

    boton('Iniciar sesión de nuevo')?.click();
    await flushPromises();

    expect(authService.logout).toHaveBeenCalledOnce();
    expect(asignar).toHaveBeenCalledExactlyOnceWith('/login');
  });

  it('«Cerrar sesión» cierra la sesión y recarga en el login', async () => {
    const asignar = vi.fn<(url: string) => void>();
    vi.stubGlobal('location', { assign: asignar });
    vi.mocked(authService.logout).mockResolvedValue();
    await montar(AVISO - 1);

    boton('Cerrar sesión')?.click();
    await flushPromises();

    expect(asignar).toHaveBeenCalledExactlyOnceWith('/login');
  });

  it('si nadie responde y el token vence, recarga en el login con el aviso de sesión vencida', async () => {
    const asignar = vi.fn<(url: string) => void>();
    vi.stubGlobal('location', { assign: asignar });
    await montar(3);

    await vi.advanceTimersByTimeAsync(4000);

    expect(asignar).toHaveBeenCalledExactlyOnceWith(
      '/login?motivo=sesion-expirada&redirigir=/tutor/asistencia',
    );
  });

  it('sin sesión (sin token) no muestra nada ni hace nada', async () => {
    const asignar = vi.fn<(url: string) => void>();
    vi.stubGlobal('location', { assign: asignar });
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: '/', component: Vacio }],
    });
    mount(ModalSesionPorVencer, { global: { plugins: [router] }, attachTo: document.body });

    await vi.advanceTimersByTimeAsync(5000);

    expect(textoDelModal()).toBe('');
    expect(asignar).not.toHaveBeenCalled();
  });
});
