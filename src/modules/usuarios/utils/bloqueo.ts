import type { OpcionesConfirmacion } from '@/shared/stores/useConfirmacionStore';

import type { AccionBloqueo } from '../types/usuarios';

/** Frase, en «usted», de cada motivo por el que no se puede bloquear o desbloquear; sin motivo no hay frase. */
const TEXTO_DE_MOTIVO: Record<string, string> = {
  CUENTA_PROPIA: 'No puede bloquear su propia cuenta.',
  ULTIMO_ADMINISTRADOR: 'Es el único administrador activo: no se puede bloquear.',
};

const MOTIVO_GENERICO = 'No se puede cambiar el estado de esta cuenta.';

export function textoMotivoBloqueo(motivo: string | null): string {
  return motivo === null ? '' : (TEXTO_DE_MOTIVO[motivo] ?? MOTIVO_GENERICO);
}

/**
 * Textos de la ventana de confirmación. Bloquear es una acción de peligro; si dejaría al colegio sin
 * Director activo, se suma el aviso al mensaje sin impedir confirmar.
 */
export function textosConfirmacion(
  accion: AccionBloqueo,
  nombre: string,
  avisaSinDirector: boolean,
): OpcionesConfirmacion {
  if (accion === 'DESBLOQUEAR') {
    return {
      titulo: `¿Desbloquear a ${nombre}?`,
      mensaje:
        'Podrá volver a iniciar sesión con su contraseña actual. Si aún no cambió su contraseña temporal, deberá cambiarla en su primer acceso.',
      textoConfirmar: 'Desbloquear usuario',
      textoCancelar: 'Cancelar',
    };
  }
  const base =
    'No podrá iniciar sesión y se cerrará la sesión que tenga abierta. Usted podrá desbloquearla cuando quiera.';
  return {
    titulo: `¿Bloquear a ${nombre}?`,
    mensaje: avisaSinDirector ? `${base} El colegio se quedará sin Director activo.` : base,
    textoConfirmar: 'Bloquear usuario',
    textoCancelar: 'Cancelar',
    peligro: true,
  };
}
