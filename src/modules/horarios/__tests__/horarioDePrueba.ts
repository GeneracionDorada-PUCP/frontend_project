import type {
  CeldaMatriz,
  CeldasPorDia,
  DiaSemana,
  FilaMatriz,
  Franja,
  VistaHorario,
} from '@/modules/horarios/types/Horario';

const VACIA: CeldaMatriz = { tipo: 'VACIA' };

export function franjaDePrueba(orden: number, horaInicio: string, horaFin: string): Franja {
  return { id: `f${orden}`, orden, horaInicio, horaFin };
}

export function filaDePrueba(
  franja: Franja,
  porDia: Partial<Record<DiaSemana, CeldaMatriz>> = {},
): FilaMatriz {
  const celdas: CeldasPorDia = {
    LUNES: VACIA,
    MARTES: VACIA,
    MIERCOLES: VACIA,
    JUEVES: VACIA,
    VIERNES: VACIA,
    ...porDia,
  };
  return { tipo: 'FRANJA', franja, celdas };
}

export const recesoDePrueba: FilaMatriz = {
  tipo: 'RECESO',
  despuesDeHora: 2,
  horaInicio: '09:30',
  horaFin: '09:50',
  duracionMin: 20,
};

/**
 * Horario de una sección con tres horas y un receso. Matemática (4 h, docente d1) ya tiene dos
 * horas seguidas el lunes; Comunicación (2 h) no tiene clases y Arte (sin horas definidas) tampoco.
 */
export function vistaDePrueba(parcial: Partial<VistaHorario> = {}): VistaHorario {
  return {
    seccion: {
      id: 'sec1',
      nombre: 'A',
      gradoId: 'g1',
      gradoNombre: '1.° de Secundaria',
      anioEscolarId: 'a1',
      estadoAnio: 'POR_ABRIR',
      aforo: 30,
    },
    existe: true,
    estado: 'BORRADOR',
    aprobadoPorId: null,
    fechaAprobacion: null,
    matriz: {
      filas: [
        filaDePrueba(franjaDePrueba(1, '08:00', '08:45'), {
          LUNES: { tipo: 'INICIO', componenteId: 'mate', docenteId: 'd1', alto: 2 },
        }),
        filaDePrueba(franjaDePrueba(2, '08:45', '09:30'), {
          LUNES: { tipo: 'CONTINUACION', componenteId: 'mate', docenteId: 'd1' },
        }),
        recesoDePrueba,
        filaDePrueba(franjaDePrueba(3, '09:50', '10:35')),
      ],
    },
    cursos: [
      {
        componenteId: 'mate',
        nombre: 'Matemática',
        horasRequeridas: 4,
        horasAsignadas: 2,
        docenteId: 'd1',
        estado: 'INCOMPLETO',
      },
      {
        componenteId: 'com',
        nombre: 'Comunicación',
        horasRequeridas: 2,
        horasAsignadas: 0,
        docenteId: null,
        estado: 'INCOMPLETO',
      },
      {
        componenteId: 'arte',
        nombre: 'Arte',
        horasRequeridas: null,
        horasAsignadas: 0,
        docenteId: null,
        estado: 'SIN_HORAS_DEFINIDAS',
      },
    ],
    docentes: [{ id: 'd1', nombre: 'Rosa Quispe' }],
    advertencias: [],
    completo: false,
    ...parcial,
  };
}
