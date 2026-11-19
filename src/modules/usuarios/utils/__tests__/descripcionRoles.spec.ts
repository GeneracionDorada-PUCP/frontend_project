import { describe, expect, it } from 'vitest';

import { DESCRIPCION_DE_ROL } from '../descripcionRoles';

/**
 * Lo que dice cada rol debe coincidir con lo que su menú permite hacer: el Director configura la institución y
 * supervisa lo académico; el Administrador gestiona usuarios, matrículas, pagos y el armado de horarios; el Docente
 * dicta y califica, y la asistencia de su sección es del rol Tutor.
 */
describe('DESCRIPCION_DE_ROL', () => {
  it('el Director configura la institución y supervisa lo académico y la asistencia', () => {
    const texto = DESCRIPCION_DE_ROL.Director;

    expect(texto).toContain('configura');
    expect(texto).toContain('estructura escolar');
    expect(texto).toContain('Solo puede haber uno activo');
  });

  it('el Administrador no configura ni gestiona la estructura escolar: gestiona usuarios, matrículas, pagos y horarios', () => {
    const texto = DESCRIPCION_DE_ROL.Administrador;

    expect(texto).not.toContain('configuración');
    expect(texto).not.toContain('estructura escolar');
    expect(texto).toContain('usuarios');
    expect(texto).toContain('matrículas');
    expect(texto).toContain('pagos');
    expect(texto).toContain('horarios');
  });

  it('el Docente no promete asistencia: esa es del rol Tutor', () => {
    const texto = DESCRIPCION_DE_ROL.Docente;

    expect(texto).not.toContain('asistencia');
    expect(texto).toContain('cursos');
    expect(texto).toContain('califica');
  });

  it('el Apoderado ve a sus hijos y consulta pensiones', () => {
    expect(DESCRIPCION_DE_ROL.Apoderado).toBe('Ve a sus hijos matriculados y consulta pensiones.');
  });
});
