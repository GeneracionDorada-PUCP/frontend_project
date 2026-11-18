import { describe, expect, it } from 'vitest';

import { rutasHorariosPrivadas } from '@/modules/horarios/rutas';
import type { MetaRuta } from '@/shared/router/tipos';

describe('rutasHorariosPrivadas', () => {
  it('al armar el horario de una sección el menú sigue resaltando «Horarios»', () => {
    const ruta = rutasHorariosPrivadas.find((r) => r.name === 'admin-horario-seccion');
    const meta = ruta?.meta as MetaRuta;

    expect(meta.menu).not.toBe(true);
    expect(meta.menuActivo).toBe('admin-horarios');
  });
});
