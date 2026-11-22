import { http } from '@/shared/api/http';
import type { AnioPromocion, SeccionPromocion, SituacionAcademica } from '../types/Promocion';

async function anios() { return (await http.get<AnioPromocion[]>('/promocion-academica/anios')).data; }
async function secciones(anioEscolarId: string) { return (await http.get<SeccionPromocion[]>('/promocion-academica/secciones', { params: { anioEscolarId } })).data; }
async function listar(anioEscolarId: string, seccionGradoAnioId?: string, busqueda?: string) {
  return (await http.get<SituacionAcademica[]>('/promocion-academica', { params: { anioEscolarId, seccionGradoAnioId, busqueda } })).data;
}
async function consultar(matriculaId: string) {
  return (await http.get<SituacionAcademica>(`/promocion-academica/matriculas/${matriculaId}`)).data;
}
async function calcular(matriculaId: string) {
  return (await http.post<SituacionAcademica>(`/promocion-academica/matriculas/${matriculaId}/calcular`)).data;
}
async function decidir(matriculaId: string, decision?: 'PROMOVIDO' | 'NO_PROMOVIDO' | 'AUTOMATICO') {
  return (await http.post<SituacionAcademica>(`/promocion-academica/matriculas/${matriculaId}/decidir`, { decision })).data;
}
export const promocionService = { anios, secciones, listar, consultar, calcular, decidir };
