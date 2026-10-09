import { describe, expect, it } from 'vitest';

import {
  correo,
  dni,
  hora,
  longitudMaxima,
  longitudMinima,
  obligatorio,
  rangoHora,
  validar,
} from '../validadores';

describe('obligatorio', () => {
  it('falla con un valor vacío o solo con espacios', () => {
    expect(obligatorio()('')).toBe('Este campo es obligatorio.');
    expect(obligatorio()('   ')).toBe('Este campo es obligatorio.');
  });

  it('acepta un valor con texto', () => {
    expect(obligatorio()('Ana')).toBeUndefined();
  });

  it('permite personalizar el mensaje', () => {
    expect(obligatorio('Ingrese su nombre.')('')).toBe('Ingrese su nombre.');
  });
});

describe('correo', () => {
  it('acepta correos con formato válido', () => {
    expect(correo()('ana@colegio.pe')).toBeUndefined();
  });

  it.each(['ana', 'ana@', '@colegio.pe', 'ana@colegio', 'ana @colegio.pe'])(
    'rechaza %s',
    (valor) => {
      expect(correo()(valor)).toBe('Ingrese un correo válido, por ejemplo nombre@dominio.com.');
    },
  );

  it('deja pasar el vacío para que lo valide obligatorio', () => {
    expect(correo()('')).toBeUndefined();
  });
});

describe('dni', () => {
  it('acepta 8 dígitos', () => {
    expect(dni()('12345678')).toBeUndefined();
  });

  it.each(['1234567', '123456789', '1234567a', '1234 5678'])('rechaza %s', (valor) => {
    expect(dni()(valor)).toBe('El DNI debe tener 8 dígitos numéricos.');
  });

  it('deja pasar el vacío para que lo valide obligatorio', () => {
    expect(dni()('')).toBeUndefined();
  });
});

describe('longitudes', () => {
  it('longitudMinima falla por debajo del mínimo', () => {
    expect(longitudMinima(8)('abc')).toBe('Ingrese al menos 8 caracteres.');
    expect(longitudMinima(8)('abcdefgh')).toBeUndefined();
  });

  it('longitudMaxima falla por encima del máximo', () => {
    expect(longitudMaxima(5)('abcdef')).toBe('Ingrese como máximo 5 caracteres.');
    expect(longitudMaxima(5)('abcde')).toBeUndefined();
  });
});

describe('hora y rangoHora', () => {
  it('hora acepta HH:mm de 24 horas y rechaza otros formatos', () => {
    expect(hora()('07:30')).toBeUndefined();
    expect(hora()('23:59')).toBeUndefined();
    expect(hora()('24:00')).toBe('Ingrese una hora válida con el formato HH:mm.');
    expect(hora()('7:30')).toBe('Ingrese una hora válida con el formato HH:mm.');
  });

  it('rangoHora exige que el fin sea posterior al inicio', () => {
    expect(rangoHora('08:00', '09:30')).toBeUndefined();
    expect(rangoHora('09:30', '08:00')).toBe(
      'La hora de fin debe ser posterior a la hora de inicio.',
    );
    expect(rangoHora('08:00', '08:00')).toBe(
      'La hora de fin debe ser posterior a la hora de inicio.',
    );
  });

  it('rangoHora no se pronuncia si falta una hora o tiene formato inválido', () => {
    expect(rangoHora('', '09:30')).toBeUndefined();
    expect(rangoHora('08:00', 'xx')).toBeUndefined();
  });
});

describe('validar', () => {
  it('devuelve el primer error en el orden de las reglas', () => {
    expect(validar('', obligatorio(), correo())).toBe('Este campo es obligatorio.');
    expect(validar('ana', obligatorio(), correo())).toBe(
      'Ingrese un correo válido, por ejemplo nombre@dominio.com.',
    );
  });

  it('devuelve undefined cuando se cumplen todas las reglas', () => {
    expect(validar('ana@colegio.pe', obligatorio(), correo())).toBeUndefined();
  });
});
