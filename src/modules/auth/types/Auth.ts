/**
 * Informacion del usuario autenticado devuelta por los endpoints de autenticacion del backend.
 */
export interface Usuario {
  /** Identificador unico del usuario en la base de datos (UUID). */
  id: string;
  /** Nombres de pila del usuario. */
  nombres: string;
  /** Primer apellido del usuario. */
  apellidoPaterno: string;
  /** Segundo apellido del usuario (opcional en casos de un solo apellido). */
  apellidoMaterno: string | null;
  /** Correo electronico institucional registrado. */
  correo: string;
  /** Roles asignados al usuario en el sistema educativo (ej. Director, Docente). */
  roles: string[];
  /** Indica si la cuenta requiere cambio de contraseña obligatorio en primer acceso. */
  debeCambiarPassword?: boolean;
}

/**
 * Carga util enviada en la peticion de inicio de sesion (`POST /api/auth/login`).
 */
export interface LoginRequest {
  /** Correo electronico utilizado como credencial de acceso. */
  correoAcceso: string;
  /** Contrasena en texto plano que sera validada por el backend. */
  contrasena: string;
}

/**
 * Estructura de respuesta exitosa del backend al iniciar sesion (`POST /api/auth/login`).
 */
export interface LoginResponse {
  /** Token JWT de acceso emitido por el backend para autorizar peticiones subsiguientes. */
  access_token: string;
  /** Perfil y datos del usuario asociado al token generado. */
  usuario: Usuario;
  /** Indica si la cuenta requiere cambio obligatorio de credenciales. */
  debeCambiarPassword?: boolean;
}
