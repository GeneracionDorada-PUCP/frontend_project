# Integración AC09 / AC10: contraste del contrato

Revisión: 21 de octubre de 2026. Documento de entrada: `C:/Users/NAMS_/Downloads/apis.md`.
Backend contrastado: `C:/GENERACION_DORADA/backend_project`, rama `feat/modulos-academicos`.
El Swagger del servidor `http://localhost:3000/docs-json` confirma los endpoints del código local.
No se modificó el backend ni se ejecutaron operaciones sobre la base de datos.

## Diferencias que bloquean la conexión de las pantallas

| Operación                 | Contrato apis.md                                   | Backend local y Swagger                                                                                                                      |
| ------------------------- | -------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| Asignaciones de la sesión | GET /docentes/me/asignaciones                      | No existe. Solo /docentes/:id/asignaciones; `me` falla en ParseUUIDPipe.                                                                     |
| Listado de entregables    | GET /entregable con curso, periodo y soloPadres    | Curso y periodo disponibles. soloPadres no está implementado; filtrar raíces en el adaptador.                                                |
| Creación                  | descripcion obligatoria, fechaLimite opcional      | DTO y servicio exigen fechaLimite; descripcion es opcional. No fabricar una fecha para eludirlo.                                             |
| Resumen                   | GET /entregable/asignacion/:id/periodo/:id/resumen | No existe.                                                                                                                                   |
| Reponderación atómica     | PATCH /entregable/reponderar con items             | No existe. La ruta PATCH /entregable/:id intentaría validar reponderar como UUID. No sustituir por PATCH individuales: perderían atomicidad. |
| Titularidad docente       | Validación de propietario y 403                    | Entregables solo usa JWT y roles; el controlador no pasa el usuario al servicio. No garantiza aislamiento por propietario.                   |
| Datos de las tarjetas     | areaCurricular, estudiantesMatriculados            | No están en DocenteAsignacionEntity. Aforo no equivale a estudiantes matriculados.                                                           |
| Rango de pesos            | 0–100                                              | Backend acepta números de 0–100; AC10 existente exige enteros 1–100. Se conserva esa regla hasta acordar ampliarla.                          |

Fuentes locales: `src/modules/usuarios/docentes/api/docentes.controller.ts`,
`src/modules/usuarios/docentes/dominio/docente-asignacion.entity.ts`,
`src/modules/academico/entregables/api/entregables.controller.ts`,
`src/modules/academico/entregables/api/dto/create-entregable.dto.ts` y
`src/modules/academico/entregables/aplicacion/entregables.service.ts` del backend.

## Identidad, periodo y estados

- Axios usa VITE_API_URL=/api, añade Bearer JWT y limpia la sesión al recibir 401.
- /auth/me devuelve el ID de cuenta, no el ID docente. No sustituir /me/asignaciones por ese ID ni buscar docentes por coincidencias de nombre o correo.
- El año escolar viene en cada asignación. GET /periodo-academico?anioEscolarId=... devuelve periodos reales; el activo tiene estado ABIERTO. No derivarlo del calendario ni de IDs simulados.
- La entidad de periodo no proporciona nombre: puede mostrarse su orden y fechas reales sin asumir que es un bimestre.
- HABILITADO se representa como PUBLICADO en el modelo visual actual. BORRADOR y CERRADO se conservan; no se deben mostrar como publicados.
- El adaptador exige que el llamador decida explícitamente el estado al crear. "Confirmar y publicar" correspondería a HABILITADO; crear un borrador requiere BORRADOR.

## Preparación implementada

- DTO separados de los modelos visuales, sin any ni generación de IDs.
- Mapeadores titulo/nombre, pesoComponente/peso y estados.
- Adaptador HTTP con la instancia existente, sin repetir /api, sin simular respuestas y sin ocultar errores HTTP.
- Filtrado de raíces y contexto en la lectura; fecha opcional y descripcion obligatoria según el contrato objetivo.
- Las pantallas y Pinia conservan su implementación actual hasta confirmar un backend compatible. No hay integración real completada todavía.

## Pendiente para las siguientes etapas

1. Confirmar la carpeta/rama ya disponible o URL que implemente el contrato objetivo.
2. Obtener una sesión docente de pruebas para verificar login y titularidad, sin publicar credenciales.
3. Conectar cursos y periodos reales; luego listado, creación y finalmente resumen/reponderación.
4. Probar errores 400/401/403/404/409/422, persistencia tras recarga y aislamiento con usuarios reales autorizados.

No se puede certificar login, permisos por propietario ni persistencia con las respuestas simuladas de pruebas unitarias.
