import { describe, expect, it } from 'vitest';

import type { ApoderadoDelEstudiante, EstudianteDelApoderado } from '../../types/usuarios';
import {
  alternarModo,
  aPayloadApoderados,
  aPayloadEstudiantes,
  elegirPrincipal,
  hayDatosEnVinculos,
  motivoDeBloqueoAlQuitar,
  vinculosCambiaron,
  vinculosDeApoderados,
  vinculosDeEstudiantes,
  validarVinculos,
  vinculoVacio,
  type Vinculo,
} from '../vinculos';

function existente(sobrescribir: Partial<Vinculo> = {}): Vinculo {
  return {
    ...vinculoVacio('EXISTENTE'),
    existenteId: 'apo-1',
    resumen: { nombre: 'Marta Quispe Rojas', detalle: 'DNI 40123456' },
    parentesco: 'MADRE',
    principal: true,
    ...sobrescribir,
  };
}

function nuevoApoderado(sobrescribir: Partial<Vinculo['datos']> = {}): Vinculo {
  const base = vinculoVacio('NUEVO');
  return {
    ...base,
    parentesco: 'PADRE',
    datos: {
      ...base.datos,
      nombres: 'Luis',
      apellidoPaterno: 'Torres',
      dni: '40111222',
      fechaNacimiento: '1980-01-01',
      correoAcceso: 'luis@familia.pe',
      ...sobrescribir,
    },
  };
}

function nuevoEstudiante(sobrescribir: Partial<Vinculo['datos']> = {}): Vinculo {
  const base = vinculoVacio('NUEVO');
  return {
    ...base,
    parentesco: 'MADRE',
    datos: {
      ...base.datos,
      nombres: 'Ana',
      apellidoPaterno: 'Pérez',
      dni: '71234568',
      fechaNacimiento: '2012-03-01',
      genero: 'Femenino',
      ...sobrescribir,
    },
  };
}

const campos = (errores: ReturnType<typeof validarVinculos>) =>
  errores.map((e) => `${e.indice}:${e.campo}`);

describe('validarVinculos · apoderados', () => {
  it('CA-25: sin apoderados es un problema general', () => {
    expect(validarVinculos('apoderados', [])).toEqual([
      { indice: -1, campo: 'lista', mensaje: 'Debe asociar al menos un apoderado.' },
    ]);
  });

  it('CA-25: un apoderado existente elegido con parentesco y principal es válido', () => {
    expect(validarVinculos('apoderados', [existente()])).toEqual([]);
  });

  it('CA-25: un existente sin elegir o sin parentesco marca esos campos', () => {
    const errores = validarVinculos('apoderados', [
      existente({ existenteId: null, resumen: null, parentesco: '' }),
    ]);

    expect(campos(errores)).toEqual(['0:existente', '0:parentesco']);
  });

  it('CA-26: un apoderado nuevo exige nombres, apellido paterno, DNI de 8 dígitos, fecha y correo de acceso válidos', () => {
    const errores = validarVinculos('apoderados', [
      {
        ...nuevoApoderado({
          nombres: '',
          apellidoPaterno: ' ',
          dni: '123',
          fechaNacimiento: '2020-13-45',
          correoAcceso: 'luis',
        }),
        principal: true,
      },
    ]);

    expect(campos(errores)).toEqual([
      '0:nombres',
      '0:apellidoPaterno',
      '0:dni',
      '0:fechaNacimiento',
      '0:correoAcceso',
    ]);
  });

  it('CA-27: exige exactamente un apoderado principal', () => {
    const dos = validarVinculos('apoderados', [existente(), existente({ existenteId: 'apo-2' })]);
    const ninguno = validarVinculos('apoderados', [
      existente({ principal: false }),
      existente({ existenteId: 'apo-2', principal: false }),
    ]);

    expect(dos.map((e) => e.mensaje)).toEqual(['Elija un solo apoderado principal.']);
    expect(ninguno.map((e) => e.mensaje)).toEqual(['Elija quién es el apoderado principal.']);
  });

  it('CA-25: no repite al mismo apoderado existente ni el DNI de dos nuevos', () => {
    const repetidoExistente = validarVinculos('apoderados', [
      existente(),
      existente({ principal: false }),
    ]);
    const repetidoDni = validarVinculos('apoderados', [
      { ...nuevoApoderado(), principal: true },
      nuevoApoderado({ correoAcceso: 'otro@familia.pe' }),
    ]);

    expect(repetidoExistente.map((e) => e.mensaje)).toContain('Un apoderado no puede repetirse.');
    expect(repetidoDni.map((e) => e.mensaje)).toContain(
      'Dos personas nuevas no pueden tener el mismo DNI.',
    );
  });
});

describe('validarVinculos · estudiantes', () => {
  it('CA-28: sin estudiantes es válido (son opcionales)', () => {
    expect(validarVinculos('estudiantes', [])).toEqual([]);
  });

  it('CA-28: un estudiante nuevo exige género y permite sin correo de contacto', () => {
    expect(validarVinculos('estudiantes', [nuevoEstudiante()])).toEqual([]);
    expect(campos(validarVinculos('estudiantes', [nuevoEstudiante({ genero: '' })]))).toEqual([
      '0:genero',
    ]);
  });

  it('CA-28: un correo de contacto, si se escribe, debe tener formato válido', () => {
    expect(
      campos(validarVinculos('estudiantes', [nuevoEstudiante({ correo: 'familia' })])),
    ).toEqual(['0:correo']);
    expect(
      validarVinculos('estudiantes', [nuevoEstudiante({ correo: 'familia@correo.com' })]),
    ).toEqual([]);
  });

  it('CA-29: no repite al mismo estudiante existente', () => {
    const errores = validarVinculos('estudiantes', [
      existente({ existenteId: 'est-1', principal: false }),
      existente({ existenteId: 'est-1', principal: false }),
    ]);

    expect(errores.map((e) => e.mensaje)).toContain('Un estudiante no puede repetirse.');
  });
});

describe('elegirPrincipal y alternarModo', () => {
  it('CA-27: elegir un principal deja uno solo marcado', () => {
    const lista = [existente(), existente({ existenteId: 'apo-2', principal: false })];

    const nueva = elegirPrincipal(lista, 1);

    expect(nueva.map((v) => v.principal)).toEqual([false, true]);
    expect(lista[0]!.principal).toBe(true);
  });

  it('cambiar entre Existente y Nuevo conserva el parentesco y descarta lo del otro modo', () => {
    const cambiado = alternarModo(existente(), 'NUEVO');

    expect(cambiado.modo).toBe('NUEVO');
    expect(cambiado.existenteId).toBeNull();
    expect(cambiado.resumen).toBeNull();
    expect(cambiado.parentesco).toBe('MADRE');
    expect(cambiado.principal).toBe(true);
  });
});

describe('aPayload', () => {
  it('CA-25: arma los apoderados existentes y nuevos con solo los datos que se escribieron', () => {
    const payload = aPayloadApoderados([
      existente(),
      {
        ...nuevoApoderado({ apellidoMaterno: ' Vega ', telefono: '' }),
        principal: false,
      },
    ]);

    expect(payload).toEqual([
      { apoderadoId: 'apo-1', parentesco: 'MADRE', esPrincipal: true },
      {
        nuevo: {
          nombres: 'Luis',
          apellidoPaterno: 'Torres',
          apellidoMaterno: 'Vega',
          dni: '40111222',
          fechaNacimiento: '1980-01-01',
          correoAcceso: 'luis@familia.pe',
        },
        parentesco: 'PADRE',
        esPrincipal: false,
      },
    ]);
  });

  it('CA-28: arma los estudiantes con género y correo de contacto', () => {
    const payload = aPayloadEstudiantes([
      existente({ existenteId: 'est-1', principal: false }),
      nuevoEstudiante({ correo: 'familia@correo.com' }),
    ]);

    expect(payload[0]).toEqual({ estudianteId: 'est-1', parentesco: 'MADRE', esPrincipal: false });
    expect(payload[1]!.nuevo).toMatchObject({
      nombres: 'Ana',
      genero: 'Femenino',
      correo: 'familia@correo.com',
    });
  });
});

describe('hayDatosEnVinculos', () => {
  it('S1: una lista vacía o con un vínculo intacto no cuenta como datos ingresados', () => {
    expect(hayDatosEnVinculos([])).toBe(false);
    expect(hayDatosEnVinculos([vinculoVacio('EXISTENTE')])).toBe(false);
    expect(hayDatosEnVinculos([vinculoVacio('NUEVO')])).toBe(false);
  });

  it('S1: elegir a alguien o escribir un dato sí cuenta', () => {
    expect(hayDatosEnVinculos([existente()])).toBe(true);
    expect(hayDatosEnVinculos([nuevoApoderado()])).toBe(true);
  });
});

const apoderadoGuardado = (
  sobrescribir: Partial<ApoderadoDelEstudiante> = {},
): ApoderadoDelEstudiante => ({
  apoderadoId: 'apo-1',
  personaId: 'per-1',
  nombreCompleto: 'Marta Quispe Rojas',
  dni: '40123456',
  parentesco: 'MADRE',
  esPrincipal: true,
  cantidadEstudiantes: 2,
  ...sobrescribir,
});

const estudianteGuardado = (
  sobrescribir: Partial<EstudianteDelApoderado> = {},
): EstudianteDelApoderado => ({
  estudianteId: 'est-1',
  nombreCompleto: 'Luis Pérez Quispe',
  dni: '71234567',
  gradoActual: '2.º de secundaria',
  parentesco: 'MADRE',
  esPrincipal: false,
  otrosApoderados: 1,
  apoderadoPrincipal: 'Roberto Castillo',
  ...sobrescribir,
});

describe('vínculos ya guardados', () => {
  it('V1: convierte los apoderados guardados en renglones existentes con su origen', () => {
    const [v] = vinculosDeApoderados([apoderadoGuardado()]);

    expect(v).toMatchObject({
      modo: 'EXISTENTE',
      existenteId: 'apo-1',
      resumen: { nombre: 'Marta Quispe Rojas', detalle: 'DNI 40123456 · 2 estudiantes a cargo' },
      parentesco: 'MADRE',
      principal: true,
      origen: { eraPrincipal: true, relacionados: 2 },
    });
  });

  it('V2: convierte los estudiantes guardados en renglones existentes con su origen', () => {
    const [v] = vinculosDeEstudiantes([estudianteGuardado()]);

    expect(v).toMatchObject({
      modo: 'EXISTENTE',
      existenteId: 'est-1',
      resumen: {
        nombre: 'Luis Pérez Quispe',
        detalle: 'DNI 71234567 · 2.º de secundaria · apoderado principal: Roberto Castillo',
      },
      principal: false,
      origen: { eraPrincipal: false, relacionados: 1 },
    });
  });

  it('V3: el único apoderado de un estudiante no se puede quitar', () => {
    const lista = vinculosDeApoderados([apoderadoGuardado()]);

    expect(motivoDeBloqueoAlQuitar('apoderados', lista, 0, true)).toBe(
      'Es el único apoderado de este estudiante: agregue otro antes de quitarlo.',
    );
  });

  it('V3: con dos apoderados se puede quitar a uno, salvo al que se quedaría sin estudiantes', () => {
    const lista = vinculosDeApoderados([
      apoderadoGuardado({ cantidadEstudiantes: 2 }),
      apoderadoGuardado({ apoderadoId: 'apo-2', esPrincipal: false, cantidadEstudiantes: 1 }),
    ]);

    expect(motivoDeBloqueoAlQuitar('apoderados', lista, 0, true)).toBeNull();
    expect(motivoDeBloqueoAlQuitar('apoderados', lista, 1, true)).toBe(
      'Quitar a este apoderado lo dejaría sin estudiantes a cargo: un apoderado con estudiantes debe conservar al menos uno.',
    );
  });

  it('V3: un apoderado con estudiantes no puede quedarse sin el último', () => {
    const lista = vinculosDeEstudiantes([estudianteGuardado()]);

    expect(motivoDeBloqueoAlQuitar('estudiantes', lista, 0, true)).toBe(
      'Un apoderado con estudiantes a cargo debe conservar al menos uno.',
    );
  });

  it('V5: un apoderado que no tenía estudiantes puede quitar uno recién agregado', () => {
    const lista = [vinculoVacio('EXISTENTE')];

    expect(motivoDeBloqueoAlQuitar('estudiantes', lista, 0, false)).toBeNull();
  });

  it('V4: no se quita a un estudiante donde es el principal y hay otros apoderados', () => {
    const lista = vinculosDeEstudiantes([
      estudianteGuardado({ esPrincipal: true, otrosApoderados: 2 }),
      estudianteGuardado({ estudianteId: 'est-2' }),
    ]);

    expect(motivoDeBloqueoAlQuitar('estudiantes', lista, 0, true)).toBe(
      'Es su apoderado principal y el estudiante tiene otros apoderados: cambie el principal desde la ficha del estudiante antes de quitarlo.',
    );
    expect(motivoDeBloqueoAlQuitar('estudiantes', lista, 1, true)).toBeNull();
  });

  it('V3: no se quita a un estudiante del que es el único apoderado', () => {
    const lista = vinculosDeEstudiantes([
      estudianteGuardado({ otrosApoderados: 0 }),
      estudianteGuardado({ estudianteId: 'est-2' }),
    ]);

    expect(motivoDeBloqueoAlQuitar('estudiantes', lista, 0, true)).toBe(
      'Es el único apoderado de este estudiante: un estudiante debe tener al menos un apoderado.',
    );
  });

  it('V6: detecta si la lista cambió respecto de la cargada', () => {
    const iniciales = vinculosDeApoderados([apoderadoGuardado()]);

    expect(vinculosCambiaron(iniciales, vinculosDeApoderados([apoderadoGuardado()]))).toBe(false);
    expect(
      vinculosCambiaron(
        iniciales,
        vinculosDeApoderados([apoderadoGuardado({ parentesco: 'PADRE' })]),
      ),
    ).toBe(true);
    expect(vinculosCambiaron(iniciales, [...iniciales, vinculoVacio('EXISTENTE')])).toBe(true);
    expect(vinculosCambiaron(iniciales, [])).toBe(true);
  });
});
