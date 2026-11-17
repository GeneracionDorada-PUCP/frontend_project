import { describe, expect, it } from 'vitest';

import {
  OPCIONES_FILTRO_ADMINISTRATIVO,
  OPCIONES_FILTRO_APODERADO,
  OPCIONES_FILTRO_DOCENTE,
} from '../opcionesFiltroEstado';

const etiquetas = (opciones: { etiqueta: string }[]): string[] => opciones.map((o) => o.etiqueta);

describe('opciones del filtro «Estado» por perfil', () => {
  const COMUNES = ['Todos', 'Activos', 'Pendientes', 'Bloqueados'];

  it('CA-68: docentes, apoderados y administrativos comparten las mismas opciones en el mismo orden', () => {
    for (const opciones of [
      OPCIONES_FILTRO_DOCENTE,
      OPCIONES_FILTRO_APODERADO,
      OPCIONES_FILTRO_ADMINISTRATIVO,
    ]) {
      expect(etiquetas(opciones).slice(0, 4)).toEqual(COMUNES);
    }
  });

  it('cada perfil suma al final lo que solo a él le corresponde (el apoderado no suma nada)', () => {
    expect(etiquetas(OPCIONES_FILTRO_DOCENTE)).toEqual([...COMUNES, 'Inactivos']);
    expect(etiquetas(OPCIONES_FILTRO_APODERADO)).toEqual(COMUNES);
    expect(etiquetas(OPCIONES_FILTRO_ADMINISTRATIVO)).toEqual([...COMUNES, 'Inactivos']);
  });

  it('los valores son los de los filtros de la tabla', () => {
    expect(OPCIONES_FILTRO_DOCENTE.map((o) => o.valor)).toEqual([
      'todos',
      'activos',
      'pendientes',
      'bloqueados',
      'inactivos',
    ]);
    expect(OPCIONES_FILTRO_APODERADO.map((o) => o.valor)).toEqual([
      'todos',
      'activos',
      'pendientes',
      'bloqueados',
    ]);
  });
});
