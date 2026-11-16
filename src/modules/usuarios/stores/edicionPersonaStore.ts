import { defineStore } from 'pinia';
import { ref } from 'vue';

import { useErrorApi } from '@/shared/composables/useErrorApi';

import { usuariosService } from '../services/usuariosService';
import type {
  ApoderadoItem,
  DocenteItem,
  EstudianteItem,
  PayloadActualizarPersona,
  PersonaDatos,
  TipoPersona,
} from '../types/usuarios';
import { useRolesStore } from './rolesStore';

/** Quién se edita: un perfil (docente, estudiante, apoderado) o una persona sin perfil (administrativo). */
export type TipoEdicion = TipoPersona | 'administrativo';

/** Datos del formulario de edición, iguales para todos los tipos; los campos de perfil solo se usan en el suyo. */
export interface DatosEdicion {
  tipo: TipoEdicion;
  /** Identificador de la ruta: el del perfil, o el de la persona en «administrativo». */
  id: string;
  personaId: string;
  nombres: string;
  apellidoPaterno: string;
  apellidoMaterno: string;
  dni: string;
  fechaNacimiento: string;
  genero: string;
  correo: string;
  telefono: string;
  direccion: string;
  codigoDocente: string;
  fechaIngreso: string;
  activo: boolean;
  cursosIds: string[];
  codigoEstudiante: string;
}

/** Qué pasó al guardar: si además se generó la cuenta de acceso (primer correo de un docente o apoderado). */
export interface ResultadoEdicion {
  cuentaGenerada: boolean;
  correoAcceso: string | null;
}

const GENERO_POR_DEFECTO = 'Masculino';

function aFecha(valor: string | null | undefined): string {
  return valor ? new Date(valor).toISOString().slice(0, 10) : '';
}

/** Datos de formulario sin lo propio de cada perfil; el docente y el estudiante lo completan después. */
function datosBase(tipo: TipoPersona, id: string, p: PersonaDatos): DatosEdicion {
  return {
    tipo,
    id,
    personaId: p.id,
    nombres: p.nombres ?? '',
    apellidoPaterno: p.apellidoPaterno ?? '',
    apellidoMaterno: p.apellidoMaterno ?? '',
    dni: p.dni ?? '',
    fechaNacimiento: aFecha(p.fechaNacimiento),
    genero: p.genero || GENERO_POR_DEFECTO,
    correo: p.correo ?? '',
    telefono: p.telefono ?? '',
    direccion: p.direccion ?? '',
    codigoDocente: '',
    fechaIngreso: '',
    activo: true,
    cursosIds: [],
    codigoEstudiante: '',
  };
}

/** Lo propio del perfil de docente: código, fecha de ingreso, estado y cursos que puede enseñar. */
function datosDeDocente(doc: DocenteItem): Partial<DatosEdicion> {
  return {
    codigoDocente: doc.codigoDocente ?? '',
    fechaIngreso: aFecha(doc.fechaIngreso),
    activo: doc.activo ?? true,
    cursosIds:
      doc.componentesCurriculares?.map((c) => c.id) ??
      doc.docente_componente?.map((dc) => dc.componente_curricular_id) ??
      [],
  };
}

function datosDePerfil(
  tipo: TipoPersona,
  perfil: DocenteItem | EstudianteItem | ApoderadoItem,
): DatosEdicion {
  const base = datosBase(tipo, perfil.id, perfil.persona);
  if (tipo === 'docente') {
    return { ...base, ...datosDeDocente(perfil as DocenteItem) };
  }
  if (tipo === 'estudiante') {
    return { ...base, codigoEstudiante: (perfil as EstudianteItem).codigoEstudiante ?? '' };
  }
  return base;
}

/** Solo lo que cambió respecto de lo cargado; un texto opcional vaciado viaja como null para borrarlo. */
export function cambiosDePersonaSinPerfil(
  original: DatosEdicion,
  nuevo: DatosEdicion,
): PayloadActualizarPersona {
  const cambios: PayloadActualizarPersona = {};
  const obligatorios = ['nombres', 'apellidoPaterno', 'dni', 'fechaNacimiento'] as const;
  const opcionales = ['apellidoMaterno', 'telefono', 'direccion'] as const;
  for (const campo of obligatorios) {
    if (nuevo[campo].trim() !== original[campo]) {
      cambios[campo] = nuevo[campo].trim();
    }
  }
  for (const campo of opcionales) {
    if (nuevo[campo].trim() !== original[campo]) {
      cambios[campo] = nuevo[campo].trim() || null;
    }
  }
  if (nuevo.genero !== original.genero) {
    cambios.genero = nuevo.genero;
  }
  return cambios;
}

function datosPersonales(d: DatosEdicion) {
  return {
    nombres: d.nombres.trim(),
    apellidoPaterno: d.apellidoPaterno.trim(),
    apellidoMaterno: d.apellidoMaterno.trim() || undefined,
    dni: d.dni.trim(),
    fechaNacimiento: new Date(d.fechaNacimiento).toISOString(),
    genero: d.genero,
    direccion: d.direccion.trim() || undefined,
    telefono: d.telefono.trim() || undefined,
    correo: d.correo.trim() || undefined,
  };
}

/**
 * @description Estado de la pantalla «Editar persona»: carga a la persona según su tipo y guarda los
 * cambios por la vía de cada perfil, o por la edición de datos de quien no tiene perfil.
 */
// oxlint-disable-next-line max-lines-per-function -- el setup de Pinia reúne el estado y las acciones del módulo; cada acción interna sí cumple el límite.
export const useEdicionPersonaStore = defineStore('edicionPersona', () => {
  const datos = ref<DatosEdicion | null>(null);
  const cargando = ref(false);
  const guardando = ref(false);
  const { mensaje, manejarError, limpiarError } = useErrorApi();
  const roles = useRolesStore();

  async function leerPerfil(tipo: TipoPersona, id: string): Promise<DatosEdicion> {
    if (tipo === 'docente') {
      return datosDePerfil(tipo, await usuariosService.obtenerDocente(id));
    }
    if (tipo === 'estudiante') {
      return datosDePerfil(tipo, await usuariosService.obtenerEstudiante(id));
    }
    return datosDePerfil(tipo, await usuariosService.obtenerApoderado(id));
  }

  async function leerSinPerfil(personaId: string): Promise<DatosEdicion> {
    await roles.cargarAdministrativos();
    const fila = roles.administrativos.find((f) => f.personaId === personaId);
    if (!fila) {
      throw new Error(roles.error ?? 'No se encontró a la persona.');
    }
    return {
      tipo: 'administrativo',
      id: personaId,
      personaId,
      nombres: fila.nombres,
      apellidoPaterno: fila.apellidoPaterno,
      apellidoMaterno: fila.apellidoMaterno ?? '',
      dni: fila.dni,
      fechaNacimiento: aFecha(fila.fechaNacimiento),
      genero: fila.genero || GENERO_POR_DEFECTO,
      correo: fila.correoAcceso,
      telefono: fila.telefono ?? '',
      direccion: fila.direccion ?? '',
      codigoDocente: '',
      fechaIngreso: '',
      activo: true,
      cursosIds: [],
      codigoEstudiante: '',
    };
  }

  async function cargar(tipo: TipoEdicion, id: string): Promise<boolean> {
    cargando.value = true;
    limpiarError();
    datos.value = null;
    try {
      datos.value =
        tipo === 'administrativo' ? await leerSinPerfil(id) : await leerPerfil(tipo, id);
      return true;
    } catch (error) {
      manejarError(error);
      return false;
    } finally {
      cargando.value = false;
    }
  }

  async function generarCuenta(nuevo: DatosEdicion): Promise<ResultadoEdicion> {
    const correo = nuevo.correo.trim();
    try {
      const cuenta = await usuariosService.generarCredencialesPersona({
        personaId: nuevo.personaId,
        correoAcceso: correo,
        rol: nuevo.tipo === 'docente' ? 'Docente' : 'Apoderado',
        nombrePersona: `${nuevo.nombres.trim()} ${nuevo.apellidoPaterno.trim()}`,
      });
      return { cuentaGenerada: true, correoAcceso: cuenta.correoAcceso };
    } catch {
      // El perfil ya quedó actualizado; la cuenta se puede generar después.
      return { cuentaGenerada: false, correoAcceso: null };
    }
  }

  async function escribir(original: DatosEdicion, nuevo: DatosEdicion): Promise<void> {
    if (nuevo.tipo === 'administrativo') {
      const ficha = await roles.actualizarPersona(
        nuevo.personaId,
        cambiosDePersonaSinPerfil(original, nuevo),
      );
      if (!ficha) {
        throw new Error(roles.error ?? 'No se pudieron guardar los cambios.');
      }
      return;
    }
    if (nuevo.tipo === 'docente') {
      await usuariosService.actualizarDocente(nuevo.id, {
        ...datosPersonales(nuevo),
        codigoDocente: nuevo.codigoDocente.trim() || undefined,
        fechaIngreso: nuevo.fechaIngreso ? new Date(nuevo.fechaIngreso).toISOString() : undefined,
        activo: nuevo.activo,
        componentesCurricularesIds: nuevo.cursosIds,
      });
      return;
    }
    if (nuevo.tipo === 'estudiante') {
      await usuariosService.actualizarEstudiante(nuevo.id, {
        ...datosPersonales(nuevo),
        codigoEstudiante: nuevo.codigoEstudiante.trim() || undefined,
      });
      return;
    }
    await usuariosService.actualizarApoderado(nuevo.id, datosPersonales(nuevo));
  }

  /** Guarda lo editado; devuelve null si falló (el mensaje queda en `mensaje`). */
  async function guardar(nuevo: DatosEdicion): Promise<ResultadoEdicion | null> {
    const original = datos.value;
    if (!original) {
      return null;
    }
    guardando.value = true;
    limpiarError();
    try {
      await escribir(original, nuevo);
      const primerCorreo = nuevo.tipo !== 'administrativo' && nuevo.tipo !== 'estudiante';
      const generaCuenta = primerCorreo && !original.correo.trim() && nuevo.correo.trim() !== '';
      return generaCuenta
        ? await generarCuenta(nuevo)
        : { cuentaGenerada: false, correoAcceso: null };
    } catch (error) {
      manejarError(error);
      return null;
    } finally {
      guardando.value = false;
    }
  }

  return { datos, cargando, guardando, mensaje, limpiarError, cargar, guardar };
});
