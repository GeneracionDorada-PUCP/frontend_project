import { describe, expect, it } from 'vitest';

import { obtenerMetaRuta } from '@/shared/router/tipos';

import { rutasUsuariosPrivadas } from '../rutas';

describe('rutas de usuarios', () => {
  it('CA-21: «Registrar persona» es solo para Administrador, no ocupa menú y resalta Personal administrativo', () => {
    const ruta = rutasUsuariosPrivadas.find(
      (r) => r.name === 'admin-personal-administrativo-nuevo',
    );

    expect(ruta?.path).toBe('admin/personal-administrativo/nuevo');
    const meta = obtenerMetaRuta({ meta: ruta?.meta ?? {} });
    expect(meta.roles).toEqual(['Administrador']);
    expect(meta.menu).toBeUndefined();
    expect(meta.titulo).toBe('Registrar persona');
    expect(meta.menuActivo).toBe('admin-personal-administrativo');
  });

  it('«Editar persona» es solo para Administrador, no ocupa menú y recibe tipo e id', () => {
    const ruta = rutasUsuariosPrivadas.find(
      (r) => r.name === 'admin-personal-administrativo-editar',
    );

    expect(ruta?.path).toBe('admin/personal-administrativo/editar/:tipo/:id');
    const meta = obtenerMetaRuta({ meta: ruta?.meta ?? {} });
    expect(meta.roles).toEqual(['Administrador']);
    expect(meta.menu).toBeUndefined();
    expect(meta.menuActivo).toBe('admin-personal-administrativo');
  });
});
