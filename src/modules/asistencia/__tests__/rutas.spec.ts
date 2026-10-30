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

  it('los reportes del Tutor y la asistencia del Director siguen como relleno', () => {
    const nombres = rutasPlaceholder.map((r) => r.name);

    expect(nombres).toContain('tutor-reportes-asistencia');
    expect(nombres).toContain('director-asistencia');
  });
});
