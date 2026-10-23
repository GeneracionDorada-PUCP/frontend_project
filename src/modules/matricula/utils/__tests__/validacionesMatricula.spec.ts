import { describe, expect, it } from 'vitest';

import type { DatosFicha } from '@/modules/matricula/types/Matricula';
import {
  aDatosFicha,
  aValoresFicha,
  validarArchivoPdf,
  validarEstudianteNuevo,
  validarFicha,
  validarPorcentaje,
  validarRegistroAdmin,
  type ValoresFicha,
  type ValoresRegistroAdmin,
} from '../validacionesMatricula';

const HOY = new Date('2026-10-22T12:00:00');

function registroValido(): ValoresRegistroAdmin {
  return {
    dniEstudiante: '76543210',
    nombresEstudiante: 'María José',
    apellidoPaternoEstudiante: 'Pérez-Ruiz',
    apellidoMaternoEstudiante: "D'Angelo",
    fechaNacimientoEstudiante: '2013-05-10',
    gradoId: 'grado-1',
    dniApoderado: '41234567',
    nombresApoderado: 'Jorge Luis',
    apellidoPaternoApoderado: 'Pérez',
    apellidoMaternoApoderado: '',
    fechaNacimientoApoderado: '1984-02-15',
    correoApoderado: 'jorge.perez@correo.com',
    telefonoApoderado: '987654321',
    parentesco: 'PADRE',
  };
}

describe('validarRegistroAdmin', () => {
  it('acepta un registro completo con tildes, ñ, apóstrofo y guion en los nombres', () => {
    expect(validarRegistroAdmin(registroValido(), 'CREAR', HOY)).toEqual({});
  });

  it('rechaza números y símbolos en nombres y apellidos', () => {
    const errores = validarRegistroAdmin(
      { ...registroValido(), nombresEstudiante: 'Juan2', apellidoPaternoApoderado: 'Pérez#' },
      'CREAR',
      HOY,
    );
    expect(errores.nombresEstudiante).toMatch(/solo letras/);
    expect(errores.apellidoPaternoApoderado).toMatch(/solo letras/);
  });

  it('exige DNI de 8 dígitos, distinto entre estudiante y apoderado', () => {
    expect(
      validarRegistroAdmin({ ...registroValido(), dniEstudiante: '1234' }, 'CREAR', HOY)
        .dniEstudiante,
    ).toBeDefined();
    expect(
      validarRegistroAdmin({ ...registroValido(), dniApoderado: '76543210' }, 'CREAR', HOY)
        .dniApoderado,
    ).toMatch(/no puede ser igual/);
  });

  it('valida correo, teléfono y edad del estudiante', () => {
    const errores = validarRegistroAdmin(
      {
        ...registroValido(),
        correoApoderado: 'sin-arroba',
        telefonoApoderado: '98-76',
        fechaNacimientoEstudiante: '2022-01-01',
      },
      'CREAR',
      HOY,
    );
    expect(errores.correoApoderado).toBeDefined();
    expect(errores.telefonoApoderado).toBeDefined();
    expect(errores.fechaNacimientoEstudiante).toMatch(/entre 10 y 20 años/);
  });

  it('exige la fecha de nacimiento del apoderado nuevo y que sea mayor de edad', () => {
    expect(
      validarRegistroAdmin({ ...registroValido(), fechaNacimientoApoderado: '' }, 'CREAR', HOY)
        .fechaNacimientoApoderado,
    ).toMatch(/fecha de nacimiento del apoderado/);
    expect(
      validarRegistroAdmin(
        { ...registroValido(), fechaNacimientoApoderado: '2010-01-01' },
        'CREAR',
        HOY,
      ).fechaNacimientoApoderado,
    ).toMatch(/al menos 18 años/);
    expect(
      validarRegistroAdmin(
        { ...registroValido(), fechaNacimientoApoderado: '2027-01-01' },
        'CREAR',
        HOY,
      ).fechaNacimientoApoderado,
    ).toBeDefined();
  });

  it('con un apoderado existente no valida los datos del apoderado', () => {
    const errores = validarRegistroAdmin(
      {
        ...registroValido(),
        dniApoderado: '',
        nombresApoderado: '',
        fechaNacimientoApoderado: '',
        correoApoderado: '',
      },
      'EXISTENTE',
      HOY,
    );
    expect(errores).toEqual({});
  });

  it.each([
    ['2008-10-23', true],
    ['2008-10-22', false],
  ])('calcula la mayoría de edad en Lima para %s', (nacimiento, debeRechazar) => {
    const zonaAnterior = process.env.TZ;
    process.env.TZ = 'America/Lima';
    try {
      const errores = validarRegistroAdmin(
        { ...registroValido(), fechaNacimientoApoderado: nacimiento },
        'CREAR',
        new Date(2026, 9, 22, 12),
      );
      if (debeRechazar) {
        expect(errores.fechaNacimientoApoderado).toMatch(/al menos 18 años/);
      } else {
        expect(errores.fechaNacimientoApoderado).toBeUndefined();
      }
    } finally {
      if (zonaAnterior === undefined) {
        delete process.env.TZ;
      } else {
        process.env.TZ = zonaAnterior;
      }
    }
  });
});

function fichaValida(): ValoresFicha {
  return {
    domicilioFamiliar: 'Av. Las Palmeras 452, San Isidro',
    telefonoContacto: '987654321',
    emergenciaNombre: 'Sofía López',
    emergenciaParentesco: 'MADRE',
    emergenciaDni: '41234567',
    emergenciaTelefono: '912345678',
    tallaCm: '162',
    pesoKg: '54.5',
    grupoSanguineo: 'O+',
    alergias: '',
    condicionesMedicas: '',
    seguroMedico: 'EsSalud',
    exoneracionReligion: false,
    exoneracionEducacionFisica: false,
  };
}

describe('validarFicha', () => {
  it('acepta una ficha completa', () => {
    expect(validarFicha(fichaValida(), false)).toEqual({});
  });

  it('marca los obligatorios vacíos y los formatos inválidos', () => {
    const errores = validarFicha(
      {
        ...fichaValida(),
        domicilioFamiliar: ' ',
        emergenciaDni: '123',
        telefonoContacto: '98-76',
        tallaCm: '400',
        grupoSanguineo: 'Z+',
      },
      false,
    );
    expect(Object.keys(errores).sort()).toEqual(
      [
        'domicilioFamiliar',
        'emergenciaDni',
        'grupoSanguineo',
        'tallaCm',
        'telefonoContacto',
      ].sort(),
    );
  });

  it('exige el certificado médico cuando se pide exoneración de Educación Física', () => {
    expect(validarFicha(fichaValida(), true).certificado).toMatch(/certificado médico/);
  });
});

describe('aDatosFicha / aValoresFicha', () => {
  it('convierte el formulario en los datos que espera el backend y viceversa', () => {
    const datos = aDatosFicha({ ...fichaValida(), alergias: '  ', grupoSanguineo: 'ab-' });
    expect(datos.alergias).toBeNull();
    expect(datos.grupoSanguineo).toBe('AB-');
    expect(datos.pesoKg).toBe(54.5);
    expect(datos.contactoEmergencia).toEqual({
      nombreCompleto: 'Sofía López',
      parentesco: 'MADRE',
      dni: '41234567',
      telefono: '912345678',
    });
    expect(aValoresFicha(datos as DatosFicha).pesoKg).toBe('54.5');
  });

  it('parte de un formulario vacío cuando aún no hay ficha', () => {
    const valores = aValoresFicha(null);
    expect(valores.domicilioFamiliar).toBe('');
    expect(valores.emergenciaParentesco).toBe('');
    expect(valores.exoneracionEducacionFisica).toBe(false);
  });
});

describe('validarEstudianteNuevo', () => {
  const estudiante = {
    dni: '76543210',
    nombres: 'Lucas Gabriel',
    apellidoPaterno: 'Navarro',
    apellidoMaterno: 'Quispe',
    fechaNacimiento: '2012-05-12',
  };

  it('acepta un estudiante con los datos obligatorios', () => {
    expect(validarEstudianteNuevo(estudiante, 'PADRE', 'grado-1')).toEqual({});
  });

  it('pide parentesco, grado y una fecha de nacimiento pasada', () => {
    const errores = validarEstudianteNuevo(
      { ...estudiante, fechaNacimiento: '2999-01-01' },
      '',
      '',
    );
    expect(Object.keys(errores).sort()).toEqual(['fechaNacimiento', 'gradoId', 'parentesco']);
  });
});

describe('validarPorcentaje y validarArchivoPdf', () => {
  it('valida el porcentaje de descuento', () => {
    expect(validarPorcentaje('12.5')).toBeUndefined();
    expect(validarPorcentaje('')).toBeDefined();
    expect(validarPorcentaje('120')).toMatch(/entre 0 y 100/);
    expect(validarPorcentaje('1.234')).toBeDefined();
  });

  it('acepta solo PDF de hasta 5 MB', () => {
    const pdf = new File(['%PDF-1.4'], 'dni.pdf', { type: 'application/pdf' });
    const imagen = new File(['x'], 'foto.jpg', { type: 'image/jpeg' });
    const grande = new File([new Uint8Array(5 * 1024 * 1024 + 1)], 'grande.pdf', {
      type: 'application/pdf',
    });
    expect(validarArchivoPdf(pdf)).toBeUndefined();
    expect(validarArchivoPdf(imagen)).toMatch(/no es un PDF/);
    expect(validarArchivoPdf(grande)).toMatch(/5 MB/);
  });
});
