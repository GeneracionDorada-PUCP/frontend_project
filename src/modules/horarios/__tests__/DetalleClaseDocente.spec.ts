import { mount } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';

import DetalleClaseDocente from '@/modules/horarios/components/DetalleClaseDocente.vue';

const FRANJAS = [
  { id: 'f3', orden: 3, horaInicio: '09:30', horaFin: '10:15' },
  { id: 'f4', orden: 4, horaInicio: '10:45', horaFin: '11:30' },
];

const montados: ReturnType<typeof mount>[] = [];

// El panel se dibuja en el body (Teleport), por eso se consulta `document`.
function montar(props: Record<string, unknown> = {}) {
  const wrapper = mount(DetalleClaseDocente, {
    props: {
      modelValue: true,
      curso: 'Álgebra',
      seccion: '3.° de secundaria · B',
      dia: 'MARTES',
      franjas: FRANJAS,
      ...props,
    },
    attachTo: document.body,
  });
  montados.push(wrapper);
  return wrapper;
}

function panel(): HTMLElement | null {
  return document.body.querySelector<HTMLElement>('[role="dialog"]');
}

afterEach(() => {
  montados.splice(0).forEach((w) => w.unmount());
  document.body.innerHTML = '';
  document.body.style.overflow = '';
});

describe('DetalleClaseDocente', () => {
  it('muestra el curso como título y el día con el horario completo como subtítulo', () => {
    montar();

    expect(panel()?.querySelector('h2')?.textContent).toBe('Álgebra');
    expect(panel()?.querySelector('.drawer__subtitulo')?.textContent).toContain(
      'Martes 09:30 – 11:30',
    );
  });

  it('destaca el horario con su duración sin contar el receso', () => {
    montar();

    const caja = panel()?.querySelector('.detalle__horario')?.textContent ?? '';
    expect(caja).toContain('09:30 – 11:30');
    expect(caja).toContain('Duración: 90 minutos (2 horas)');
    expect(caja).toContain('Martes');
  });

  it('una clase de una hora dice «1 hora»', () => {
    montar({ franjas: [FRANJAS[0]] });

    expect(panel()?.textContent).toContain('45 minutos (1 hora)');
  });

  it('muestra la sección y el aula en su propio bloque', () => {
    montar();

    const bloque = panel()?.querySelector('.detalle__seccion')?.textContent ?? '';
    expect(bloque).toContain('Sección y aula');
    expect(bloque).toContain('3.° de secundaria · B');
  });

  it('lista cada bloque de la clase con su número de hora y su horario', () => {
    montar();

    const bloques = Array.from(panel()?.querySelectorAll('.detalle__bloque') ?? []).map((bloque) =>
      Array.from(bloque.querySelectorAll('span'))
        .map((parte) => parte.textContent?.trim())
        .join(' '),
    );
    expect(bloques).toEqual(['Hora 3 09:30 – 10:15', 'Hora 4 10:45 – 11:30']);
  });

  it('avisa del receso entre dos bloques que no son seguidos, con su duración', () => {
    montar();

    const recesos = Array.from(panel()?.querySelectorAll('.detalle__receso') ?? []);
    expect(recesos).toHaveLength(1);
    expect(recesos[0]?.textContent).toContain('Receso 10:15 – 10:45 (30 minutos)');
  });

  it('con bloques seguidos no muestra ningún receso', () => {
    montar({
      franjas: [
        { id: 'f1', orden: 1, horaInicio: '08:00', horaFin: '08:45' },
        { id: 'f2', orden: 2, horaInicio: '08:45', horaFin: '09:30' },
      ],
    });

    expect(panel()?.querySelectorAll('.detalle__receso')).toHaveLength(0);
    expect(panel()?.querySelectorAll('.detalle__bloque')).toHaveLength(2);
  });

  it('es de solo lectura: solo tiene botones para cerrar, la X y «Cerrar» al pie', () => {
    montar();

    const botones = Array.from(panel()?.querySelectorAll('button') ?? []);
    expect(botones.map((b) => b.getAttribute('aria-label') ?? b.textContent?.trim())).toEqual([
      'Cerrar panel',
      'Cerrar',
    ]);
  });

  it('el botón gris «Cerrar» del pie cierra el panel y avisa, como en el armado', async () => {
    const wrapper = montar();

    const cerrar = Array.from(
      panel()?.querySelectorAll<HTMLButtonElement>('.drawer__pie button') ?? [],
    );
    expect(cerrar).toHaveLength(1);
    expect(cerrar[0]?.textContent?.trim()).toBe('Cerrar');
    expect(cerrar[0]?.className).toContain('base-boton--cancelar');
    cerrar[0]?.click();
    await wrapper.vm.$nextTick();

    expect(wrapper.emitted('update:modelValue')?.[0]).toEqual([false]);
    expect(wrapper.emitted('cerrar')).toHaveLength(1);
  });

  it('al pulsar Escape se cierra y avisa', async () => {
    const wrapper = montar();

    panel()?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await wrapper.vm.$nextTick();

    expect(wrapper.emitted('update:modelValue')?.[0]).toEqual([false]);
    expect(wrapper.emitted('cerrar')).toHaveLength(1);
  });

  it('con el botón de cerrar también se cierra', async () => {
    const wrapper = montar();

    document.body.querySelector<HTMLButtonElement>('.drawer__cerrar')?.click();
    await wrapper.vm.$nextTick();

    expect(wrapper.emitted('cerrar')).toHaveLength(1);
  });
});

describe('DetalleClaseDocente: aula', () => {
  it('muestra el aula de la clase y de dónde viene', () => {
    montar({ aula: { nombre: 'Laboratorio de Ciencias', origen: 'PROPIA' } });

    const bloque = panel()?.querySelector('.detalle__seccion')?.textContent ?? '';
    expect(bloque).toContain('Laboratorio de Ciencias');
    expect(bloque).toContain('Espacio propio de la clase');
  });

  it('con el aula base lo dice', () => {
    montar({ aula: { nombre: 'Aula 101', origen: 'AULA_BASE' } });

    expect(panel()?.querySelector('.detalle__seccion')?.textContent).toContain(
      'Aula base de la sección',
    );
  });

  it('sin aula no inventa una', () => {
    montar();

    expect(panel()?.querySelector('.detalle__seccion')?.textContent).not.toContain('Aula base');
  });
});
