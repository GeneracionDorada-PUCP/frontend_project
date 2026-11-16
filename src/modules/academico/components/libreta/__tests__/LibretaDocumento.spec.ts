import { mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';

import { useInstitucionStore } from '@/shared/stores/useInstitucionStore';

import type { LibretaNotas } from '../../../types/LibretaNotas';
import LibretaDocumento from '../LibretaDocumento.vue';

const LIBRETA: LibretaNotas = {
  matriculaId: 'm1',
  estudiante: { id: 'e1', codigo: 'E-001', nombre: 'Ana Flores', dni: null, correo: null },
  grado: '1.° de secundaria',
  seccion: 'A',
  tutor: null,
  anioEscolarId: 'a1',
  anio: 2026,
  tipoRegistro: 'CUANTITATIVO',
  periodos: [],
  cursos: [],
  competencias: [],
  resultadoAnualOficial: null,
  observaciones: [],
};

describe('LibretaDocumento', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  it('encabeza la libreta con el nombre de la institución', () => {
    const pinia = createPinia();
    setActivePinia(pinia);
    useInstitucionStore().nombre = 'Colegio de Prueba';

    const vista = mount(LibretaDocumento, {
      props: { libreta: LIBRETA },
      global: { plugins: [pinia] },
    });

    expect(vista.find('.documento__cabecera strong').text()).toBe('Colegio de Prueba');
  });
});
