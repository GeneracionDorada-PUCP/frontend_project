import { http } from '@/shared/api/http';
import type {
  ComprobantePago,
  ConfirmacionPago,
  SesionPago,
} from '@/modules/financiero/types/Pago';

/** Abre la sesión de pago de un cobro y devuelve la URL de la pasarela. */
async function iniciarPago(obligacionId: string): Promise<SesionPago> {
  const respuesta = await http.post<SesionPago>(`/pagos/cobros/${obligacionId}/sesion`);
  return respuesta.data;
}

/** Confirma el pago al volver de la pasarela; si está pagado devuelve el comprobante. */
async function confirmarPago(sesionId: string): Promise<ConfirmacionPago> {
  const respuesta = await http.get<ConfirmacionPago>(
    `/pagos/sesiones/${encodeURIComponent(sesionId)}/confirmacion`,
  );
  return respuesta.data;
}

async function obtenerComprobante(id: string): Promise<ComprobantePago> {
  const respuesta = await http.get<ComprobantePago>(`/pagos/comprobantes/${id}`);
  return respuesta.data;
}

/**
 * Servicio de pagos en línea con la pasarela (AD-H06, AD-H09).
 */
export const pagoService = {
  iniciarPago,
  confirmarPago,
  obtenerComprobante,
};
