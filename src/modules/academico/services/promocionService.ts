import { http } from '@/shared/api/http';
import type { AnioPromocion, SeccionPromocion, SituacionAcademica } from '../types/Promocion';

async function anios() { return (await http.get<AnioPromocion[]>('/promocion-academica/anios')).data; }
async function secciones(anioEscolarId: string) { return (await http.get<SeccionPromocion[]>('/promocion-academica/secciones', { params: { anioEscolarId } })).data; }
async function listar(anioEscolarId: string, seccionGradoAnioId?: string, busqueda?: string) {
  return (await http.get<SituacionAcademica[]>('/promocion-academica', { params: { anioEscolarId, seccionGradoAnioId, busqueda } })).data;
}
export const promocionService = { anios, secciones, listar };
