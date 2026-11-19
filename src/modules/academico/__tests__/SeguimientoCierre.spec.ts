import { describe, expect, it } from 'vitest';
import { clasificarDetalle, pendienteCurso, textoLegible } from '../utils/seguimientoCierre';
import type { FilaCierreGeneral } from '../types/CierreGeneral';

const curso: FilaCierreGeneral = {
  asignacionCursoId: 'curso', curso: 'Educación Física', grado: '5.º', seccion: 'A', docente: 'Docente 2',
  configuracion: 'CONFIGURADA', estadoFinalizacion: 'EN_PROCESO', bloquea: true,
  motivo: 'El docente aún no finaliza el curso', observaciones: [], detalleBloqueos: [],
};
const detalle = (estado: string, conHojas = false) => ({
  matriculaId: 'matricula', estudiante: 'hijo1Apoderado', competenciaId: 'competencia', competencia: 'Motricidad',
  estado, entregables: conHojas ? [{ id: 'hoja', titulo: 'Evaluación motriz' }] : [],
});

describe('Presentación de preparación del cierre', () => {
  it('un curso sin detalles pero EN_PROCESO requiere acción del docente, no implica errores', () => {
    expect(pendienteCurso(curso)).toBe('El docente debe finalizar su curso');
    expect(curso.detalleBloqueos).toHaveLength(0);
  });
  it('distingue notas pendientes de una consolidación oficial pendiente', () => {
    expect(clasificarDetalle(detalle('PENDIENTE', true), curso, false))
      .toEqual({ informativo: false, motivo: 'Notas de entregables pendientes' });
    expect(clasificarDetalle(detalle('PENDIENTE'), curso, false).motivo).toBe('Resultado oficial por revisar');
  });
  it('la cobertura sin instrumento en B1 es informativa, no se convierte en exigencia anual', () => {
    expect(clasificarDetalle(detalle('SIN_ENTREGABLE_EVALUABLE'), curso, false).informativo).toBe(true);
    expect(clasificarDetalle(detalle('SIN_ENTREGABLE_EVALUABLE'), curso, true).informativo).toBe(false);
  });
  it('NO_TRABAJADA no se presenta como una nota faltante', () => {
    expect(clasificarDetalle(detalle('NO_TRABAJADA'), curso, false).informativo).toBe(true);
  });
  it('la exoneración válida no exige nota y la no verificable requiere revisión', () => {
    expect(clasificarDetalle(detalle('EXONERADO_SIN_NOTA'), curso, false).informativo).toBe(true);
    expect(clasificarDetalle(detalle('NO_VERIFICABLE'), curso, false).informativo).toBe(false);
  });
  it('un curso finalizado sin bloqueo no añade impedimentos', () => {
    expect(pendienteCurso({ ...curso, estadoFinalizacion: 'FINALIZADO', bloquea: false }))
      .toBe('Sin bloqueos reportados');
  });
  it('oculta UUID incrustados en mensajes', () => {
    expect(textoLegible('Matrícula 11111111-1111-4111-8111-111111111111 pendiente'))
      .toBe('Matrícula referencia interna pendiente');
  });
});
