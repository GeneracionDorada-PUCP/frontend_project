
import { http } from '@/shared/api/http';

import type {
    AnioEscolarFinanciero,
    ConfiguracionFinanciera,
    GuardarConfiguracionFinanciera,
} from '../types/ConfiguracionFinanciera';

/**
 * Obtiene todos los años escolares registrados.
 */
async function listarAniosEscolares(): Promise<AnioEscolarFinanciero[]> {
    const respuesta = await http.get<AnioEscolarFinanciero[]>(
        '/anio-escolar',
    );

    return respuesta.data;
}

/**
 * Obtiene la configuración financiera de un año escolar.
 */
async function obtenerConfiguracionFinanciera(
    anioEscolarId: string,
): Promise<ConfiguracionFinanciera> {
    const respuesta = await http.get<ConfiguracionFinanciera>(
        `/configuracion-financiera/${anioEscolarId}`,
    );

    return respuesta.data;
}

/**
 * Registra o actualiza la configuración financiera.
 */
async function guardarConfiguracionFinanciera(
    anioEscolarId: string,
    datos: GuardarConfiguracionFinanciera,
): Promise<ConfiguracionFinanciera> {
    const respuesta = await http.put<ConfiguracionFinanciera>(
        `/configuracion-financiera/${anioEscolarId}`,
        datos,
    );

    return respuesta.data;
}

export const configuracionFinancieraService = {
    listarAniosEscolares,
    obtenerConfiguracionFinanciera,
    guardarConfiguracionFinanciera,
};
