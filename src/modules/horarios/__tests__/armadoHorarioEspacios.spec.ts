import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { armadoHorariosService } from '@/modules/horarios/services/armadoHorariosService';
import { useArmadoHorarioStore } from '@/modules/horarios/stores/armadoHorarioStore';
import type { VistaEspacios } from '@/modules/horarios/types/Horario';

import { filaDePrueba, franjaDePrueba, vistaDePrueba } from './horarioDePrueba';

vi.mock('@/modules/estructura-escolar/services/estructuraEscolarService');
vi.mock('@/modules/horarios/services/armadoHorariosService');

const AULA = { id: 'base', nombre: 'Aula 101', origen: 'AULA_BASE' as const };

/** Horario con una clase de matemática el lunes (2 h) y otra de comunicación el martes (1 h). */
function vistaConClases(aulaBase: { id: string; nombre: string; capacidad: number } | null) {
  const base = vistaDePrueba();
  return vistaDePrueba({
    seccion: { ...base.seccion, aulaBase },
    matriz: {
      filas: [
        filaDePrueba(franjaDePrueba(1, '08:00', '08:45'), {
          LUNES: { tipo: 'INICIO', componenteId: 'mate', docenteId: 'd1', alto: 2, espacio: AULA },
          MARTES: { tipo: 'INICIO', componenteId: 'com', docenteId: 'd1', alto: 1 },
        }),
        filaDePrueba(franjaDePrueba(2, '08:45', '09:30'), {
          LUNES: { tipo: 'CONTINUACION', componenteId: 'mate', docenteId: 'd1', espacio: AULA },
        }),
      ],
    },
  });
}

async function abrir(vista = vistaConClases({ id: 'base', nombre: 'Aula 101', capacidad: 35 })) {
  vi.mocked(armadoHorariosService.obtener).mockResolvedValue(vista);
  const store = useArmadoHorarioStore();
  await store.abrirHorario('sec1');
  return store;
}

describe('armadoHorarioStore: espacios', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.resetAllMocks();
  });

  it('cambiarEspacioClase envía el día, las franjas y el espacio, y se queda con el horario devuelto', async () => {
    const store = await abrir();
    const actualizado = vistaConClases({ id: 'base', nombre: 'Aula 101', capacidad: 35 });
    vi.mocked(armadoHorariosService.cambiarEspacioClase).mockResolvedValue(actualizado);

    await store.cambiarEspacioClase('LUNES', ['f1', 'f2'], 'lab');

    expect(armadoHorariosService.cambiarEspacioClase).toHaveBeenCalledWith('sec1', {
      dia: 'LUNES',
      franjaIds: ['f1', 'f2'],
      espacioId: 'lab',
    });
    expect(store.vista).toEqual(actualizado);
  });

  it('consultarEspacios pide los espacios de la sección abierta', async () => {
    const store = await abrir();
    const respuesta: VistaEspacios = {
      aulaBase: null,
      aulaBaseOcupada: null,
      disponibles: [],
      noDisponibles: [],
    };
    vi.mocked(armadoHorariosService.consultarEspacios).mockResolvedValue(respuesta);

    const resultado = await store.consultarEspacios({ dia: 'LUNES', franjaIds: ['f1'] });

    expect(armadoHorariosService.consultarEspacios).toHaveBeenCalledWith('sec1', {
      dia: 'LUNES',
      franjaIds: ['f1'],
    });
    expect(resultado).toBe(respuesta);
  });

  it('aulaBase expone el aula base de la sección y sinAulaBase indica cuando no tiene', async () => {
    const conAula = await abrir();
    expect(conAula.aulaBase).toEqual({ id: 'base', nombre: 'Aula 101', capacidad: 35 });
    expect(conAula.sinAulaBase).toBe(false);

    setActivePinia(createPinia());
    const sinAula = await abrir(vistaConClases(null));
    expect(sinAula.aulaBase).toBeNull();
    expect(sinAula.sinAulaBase).toBe(true);
  });

  it('clasesSinAula lista las clases que no tienen espacio propio ni aula base, con su curso', async () => {
    const store = await abrir(vistaConClases(null));

    expect(store.clasesSinAula).toEqual([
      { componenteId: 'com', dia: 'MARTES', franjaIds: ['f1'] },
    ]);
  });
});
