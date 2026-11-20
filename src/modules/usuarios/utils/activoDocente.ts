import type { OpcionesConfirmacion } from '@/shared/stores/useConfirmacionStore';

/** Texto de la opción del menú: inactivar al docente activo, o activar al inactivo. */
export function etiquetaAccionActivo(activoAhora: boolean): string {
  return activoAhora ? 'Inactivar docente' : 'Activar docente';
}

/**
 * Textos de la ventana de confirmación. Inactivar (por ejemplo, por una licencia) limita lo que el docente puede
 * hacer sin quitarle el acceso ni liberar lo que ya tiene asignado: eso se cambia a mano.
 */
export function textosConfirmacionActivo(nombre: string, inactivar: boolean): OpcionesConfirmacion {
  if (inactivar) {
    return {
      titulo: `¿Inactivar a ${nombre}?`,
      mensaje:
        'Mientras esté inactivo, podrá iniciar sesión y ver su horario, pero no podrá registrar calificaciones ni asistencia, ni recibir clases o tutorías nuevas. Sus clases y su tutoría actuales no se liberan solas: cámbielas desde el armado de horarios y la configuración de secciones. Usted podrá activarlo de nuevo cuando quiera.',
      textoConfirmar: 'Inactivar docente',
      textoCancelar: 'Cancelar',
      peligro: true,
    };
  }
  return {
    titulo: `¿Activar a ${nombre}?`,
    mensaje:
      'Al activarlo, volverá a poder registrar calificaciones y asistencia, y a recibir clases y tutorías.',
    textoConfirmar: 'Activar docente',
    textoCancelar: 'Cancelar',
  };
}
