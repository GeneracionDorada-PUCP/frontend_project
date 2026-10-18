import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

import BaseBadgeEstado from '../BaseBadgeEstado.vue';
import { ESTADOS, type EstadoBadge } from '../estados';

describe('BaseBadgeEstado', () => {
  it('muestra el texto del estado', () => {
    const badge = mount(BaseBadgeEstado, { props: { estado: 'activo' } });

    expect(badge.text()).toBe('Activo');
  });

  it.each([
    ['activo', 'exito'],
    ['pagado', 'exito'],
    ['presente', 'exito'],
    ['pendiente', 'advertencia'],
    ['tardanza', 'advertencia'],
    ['moroso', 'error'],
    ['falta', 'error'],
    ['justificado', 'info'],
    ['inactivo', 'neutro'],
    ['retirado', 'neutro'],
  ] as [EstadoBadge, string][])('el estado %s usa el tono %s', (estado, tono) => {
    const badge = mount(BaseBadgeEstado, { props: { estado } });

    expect(badge.classes()).toContain(`base-badge-estado--${tono}`);
  });

  it('permite cambiar el texto sin cambiar el tono', () => {
    const badge = mount(BaseBadgeEstado, { props: { estado: 'pendiente', etiqueta: 'Borrador' } });

    expect(badge.text()).toBe('Borrador');
    expect(badge.classes()).toContain('base-badge-estado--advertencia');
  });

  it('todos los estados tienen un texto visible', () => {
    for (const definicion of Object.values(ESTADOS)) {
      expect(definicion.etiqueta.length).toBeGreaterThan(0);
    }
  });
});
