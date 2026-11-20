import { http } from '@/shared/api/http';
import type { DatosEspacio, Espacio } from '../types/Espacio';

/**
 * Servicio de los espacios (aulas y salas). Los errores no se capturan aquí: los maneja quien llama con
 * `useErrorApi`.
 */
export const espaciosService = {
  /** Lista todos los espacios; los filtros de estado y tipo se aplican en el navegador. */
  async listar(): Promise<Espacio[]> {
    const { data } = await http.get<Espacio[]>('/espacios');
    return data;
  },

  async crear(datos: DatosEspacio): Promise<Espacio> {
    const { data } = await http.post<Espacio>('/espacios', datos);
    return data;
  },

  async modificar(id: string, datos: DatosEspacio): Promise<Espacio> {
    const { data } = await http.patch<Espacio>(`/espacios/${id}`, datos);
    return data;
  },

  async desactivar(id: string): Promise<Espacio> {
    const { data } = await http.patch<Espacio>(`/espacios/${id}/desactivar`);
    return data;
  },

  async reactivar(id: string): Promise<Espacio> {
    const { data } = await http.patch<Espacio>(`/espacios/${id}/reactivar`);
    return data;
  },
};
