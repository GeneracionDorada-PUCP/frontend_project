import { describe, expect, it } from 'vitest';

import { rutasAsistenciaPrivadas } from '@/modules/asistencia/rutas';
import { rutasPlaceholder } from '@/modules/auth/rutas-placeholder';
import router from '@/router';
import type { MetaRuta } from '@/shared/router/tipos';

describe('rutasAsistenciaPrivadas', () => {
  const ruta = rutasAsistenciaPrivadas.find((r) => r.name === 'tutor-asistencia');

  it('declara tutor/asistencia solo para el rol Tutor, en el menú y en segundo lugar', () => {
    const meta = ruta?.meta as MetaRuta;

    expect(ruta?.path).toBe('tutor/asistencia');
    expect(meta.roles).toEqual(['Tutor']);
    expect(meta.titulo).toBe('Registro de asistencia');
    expect(meta.menu).toBe(true);
    expect(meta.orden).toBe(2);
    expect(meta.icono).toBeDefined();
  });

  it('el router la registra una sola vez y el relleno ya no la declara', () => {
    expect(router.getRoutes().filter((r) => r.name === 'tutor-asistencia')).toHaveLength(1);
    expect(rutasPlaceholder.some((r) => r.name === 'tutor-asistencia')).toBe(false);
  });

  it('declara tutor/asistencia/reporte solo para el rol Tutor, en el menú como «Reportes de asistencia»', () => {
    const reporte = rutasAsistenciaPrivadas.find((r) => r.name === 'tutor-asistencia-reporte');
    const meta = reporte?.meta as MetaRuta;

    expect(reporte?.path).toBe('tutor/asistencia/reporte');
    expect(meta.roles).toEqual(['Tutor']);
    expect(meta.titulo).toBe('Reportes de asistencia');
    expect(meta.menu).toBe(true);
    expect(meta.orden).toBe(3);
    expect(meta.icono).toBeDefined();
  });

  it('el router registra el reporte una sola vez y el relleno ya no lo declara', () => {
    expect(router.getRoutes().filter((r) => r.name === 'tutor-asistencia-reporte')).toHaveLength(1);
    expect(rutasPlaceholder.some((r) => r.name === 'tutor-reportes-asistencia')).toBe(false);
  });

  it('la asistencia del Director sigue como relleno', () => {
    expect(rutasPlaceholder.map((r) => r.name)).toContain('director-asistencia');
  });
});
