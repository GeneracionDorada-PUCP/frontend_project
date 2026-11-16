import type {
  Parentesco,
  VinculoConApoderadoPayload,
  VinculoConEstudiantePayload,
} from '../types/usuarios';

/** Si el vínculo es con alguien que ya existe o con alguien que se crea en este mismo registro. */
export type ModoVinculo = 'EXISTENTE' | 'NUEVO';

/** Qué se vincula: los apoderados de un estudiante o los estudiantes a cargo de un apoderado. */
export type TipoVinculo = 'apoderados' | 'estudiantes';

/** Datos escritos de la persona nueva; todo es texto, como en los campos del formulario. */
export interface DatosVinculo {
  nombres: string;
  apellidoPaterno: string;
  apellidoMaterno: string;
  dni: string;
  fechaNacimiento: string;
  telefono: string;
  /** Correo de contacto del estudiante nuevo (opcional). */
  correo: string;
  /** Correo de acceso del apoderado nuevo. */
  correoAcceso: string;
  genero: string;
}

/** Un renglón de la lista de vínculos tal como se edita en pantalla. */
export interface Vinculo {
  /** Identificador local y estable para dibujar la lista; no viaja al servidor. */
  clave: string;
  modo: ModoVinculo;
  existenteId: string | null;
  /** Lo que se muestra de la persona elegida (nombre y detalle) para no volver a pedirla. */
  resumen: { nombre: string; detalle: string } | null;
  datos: DatosVinculo;
  parentesco: Parentesco | '';
  principal: boolean;
}

/** Problema de un renglón (`indice`) o de la lista entera (`indice` = -1), con el campo al que apunta. */
export interface ErrorVinculo {
  indice: number;
  campo: string;
  mensaje: string;
}

/** Opciones del selector de parentesco, en el orden en que se muestran. */
export const OPCIONES_PARENTESCO: { valor: Parentesco; etiqueta: string }[] = [
  { valor: 'MADRE', etiqueta: 'Madre' },
  { valor: 'PADRE', etiqueta: 'Padre' },
  { valor: 'TUTOR_LEGAL', etiqueta: 'Tutor legal' },
  { valor: 'ABUELO_A', etiqueta: 'Abuelo/a' },
  { valor: 'HERMANO_A', etiqueta: 'Hermano/a' },
  { valor: 'TIO_A', etiqueta: 'Tío/a' },
  { valor: 'OTRO', etiqueta: 'Otro' },
];

const FORMATO_FECHA = /^\d{4}-\d{2}-\d{2}$/;
const FORMATO_CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const FORMATO_DNI = /^\d{8}$/;

let contador = 0;

function datosVacios(): DatosVinculo {
  return {
    nombres: '',
    apellidoPaterno: '',
    apellidoMaterno: '',
    dni: '',
    fechaNacimiento: '',
    telefono: '',
    correo: '',
    correoAcceso: '',
    genero: '',
  };
}

/** Renglón nuevo sin datos, listo para elegir a alguien o escribir a una persona nueva. */
export function vinculoVacio(modo: ModoVinculo = 'EXISTENTE'): Vinculo {
  contador += 1;
  return {
    clave: `vinculo-${contador}`,
    modo,
    existenteId: null,
    resumen: null,
    datos: datosVacios(),
    parentesco: '',
    principal: false,
  };
}

/** Pasa de Existente a Nuevo o al revés: descarta lo del modo anterior y conserva parentesco y principal. */
export function alternarModo(vinculo: Vinculo, modo: ModoVinculo): Vinculo {
  return { ...vinculo, modo, existenteId: null, resumen: null, datos: datosVacios() };
}

/** Deja como principal solo al renglón indicado; devuelve una lista nueva. */
export function elegirPrincipal(lista: readonly Vinculo[], indice: number): Vinculo[] {
  return lista.map((vinculo, i) => ({ ...vinculo, principal: i === indice }));
}

function esFechaValida(fecha: string): boolean {
  const instante = new Date(`${fecha}T00:00:00Z`);
  return (
    FORMATO_FECHA.test(fecha) &&
    !Number.isNaN(instante.getTime()) &&
    instante.toISOString().startsWith(fecha)
  );
}

function hayRepetidos(valores: readonly string[]): boolean {
  return new Set(valores).size !== valores.length;
}

/** Problemas de los datos escritos de una persona nueva, según sea apoderado (correo de acceso) o estudiante (género). */
function erroresDePersonaNueva(tipo: TipoVinculo, indice: number, d: DatosVinculo): ErrorVinculo[] {
  const errores: ErrorVinculo[] = [];
  const falta = (campo: string, mensaje: string): void => {
    errores.push({ indice, campo, mensaje });
  };
  if (!d.nombres.trim()) {
    falta('nombres', 'Debe ingresar los nombres.');
  }
  if (!d.apellidoPaterno.trim()) {
    falta('apellidoPaterno', 'Debe ingresar el apellido paterno.');
  }
  if (!FORMATO_DNI.test(d.dni.trim())) {
    falta('dni', 'El DNI debe contener exactamente 8 dígitos.');
  }
  if (!esFechaValida(d.fechaNacimiento.trim())) {
    falta('fechaNacimiento', 'La fecha de nacimiento debe tener el formato AAAA-MM-DD.');
  }
  if (tipo === 'apoderados' && !FORMATO_CORREO.test(d.correoAcceso.trim())) {
    falta('correoAcceso', 'Debe ingresar un correo de acceso válido.');
  }
  if (tipo === 'estudiantes' && !d.genero) {
    falta('genero', 'Debe elegir el género.');
  }
  if (tipo === 'estudiantes' && d.correo.trim() && !FORMATO_CORREO.test(d.correo.trim())) {
    falta('correo', 'El correo de contacto no es válido.');
  }
  return errores;
}

function erroresDeRenglon(tipo: TipoVinculo, vinculo: Vinculo, indice: number): ErrorVinculo[] {
  const errores: ErrorVinculo[] = [];
  if (vinculo.modo === 'EXISTENTE') {
    if (!vinculo.existenteId) {
      const quien = tipo === 'apoderados' ? 'al apoderado' : 'al estudiante';
      errores.push({ indice, campo: 'existente', mensaje: `Busque y elija ${quien}.` });
    }
  } else {
    errores.push(...erroresDePersonaNueva(tipo, indice, vinculo.datos));
  }
  if (!vinculo.parentesco) {
    errores.push({ indice, campo: 'parentesco', mensaje: 'Debe elegir el parentesco.' });
  }
  return errores;
}

function erroresDeLista(tipo: TipoVinculo, lista: readonly Vinculo[]): ErrorVinculo[] {
  const general = (mensaje: string): ErrorVinculo => ({ indice: -1, campo: 'lista', mensaje });
  const errores: ErrorVinculo[] = [];
  const ids = lista.flatMap((v) => (v.existenteId ? [v.existenteId] : []));
  const dnis = lista.flatMap((v) => (v.modo === 'NUEVO' ? [v.datos.dni.trim()] : []));
  if (hayRepetidos(ids)) {
    errores.push(
      general(
        tipo === 'apoderados'
          ? 'Un apoderado no puede repetirse.'
          : 'Un estudiante no puede repetirse.',
      ),
    );
  }
  if (hayRepetidos(dnis)) {
    errores.push(general('Dos personas nuevas no pueden tener el mismo DNI.'));
  }
  if (tipo === 'apoderados') {
    const principales = lista.filter((v) => v.principal).length;
    if (principales === 0) {
      errores.push(general('Elija quién es el apoderado principal.'));
    }
    if (principales > 1) {
      errores.push(general('Elija un solo apoderado principal.'));
    }
  }
  return errores;
}

/**
 * Problemas de la lista de vínculos: de cada renglón por separado y de la lista entera (al menos un
 * apoderado, un solo principal, sin repetidos). Los apoderados de un estudiante son obligatorios; los
 * estudiantes a cargo de un apoderado son opcionales. Vacío si todo está bien.
 */
export function validarVinculos(tipo: TipoVinculo, lista: readonly Vinculo[]): ErrorVinculo[] {
  if (tipo === 'apoderados' && lista.length === 0) {
    return [{ indice: -1, campo: 'lista', mensaje: 'Debe asociar al menos un apoderado.' }];
  }
  const porRenglon = lista.flatMap((vinculo, indice) => erroresDeRenglon(tipo, vinculo, indice));
  return [...porRenglon, ...erroresDeLista(tipo, lista)];
}

/** Texto sin espacios sobrantes, o `undefined` si queda vacío, para no enviar campos vacíos. */
function opcional(valor: string): string | undefined {
  const limpio = valor.trim();
  return limpio === '' ? undefined : limpio;
}

/** Datos comunes de la persona nueva tal como viajan al servidor. */
function datosBase(d: DatosVinculo) {
  return {
    nombres: d.nombres.trim(),
    apellidoPaterno: d.apellidoPaterno.trim(),
    apellidoMaterno: opcional(d.apellidoMaterno),
    dni: d.dni.trim(),
    fechaNacimiento: d.fechaNacimiento.trim(),
    telefono: opcional(d.telefono),
  };
}

/** Quita las claves con `undefined` para que el cuerpo solo lleve lo que se escribió. */
function sinVacios<T extends object>(objeto: T): T {
  return Object.fromEntries(Object.entries(objeto).filter(([, valor]) => valor !== undefined)) as T;
}

/** Cuerpo de los apoderados de un estudiante; el parentesco ya viene validado. */
export function aPayloadApoderados(lista: readonly Vinculo[]): VinculoConApoderadoPayload[] {
  return lista.map((v) => {
    const parentesco = v.parentesco as Parentesco;
    if (v.modo === 'EXISTENTE') {
      return { apoderadoId: v.existenteId as string, parentesco, esPrincipal: v.principal };
    }
    const nuevo = sinVacios({ ...datosBase(v.datos), correoAcceso: v.datos.correoAcceso.trim() });
    return { nuevo, parentesco, esPrincipal: v.principal };
  });
}

/** Cuerpo de los estudiantes a cargo de un apoderado; el parentesco ya viene validado. */
export function aPayloadEstudiantes(lista: readonly Vinculo[]): VinculoConEstudiantePayload[] {
  return lista.map((v) => {
    const parentesco = v.parentesco as Parentesco;
    if (v.modo === 'EXISTENTE') {
      return { estudianteId: v.existenteId as string, parentesco, esPrincipal: v.principal };
    }
    const nuevo = sinVacios({
      ...datosBase(v.datos),
      genero: v.datos.genero,
      correo: opcional(v.datos.correo),
    });
    return { nuevo, parentesco, esPrincipal: v.principal };
  });
}

/** Si el responsable ya eligió o escribió algo en la lista; sirve para pedir confirmación al salir. */
export function hayDatosEnVinculos(lista: readonly Vinculo[]): boolean {
  return lista.some(
    (v) =>
      v.existenteId !== null ||
      v.parentesco !== '' ||
      Object.values(v.datos).some((valor) => valor.trim() !== ''),
  );
}
