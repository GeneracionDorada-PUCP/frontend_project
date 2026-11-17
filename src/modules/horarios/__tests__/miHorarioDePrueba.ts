import type { VistaMiHorario } from '@/modules/horarios/types/MiHorario';

const FRANJAS = [
  { id: 'f1', orden: 1, horaInicio: '08:00', horaFin: '08:45' },
  { id: 'f2', orden: 2, horaInicio: '08:45', horaFin: '09:30' },
  { id: 'f3', orden: 3, horaInicio: '09:30', horaFin: '10:15' },
  { id: 'f4', orden: 4, horaInicio: '10:45', horaFin: '11:30' },
];

const VACIAS = {
  LUNES: { tipo: 'VACIA' },
  MARTES: { tipo: 'VACIA' },
  MIERCOLES: { tipo: 'VACIA' },
  JUEVES: { tipo: 'VACIA' },
  VIERNES: { tipo: 'VACIA' },
} as const;

/**
 * Semana de un docente: Matemática en 3.° A el lunes en las dos primeras franjas, y Álgebra en 3.° B
 * el martes en la tercera y la cuarta (la clase cruza el receso).
 */
export function vistaMiHorarioDePrueba(cambios: Partial<VistaMiHorario> = {}): VistaMiHorario {
  return {
    anioEscolarId: 'a26',
    anio: 2026,
    anios: [{ id: 'a26', anio: 2026, activo: 'ACTIVO' }],
    matriz: {
      filas: [
        {
          tipo: 'FRANJA',
          franja: FRANJAS[0]!,
          celdas: {
            ...VACIAS,
            LUNES: { tipo: 'INICIO', componenteId: 'c1', seccionId: 's1', alto: 2 },
          },
        },
        {
          tipo: 'FRANJA',
          franja: FRANJAS[1]!,
          celdas: {
            ...VACIAS,
            LUNES: { tipo: 'CONTINUACION', componenteId: 'c1', seccionId: 's1' },
          },
        },
        {
          tipo: 'FRANJA',
          franja: FRANJAS[2]!,
          celdas: {
            ...VACIAS,
            MARTES: { tipo: 'INICIO', componenteId: 'c2', seccionId: 's2', alto: 2 },
          },
        },
        {
          tipo: 'RECESO',
          despuesDeHora: 3,
          horaInicio: '10:15',
          horaFin: '10:45',
          duracionMin: 30,
        },
        {
          tipo: 'FRANJA',
          franja: FRANJAS[3]!,
          celdas: {
            ...VACIAS,
            MARTES: { tipo: 'CONTINUACION', componenteId: 'c2', seccionId: 's2' },
          },
        },
      ],
    },
    cursos: [
      { componenteId: 'c1', nombre: 'Matemática' },
      { componenteId: 'c2', nombre: 'Álgebra' },
    ],
    secciones: [
      { id: 's1', nombre: 'A', gradoNombre: '3.° de secundaria' },
      { id: 's2', nombre: 'B', gradoNombre: '3.° de secundaria' },
    ],
    fechaUltimaAprobacion: '2026-11-12T15:00:00.000Z',
    cambioReciente: false,
    docenteActivo: true,
    mensaje: null,
    ...cambios,
  };
}
