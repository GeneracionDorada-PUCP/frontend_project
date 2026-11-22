import { describe, expect, it } from 'vitest';

import {
  ETIQUETAS_TIPO_ESPACIO,
  OPCIONES_TIPO_ESPACIO,
} from '@/modules/estructura-escolar/utils/tiposEspacio';

describe('tiposEspacio', () => {
  it('tiene una etiqueta legible para cada uno de los ocho tipos', () => {
    expect(ETIQUETAS_TIPO_ESPACIO).toEqual({
      AULA: 'Aula',
      LABORATORIO: 'Laboratorio',
      SALA_DE_COMPUTO: 'Sala de cómputo',
      SALA_DE_MUSICA: 'Sala de música',
      TALLER: 'Taller',
      AUDITORIO: 'Auditorio',
      CANCHA: 'Cancha',
      OTRO: 'Otro',
    });
  });

  it('las opciones del selector siguen el mismo orden y usan el tipo como valor', () => {
    expect(OPCIONES_TIPO_ESPACIO.map((o) => o.valor)).toEqual(Object.keys(ETIQUETAS_TIPO_ESPACIO));
    expect(OPCIONES_TIPO_ESPACIO[3]).toEqual({
      valor: 'SALA_DE_MUSICA',
      etiqueta: 'Sala de música',
    });
  });
});
