import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { defineComponent, h } from 'vue';
import { createMemoryHistory, createRouter } from 'vue-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { obtenerMiHorario } from '@/modules/horarios/services/miHorarioService';
import BaseSelect from '@/shared/components/forms/BaseSelect.vue';

import MiHorarioView from '../views/MiHorarioView.vue';
import { vistaMiHorarioDePrueba } from './miHorarioDePrueba';

vi.mock('@/modules/horarios/services/miHorarioService', () => ({
  obtenerMiHorario: vi.fn<(anioEscolarId?: string) => Promise<unknown>>(),
}));

const Vacio = defineComponent({ render: () => h('div') });
const montados: ReturnType<typeof mount>[] = [];

async function montar() {
  const pinia = createPinia();
  setActivePinia(pinia);
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/inicio', name: 'inicio', component: Vacio }],
  });
  const wrapper = mount(MiHorarioView, {
    global: { plugins: [pinia, router] },
    attachTo: document.body,
  });
  montados.push(wrapper);
  await flushPromises();
  return wrapper;
}

function dialogo(): HTMLElement | null {
  return document.body.querySelector<HTMLElement>('[role="dialog"]');
}

describe('MiHorarioView', () => {
  beforeEach(() => {
    vi.mocked(obtenerMiHorario).mockReset();
    vi.mocked(obtenerMiHorario).mockResolvedValue(vistaMiHorarioDePrueba());
  });

  afterEach(() => {
    montados.splice(0).forEach((w) => w.unmount());
    document.body.innerHTML = '';
    document.body.style.overflow = '';
  });

  it('muestra una carga mientras la semana llega', async () => {
    vi.mocked(obtenerMiHorario).mockReturnValue(new Promise(() => undefined));
    const pinia = createPinia();
    setActivePinia(pinia);
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: '/inicio', name: 'inicio', component: Vacio }],
    });
    const wrapper = mount(MiHorarioView, { global: { plugins: [pinia, router] } });
    montados.push(wrapper);
    await flushPromises();

    expect(wrapper.find('.base-loader').exists()).toBe(true);
    expect(wrapper.find('.grilla').exists()).toBe(false);
  });

  it('muestra la matriz con cada clase: el curso y, debajo, la sección', async () => {
    const wrapper = await montar();

    // Álgebra cruza el receso y la grilla la dibuja en dos partes, una antes y otra después.
    const clases = wrapper.findAll('.grilla__clase');
    expect(clases).toHaveLength(3);
    expect(clases[0]?.text()).toContain('Matemática');
    expect(clases[0]?.text()).toContain('3.° de secundaria · A');
    expect(clases[1]?.text()).toContain('Álgebra');
    expect(clases[1]?.text()).toContain('3.° de secundaria · B');
    expect(wrapper.find('h1').text()).toBe('Mi horario');
  });

  it('con un cambio reciente muestra el aviso informativo con la fecha, sin decir quién aprobó', async () => {
    vi.mocked(obtenerMiHorario).mockResolvedValue(vistaMiHorarioDePrueba({ cambioReciente: true }));

    const wrapper = await montar();

    const aviso = wrapper.find('.base-alerta--info');
    expect(aviso.text()).toContain('Se actualizó su horario el 12 de noviembre de 2026');
    expect(aviso.text()).toContain('Revise sus clases de la semana');
    expect(aviso.text()).not.toMatch(/aprobó|aprobado por/i);
  });

  it('CA-74: con el perfil de docente inactivo avisa qué limita y deja ver el horario completo', async () => {
    vi.mocked(obtenerMiHorario).mockResolvedValue(vistaMiHorarioDePrueba({ docenteActivo: false }));

    const wrapper = await montar();

    const aviso = wrapper.find('.base-alerta--advertencia');
    expect(aviso.exists()).toBe(true);
    expect(aviso.text()).toContain('Su perfil de docente está inactivo');
    expect(aviso.text()).toContain('Puede ver su horario');
    expect(aviso.text()).toContain('calificaciones');
    expect(aviso.text()).toContain('asistencia');
    expect(wrapper.findAll('.grilla__clase')).toHaveLength(3);
  });

  it('CA-74: con el perfil activo no muestra el aviso de inactivo', async () => {
    const wrapper = await montar();

    expect(wrapper.text()).not.toContain('perfil de docente está inactivo');
  });

  it('sin cambio reciente no muestra ningún aviso', async () => {
    const wrapper = await montar();

    expect(wrapper.find('.base-alerta').exists()).toBe(false);
  });

  it('al pulsar una clase abre el panel con su detalle y sin acciones de edición', async () => {
    const wrapper = await montar();

    await wrapper.findAll('.grilla__clase')[0]!.trigger('click');

    const texto = dialogo()?.textContent ?? '';
    expect(texto).toContain('Matemática');
    expect(texto).toContain('3.° de secundaria · A');
    expect(texto).toContain('Lunes');
    expect(texto).toContain('08:00 – 09:30');
    expect(texto).toContain('90 minutos (2 horas)');
    const botones = Array.from(dialogo()?.querySelectorAll('button') ?? []);
    // Solo los dos botones para cerrar (la X y «Cerrar»): ninguna acción de edición.
    expect(botones.map((b) => b.getAttribute('aria-label') ?? b.textContent?.trim())).toEqual([
      'Cerrar panel',
      'Cerrar',
    ]);
  });

  it('una clase que cruza el receso muestra el horario completo, de la primera a la última franja', async () => {
    const wrapper = await montar();

    await wrapper.findAll('.grilla__clase')[1]!.trigger('click');

    expect(dialogo()?.textContent).toContain('09:30 – 11:30');
  });

  it('las dos partes de una clase partida por el receso abren el mismo detalle', async () => {
    const wrapper = await montar();

    await wrapper.findAll('.grilla__clase')[2]!.trigger('click');

    expect(dialogo()?.textContent).toContain('Álgebra');
    expect(dialogo()?.textContent).toContain('09:30 – 11:30');
  });

  it('el panel se cierra con Escape', async () => {
    const wrapper = await montar();
    await wrapper.findAll('.grilla__clase')[0]!.trigger('click');

    dialogo()?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await flushPromises();

    expect(dialogo()).toBeNull();
  });

  it('pulsar una franja libre no abre nada', async () => {
    const wrapper = await montar();

    await wrapper.find('.grilla__libre').trigger('click');

    expect(dialogo()).toBeNull();
  });

  it('sin clases aprobadas muestra el estado vacío con el mensaje del servidor', async () => {
    vi.mocked(obtenerMiHorario).mockResolvedValue(
      vistaMiHorarioDePrueba({
        matriz: null,
        anioEscolarId: null,
        anio: null,
        anios: [],
        mensaje: 'Aún no tiene clases con horario aprobado',
      }),
    );

    const wrapper = await montar();

    expect(wrapper.text()).toContain('Aún no tiene clases con horario aprobado');
    expect(wrapper.find('.grilla').exists()).toBe(false);
  });

  it('el selector de año no aparece si solo hay un año', async () => {
    const wrapper = await montar();

    expect(wrapper.findComponent(BaseSelect).exists()).toBe(false);
  });

  it('con más de un año muestra el selector y al cambiarlo vuelve a cargar con ese año', async () => {
    vi.mocked(obtenerMiHorario).mockResolvedValue(
      vistaMiHorarioDePrueba({
        anios: [
          { id: 'a26', anio: 2026, activo: 'ACTIVO' },
          { id: 'a25', anio: 2025, activo: 'CERRADO' },
        ],
      }),
    );
    const wrapper = await montar();

    wrapper.findComponent(BaseSelect).vm.$emit('update:modelValue', 'a25');
    await flushPromises();

    expect(obtenerMiHorario).toHaveBeenLastCalledWith('a25');
  });

  it('si la carga falla muestra el error y «Reintentar» vuelve a pedir la semana', async () => {
    vi.mocked(obtenerMiHorario).mockRejectedValueOnce(new Error('sin conexión'));
    const wrapper = await montar();

    expect(wrapper.find('.base-alerta--error').exists()).toBe(true);
    const reintentar = wrapper.findAll('button').find((b) => b.text() === 'Reintentar');
    await reintentar!.trigger('click');
    await flushPromises();

    expect(obtenerMiHorario).toHaveBeenCalledTimes(2);
    expect(wrapper.find('.grilla').exists()).toBe(true);
  });
});
