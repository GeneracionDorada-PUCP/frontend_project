import { createPinia, setActivePinia } from 'pinia';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { contratoPublicacion } from '../services/contratoPublicacion';
import { useEntregablesStore } from '../stores/entregablesStore';
import { instalarApiEntregablesPrueba } from './fixtures/entregablesHttp';
import type { EntregableApiDto } from '../types/EntregablesApi';

afterEach(() => vi.restoreAllMocks());

describe('Publicación con las capacidades reales del frontend', () => {
  it.each([false, true])(
    'envía publicación de padre=%s sin sustituir contratoPublicacion',
    async (esPadre) => {
      setActivePinia(createPinia());
      const api = instalarApiEntregablesPrueba();
      const nodo: EntregableApiDto = {
        id: 'raiz',
        entregablePadreId: null,
        competenciaId: null,
        titulo: 'Actividad',
        descripcion: 'Consigna',
        asignacionCursoId: 'asignacion-a',
        periodoAcademicoId: 'periodo-abierto',
        estado: 'BORRADOR',
        pesoComponente: 7,
        fechaLimite: null,
      };
      api.registros.push(nodo);
      if (esPadre) {
        api.registros.push({
          ...nodo,
          id: 'hijo',
          entregablePadreId: 'raiz',
          estado: 'HABILITADO',
        });
      }
      api.patch.mockImplementation(async (_url, payload) => {
        expect(payload).toEqual({ estado: 'HABILITADO' });
        nodo.estado = 'HABILITADO';
        return { data: structuredClone(nodo) };
      });
      const store = useEntregablesStore();
      await store.cargar('asignacion-a', 'periodo-abierto', 'ABIERTO');
      expect(contratoPublicacion).toMatchObject({ hojas: true, padres: true });
      expect(await store.publicar('raiz')).toBe(true);
      expect(api.patch).toHaveBeenCalledExactlyOnceWith('/entregable/raiz', {
        estado: 'HABILITADO',
      });
      expect(store.entregables.find((e) => e.id === 'raiz')?.estado).toBe('HABILITADO');
      expect(await store.publicar('raiz')).toBe(false);
      expect(api.patch).toHaveBeenCalledOnce();
    },
  );
});
