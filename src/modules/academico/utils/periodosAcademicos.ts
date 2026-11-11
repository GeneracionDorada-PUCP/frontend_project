import type { PeriodoAcademicoConfiguracion } from '@/modules/academico/types/PeriodosAcademicos';

export type ModalidadPeriodo = 'BIMESTRE' | 'TRIMESTRE' | 'SEMESTRE';

export function cantidadPeriodos(modalidad: ModalidadPeriodo): number {
  return { BIMESTRE: 4, TRIMESTRE: 3, SEMESTRE: 2 }[modalidad];
}

export function crearPeriodosSugeridos(
  fechaInicio: string,
  fechaFin: string,
  modalidad: ModalidadPeriodo,
): PeriodoAcademicoConfiguracion[] {
  const inicioAnio = new Date(`${fechaInicio.slice(0, 10)}T00:00:00`);
  const finAnio = new Date(`${fechaFin.slice(0, 10)}T00:00:00`);
  const cantidad = cantidadPeriodos(modalidad);
  const dias = Math.floor((finAnio.getTime() - inicioAnio.getTime()) / 86400000) + 1;
  const descanso = 7;
  const duracion = Math.floor((dias - descanso * (cantidad - 1)) / cantidad);
  let cursor = new Date(inicioAnio);
  return Array.from({ length: cantidad }, (_, indice) => {
    const inicio = new Date(cursor);
    const fin =
      indice === cantidad - 1
        ? new Date(finAnio)
        : new Date(inicio.getTime() + (duracion - 1) * 86400000);
    cursor = new Date(fin.getTime() + (descanso + 1) * 86400000);
    const dateString = (date: Date) =>
      `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
    return { orden: indice + 1, fechaInicio: dateString(inicio), fechaFin: dateString(fin) };
  });
}

export function formatearFechaPeriodo(value: string): string {
  const [year, month, day] = value.slice(0, 10).split('-');
  return `${day}/${month}/${year}`;
}
