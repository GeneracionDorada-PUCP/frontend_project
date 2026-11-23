import {
  correo,
  dni,
  longitudMaxima,
  obligatorio,
  validar,
  type Regla,
} from '@/shared/utils/validadores';
import type {
  DatosEstudianteNuevo,
  DatosFicha,
  Parentesco,
} from '@/modules/matricula/types/Matricula';

/** Tamaño máximo de cada PDF; coincide con TAMANO_MAXIMO_DOCUMENTO_BYTES del backend. */
export const TAMANO_MAXIMO_PDF_BYTES = 5 * 1024 * 1024;

/** Cantidad máxima de PDF por carga; coincide con MAXIMO_DOCUMENTOS_POR_CARGA del backend. */
export const MAXIMO_DOCUMENTOS = 10;

export const PATRON_TELEFONO_PERU = /^\d{9}$/;
const PATRON_TELEFONO = PATRON_TELEFONO_PERU;
const PATRON_DECIMAL = /^\d+(\.\d{1,2})?$/;
const PATRON_GRUPO_SANGUINEO = /^(A|B|AB|O)[+-]$/i;
/** Letras (con tildes y ñ), espacios, apóstrofo y guion: "María José", "D'Angelo", "Pérez-Ruiz". */
const PATRON_NOMBRE = /^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ' -]+$/;
/** Edad mínima y máxima de un estudiante de secundaria al registrarlo. */
const EDAD_MINIMA_ESTUDIANTE = 10;
const EDAD_MAXIMA_ESTUDIANTE = 20;
const EDAD_MINIMA_APODERADO = 18;
export const OPCIONES_GRUPO_SANGUINEO = [
  { valor: 'O+', texto: 'O+' },
  { valor: 'O-', texto: 'O-' },
  { valor: 'A+', texto: 'A+' },
  { valor: 'A-', texto: 'A-' },
  { valor: 'B+', texto: 'B+' },
  { valor: 'B-', texto: 'B-' },
  { valor: 'AB+', texto: 'AB+' },
  { valor: 'AB-', texto: 'AB-' },
];

function telefono(mensaje = 'Ingrese un número de teléfono válido de 9 dígitos.'): Regla {
  return (valor) => (valor === '' || PATRON_TELEFONO.test(valor.trim()) ? undefined : mensaje);
}

function numeroEntre(minimo: number, maximo: number, unidad: string): Regla {
  return (valor) => {
    if (valor.trim() === '') {
      return undefined;
    }
    const numero = Number(valor);
    if (!PATRON_DECIMAL.test(valor.trim()) || numero < minimo || numero > maximo) {
      return `Ingrese un valor entre ${minimo} y ${maximo} ${unidad}, con hasta 2 decimales.`;
    }
    return undefined;
  };
}

function fechaPasada(mensaje = 'Ingrese una fecha anterior a hoy.'): Regla {
  return (valor) => (valor === '' || new Date(valor) < new Date() ? undefined : mensaje);
}

function nombre(
  mensaje = 'Use solo letras y espacios; no se permiten números ni símbolos.',
): Regla {
  return (valor) => (valor.trim() === '' || PATRON_NOMBRE.test(valor.trim()) ? undefined : mensaje);
}

/** Edad cumplida a la fecha `hoy` de alguien nacido en `fecha` (texto AAAA-MM-DD). */
function calcularEdad(fecha: string, hoy: Date): number {
  // Una fecha sin hora se compara como fecha local; Date('AAAA-MM-DD') la interpreta en UTC.
  const nacimiento = new Date(`${fecha}T00:00:00`);
  let edad = hoy.getFullYear() - nacimiento.getFullYear();
  const cumpleAunNoLlega =
    hoy.getMonth() < nacimiento.getMonth() ||
    (hoy.getMonth() === nacimiento.getMonth() && hoy.getDate() < nacimiento.getDate());
  if (cumpleAunNoLlega) {
    edad -= 1;
  }
  return edad;
}

function mayorDeEdad(hoy = new Date()): Regla {
  return (valor) =>
    valor === '' || calcularEdad(valor, hoy) >= EDAD_MINIMA_APODERADO
      ? undefined
      : `El apoderado debe tener al menos ${EDAD_MINIMA_APODERADO} años.`;
}

function edadEstudiante(hoy = new Date()): Regla {
  return (valor) => {
    if (valor === '') {
      return undefined;
    }
    const edad = calcularEdad(valor, hoy);
    return edad < EDAD_MINIMA_ESTUDIANTE || edad > EDAD_MAXIMA_ESTUDIANTE
      ? `La edad del estudiante debe estar entre ${EDAD_MINIMA_ESTUDIANTE} y ${EDAD_MAXIMA_ESTUDIANTE} años.`
      : undefined;
  };
}

/**
 * Valores del formulario de la ficha tal como los escribe el usuario (los campos numéricos
 * son texto hasta que se envían).
 */
export interface ValoresFicha {
  domicilioFamiliar: string;
  telefonoContacto: string;
  emergenciaNombre: string;
  emergenciaParentesco: Parentesco | '';
  emergenciaDni: string;
  emergenciaTelefono: string;
  tallaCm: string;
  pesoKg: string;
  grupoSanguineo: string;
  alergias: string;
  condicionesMedicas: string;
  seguroMedico: string;
  exoneracionReligion: boolean;
  exoneracionEducacionFisica: boolean;
}

export type ErroresFicha = Partial<Record<keyof ValoresFicha | 'certificado', string>>;

/** Convierte los datos del backend en valores del formulario. */
export function aValoresFicha(datos: DatosFicha | null): ValoresFicha {
  const contacto = datos?.contactoEmergencia;
  return {
    domicilioFamiliar: datos?.domicilioFamiliar ?? '',
    telefonoContacto: datos?.telefonoContacto ?? '',
    emergenciaNombre: contacto?.nombreCompleto ?? '',
    // "OTRO" sin nombre es el valor por defecto del backend cuando aún no hay contacto
    emergenciaParentesco: contacto?.nombreCompleto ? contacto.parentesco : '',
    emergenciaDni: contacto?.dni ?? '',
    emergenciaTelefono: contacto?.telefono ?? '',
    tallaCm: datos?.tallaCm !== null && datos?.tallaCm !== undefined ? String(datos.tallaCm) : '',
    pesoKg: datos?.pesoKg !== null && datos?.pesoKg !== undefined ? String(datos.pesoKg) : '',
    grupoSanguineo: datos?.grupoSanguineo ?? '',
    alergias: datos?.alergias ?? '',
    condicionesMedicas: datos?.condicionesMedicas ?? '',
    seguroMedico: datos?.seguroMedico ?? '',
    exoneracionReligion: datos?.exoneracionReligion ?? false,
    exoneracionEducacionFisica: datos?.exoneracionEducacionFisica ?? false,
  };
}

/** Convierte los valores del formulario en los datos que espera el backend. */
export function aDatosFicha(valores: ValoresFicha): DatosFicha {
  const texto = (valor: string): string | null => (valor.trim() === '' ? null : valor.trim());
  const numero = (valor: string): number | null => (valor.trim() === '' ? null : Number(valor));
  return {
    domicilioFamiliar: valores.domicilioFamiliar.trim(),
    telefonoContacto: valores.telefonoContacto.trim(),
    contactoEmergencia: {
      nombreCompleto: valores.emergenciaNombre.trim(),
      parentesco: (valores.emergenciaParentesco || 'OTRO') as Parentesco,
      dni: valores.emergenciaDni.trim(),
      telefono: valores.emergenciaTelefono.trim(),
    },
    tallaCm: numero(valores.tallaCm),
    pesoKg: numero(valores.pesoKg),
    grupoSanguineo: texto(valores.grupoSanguineo)?.toUpperCase() ?? null,
    alergias: texto(valores.alergias),
    condicionesMedicas: texto(valores.condicionesMedicas),
    seguroMedico: texto(valores.seguroMedico),
    exoneracionReligion: valores.exoneracionReligion,
    exoneracionEducacionFisica: valores.exoneracionEducacionFisica,
  };
}

/**
 * Valida la ficha con las mismas reglas del DTO `FichaSolicitudDto` del backend.
 *
 * @param valores valores ingresados
 * @param exigeCertificado la exoneración de Educación Física es nueva y no hay certificado
 */
export function validarFicha(valores: ValoresFicha, exigeCertificado: boolean): ErroresFicha {
  const errores: ErroresFicha = {
    domicilioFamiliar: validar(
      valores.domicilioFamiliar,
      obligatorio('Ingrese el domicilio familiar.'),
      longitudMaxima(200),
    ),
    telefonoContacto: validar(
      valores.telefonoContacto,
      obligatorio('Ingrese el teléfono principal de contacto.'),
      telefono(),
    ),
    emergenciaNombre: validar(
      valores.emergenciaNombre,
      obligatorio('Ingrese el nombre del contacto de emergencia.'),
      longitudMaxima(150),
    ),
    emergenciaParentesco: validar(
      valores.emergenciaParentesco,
      obligatorio('Seleccione el parentesco.'),
    ),
    emergenciaDni: validar(valores.emergenciaDni, obligatorio('Ingrese el DNI.'), dni()),
    emergenciaTelefono: validar(
      valores.emergenciaTelefono,
      obligatorio('Ingrese el teléfono de emergencia.'),
      telefono(),
    ),
    tallaCm: validar(valores.tallaCm, numeroEntre(50, 250, 'cm')),
    pesoKg: validar(valores.pesoKg, numeroEntre(10, 200, 'kg')),
    grupoSanguineo:
      valores.grupoSanguineo.trim() === '' ||
      PATRON_GRUPO_SANGUINEO.test(valores.grupoSanguineo.trim())
        ? undefined
        : 'Ingrese un grupo válido, por ejemplo O+ o AB-.',
    alergias: validar(valores.alergias, longitudMaxima(500)),
    condicionesMedicas: validar(valores.condicionesMedicas, longitudMaxima(500)),
    seguroMedico: validar(valores.seguroMedico, longitudMaxima(100)),
    certificado: exigeCertificado
      ? 'Adjunte el certificado médico (PDF) emitido por el especialista.'
      : undefined,
  };
  return quitarVacios(errores);
}

export type ErroresEstudiante = Partial<
  Record<keyof DatosEstudianteNuevo | 'parentesco' | 'gradoId', string>
>;

/** Valida los datos básicos del estudiante nuevo (admisión). */
export function validarEstudianteNuevo(
  estudiante: DatosEstudianteNuevo,
  parentesco: string,
  gradoId: string,
): ErroresEstudiante {
  return quitarVacios({
    dni: validar(estudiante.dni, obligatorio('Ingrese el DNI del estudiante.'), dni()),
    nombres: validar(estudiante.nombres, obligatorio('Ingrese los nombres.'), longitudMaxima(100)),
    apellidoPaterno: validar(
      estudiante.apellidoPaterno,
      obligatorio('Ingrese el apellido paterno.'),
      longitudMaxima(100),
    ),
    apellidoMaterno: validar(estudiante.apellidoMaterno ?? '', longitudMaxima(100)),
    fechaNacimiento: validar(
      estudiante.fechaNacimiento,
      obligatorio('Ingrese la fecha de nacimiento.'),
      fechaPasada(),
    ),
    parentesco: validar(parentesco, obligatorio('Seleccione su parentesco con el estudiante.')),
    gradoId: validar(gradoId, obligatorio('Seleccione el grado al que postula.')),
  });
}

/** Campos que el encargado llena al inscribir a un estudiante desde Gestión de matrículas. */
export interface ValoresRegistroAdmin {
  dniEstudiante: string;
  nombresEstudiante: string;
  apellidoPaternoEstudiante: string;
  apellidoMaternoEstudiante?: string;
  fechaNacimientoEstudiante: string;
  gradoId: string;
  dniApoderado: string;
  nombresApoderado: string;
  apellidoPaternoApoderado: string;
  apellidoMaternoApoderado?: string;
  fechaNacimientoApoderado: string;
  correoApoderado: string;
  telefonoApoderado?: string;
  parentesco: string;
}

export type ErroresRegistroAdmin = Partial<Record<keyof ValoresRegistroAdmin, string>>;

/**
 * Valida el registro de un estudiante nuevo hecho por el encargado. Con `modo` EXISTENTE los datos
 * del apoderado no se validan porque se toma uno ya registrado.
 */
export function validarRegistroAdmin(
  valores: ValoresRegistroAdmin,
  modo: 'CREAR' | 'EXISTENTE',
  hoy = new Date(),
): ErroresRegistroAdmin {
  const errores: ErroresRegistroAdmin = {
    dniEstudiante: validar(
      valores.dniEstudiante,
      obligatorio('Ingrese el DNI del estudiante.'),
      dni(),
    ),
    nombresEstudiante: validar(
      valores.nombresEstudiante,
      obligatorio('Ingrese los nombres del estudiante.'),
      nombre(),
      longitudMaxima(100),
    ),
    apellidoPaternoEstudiante: validar(
      valores.apellidoPaternoEstudiante,
      obligatorio('Ingrese el apellido paterno del estudiante.'),
      nombre(),
      longitudMaxima(100),
    ),
    apellidoMaternoEstudiante: validar(
      valores.apellidoMaternoEstudiante ?? '',
      nombre(),
      longitudMaxima(100),
    ),
    fechaNacimientoEstudiante: validar(
      valores.fechaNacimientoEstudiante,
      obligatorio('Ingrese la fecha de nacimiento.'),
      fechaPasada(),
      edadEstudiante(hoy),
    ),
    gradoId: validar(valores.gradoId, obligatorio('Seleccione el grado destino.')),
    parentesco: validar(valores.parentesco, obligatorio('Seleccione el parentesco.')),
  };

  if (modo === 'CREAR') {
    errores.dniApoderado =
      validar(valores.dniApoderado, obligatorio('Ingrese el DNI del apoderado.'), dni()) ??
      (valores.dniApoderado === valores.dniEstudiante
        ? 'El DNI del apoderado no puede ser igual al del estudiante.'
        : undefined);
    errores.nombresApoderado = validar(
      valores.nombresApoderado,
      obligatorio('Ingrese los nombres del apoderado.'),
      nombre(),
      longitudMaxima(100),
    );
    errores.apellidoPaternoApoderado = validar(
      valores.apellidoPaternoApoderado,
      obligatorio('Ingrese el apellido paterno del apoderado.'),
      nombre(),
      longitudMaxima(100),
    );
    errores.apellidoMaternoApoderado = validar(
      valores.apellidoMaternoApoderado ?? '',
      nombre(),
      longitudMaxima(100),
    );
    errores.fechaNacimientoApoderado = validar(
      valores.fechaNacimientoApoderado,
      obligatorio('Ingrese la fecha de nacimiento del apoderado.'),
      fechaPasada(),
      mayorDeEdad(hoy),
    );
    errores.correoApoderado = validar(
      valores.correoApoderado.trim(),
      obligatorio('Ingrese el correo de acceso del apoderado.'),
      correo(),
      longitudMaxima(150),
    );
    errores.telefonoApoderado = validar((valores.telefonoApoderado ?? '').trim(), telefono());
  }

  return quitarVacios(errores);
}

/** Valida el porcentaje de descuento (0 a 100, hasta 2 decimales). */
export function validarPorcentaje(valor: string): string | undefined {
  if (valor.trim() === '') {
    return 'Ingrese el porcentaje de descuento (0 si no tiene).';
  }
  const numero = Number(valor);
  if (Number.isNaN(numero) || !PATRON_DECIMAL.test(valor.trim())) {
    return 'Ingrese un número con hasta 2 decimales, por ejemplo 12.5.';
  }
  if (numero < 0 || numero > 100) {
    return 'El porcentaje debe estar entre 0 y 100.';
  }
  return undefined;
}

/** Largo del motivo del descuento; coincide con matricula.motivo_descuento del backend. */
export const MOTIVO_DESCUENTO_MINIMO = 5;
export const MOTIVO_DESCUENTO_MAXIMO = 250;

/**
 * El motivo es obligatorio cuando hay descuento: el apoderado debe saber por qué se le aplica.
 *
 * @param porcentaje porcentaje de descuento elegido
 * @param motivo texto escrito por el encargado
 */
export function validarMotivoDescuento(porcentaje: number, motivo: string): string | undefined {
  if (!(porcentaje > 0)) {
    return undefined;
  }
  const texto = motivo.trim();
  if (texto.length < MOTIVO_DESCUENTO_MINIMO) {
    return `Indique el motivo del descuento (al menos ${MOTIVO_DESCUENTO_MINIMO} caracteres).`;
  }
  return texto.length > MOTIVO_DESCUENTO_MAXIMO
    ? `El motivo no debe superar los ${MOTIVO_DESCUENTO_MAXIMO} caracteres.`
    : undefined;
}

/** Valida un archivo antes de subirlo: solo PDF y hasta 5 MB. */
export function validarArchivoPdf(archivo: File): string | undefined {
  const esPdf = archivo.type === 'application/pdf' || archivo.name.toLowerCase().endsWith('.pdf');
  if (!esPdf) {
    return `"${archivo.name}" no es un PDF. Solo se aceptan documentos en formato PDF.`;
  }
  if (archivo.size > TAMANO_MAXIMO_PDF_BYTES) {
    return `"${archivo.name}" supera el tamaño máximo de 5 MB.`;
  }
  return undefined;
}

function quitarVacios<T extends object>(errores: T): T {
  return Object.fromEntries(
    Object.entries(errores).filter(([, mensaje]) => mensaje !== undefined),
  ) as T;
}
