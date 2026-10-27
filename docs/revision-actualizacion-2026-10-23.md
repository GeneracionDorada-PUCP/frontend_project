# Revisión de actualización de backend y frontend

Fecha: 23 de octubre de 2026, America/Lima. Se comparó el backend `4730910` → `5af93fa` y el frontend `e18b5f8` → `3da70cb`, usando como base la revisión anterior de esta conversación. Ambos repositorios están ahora en `feat/modulos-academicos`; al comenzar no había cambios locales ni conflictos de Git.

## Cambios recibidos

### Registro administrativo de estudiantes

Backend, commit `3b63b02`, integrado por PR #19:

- Sustituye el cuerpo `any` por `RegistrarEstudianteAdminDto`: valida DNI, UUID de año/grado, parentesco, modo de apoderado y campos del apoderado nuevo. Transforma fechas a `Date`.
- Usa `anioEscolarId` enviado por el formulario y rechaza años inexistentes o cerrados. Elimina el año 2026 fijado en el servicio.
- Conserva los nombres de campos usados por el frontend y tipa el contrato en `DatosRegistroEstudianteAdmin`.
- Guarda fechas reales y género opcional; deja de inventar fechas y géneros. Persiste teléfono y correo del apoderado nuevo.
- Comprueba la existencia del apoderado elegido en modo EXISTENTE; en ese modo no crea otra cuenta ni devuelve credenciales nuevas.
- Busca el rol por su nombre y convierte errores de unicidad de DNI/correo en respuesta 409. Mantiene las altas relacionadas dentro de una transacción.
- Mantiene la matrícula inicial como `PENDIENTE`; la sección escogida se considera provisional hasta la aprobación.

Frontend, commit `afb7fa5`, integrado por PR #27:

- Añade fecha de nacimiento al formulario de apoderado nuevo y al cuerpo enviado a la API.
- Exige que el apoderado nuevo tenga al menos 18 años. Si se vincula uno existente, no exige volver a llenar esos datos.
- Añade un selector opcional de género del estudiante, sin valor predeterminado.
- Incluye pruebas de las nuevas validaciones.

Los modos CREAR y EXISTENTE del formulario son compatibles con el nuevo DTO. La fecha del apoderado es una nueva exigencia para crear uno: cualquier otro cliente de esa API debe enviarla también.

### Correcciones transversales del backend

Commits `706a136`, `8466b88` y `cc291b8`, integrados por PR #21:

| Cambio | Efecto visible y comprobación |
| --- | --- |
| Cuenta solo matrículas `CONFIRMADA` en listado y detalle de asignaciones del docente. | La cantidad de estudiantes de la tarjeta coincide con el criterio de Registro de notas; ya no suma pendientes ni anulados. |
| No interpreta periodos futuros `CERRADO` de un año `POR_ABRIR` como actas ya cerradas. | Permite preparar su configuración de evaluación. Mantiene los demás bloqueos por evidencias, notas y promociones, y el de periodos cerrados para años que ya no están por abrir. |
| Borra asignaciones sin clases y sin entregables al guardar el horario. | Al liberar la última clase, un curso vacío deja de aparecer asignado al docente en Académico. Si hay entregables, conserva la asignación y quita sus clases para no borrar el historial académico. |
| Bloquea la fila de asignación antes de comprobar entregables y borrarla. | La implementación incorpora protección frente a creación concurrente de entregables. Las pruebas usan dobles; no se ensayó concurrencia con PostgreSQL real. |
| Elimina el CRUD antiguo de horarios/asignaciones y archivos `.gitkeep` sobrantes. | Esos módulos ya no estaban importados por `HorariosModule` en la base comparada. El frontend actual usa `/horarios/secciones`; no se encontraron consumidores en `src` de los servicios/controladores eliminados. |

No hay cambios en el esquema/migraciones Prisma, dependencias ni servicios de Entregables o Calificaciones en este rango. Los commits de merge incorporan estos cambios; no añaden otro comportamiento funcional en los archivos revisados.

## Error encontrado y corregido durante esta revisión

El nuevo control de mayoría de edad reutilizaba `new Date('AAAA-MM-DD')`, que interpreta la fecha en UTC. En Lima, el nacimiento `2008-10-23` se convertía en el día local 22. El 22 de octubre de 2026 el formulario lo aceptaba como 18 años aunque todavía tenía 17.

Se agregó una prueba que falló antes del ajuste y cubre dos casos: cumpleaños mañana (rechazar) y cumpleaños hoy (aceptar). El cálculo ahora interpreta el nacimiento como fecha local. También beneficia al cálculo de edad del estudiante, que comparte la misma función.

Archivos modificados localmente:

- `src/modules/matricula/utils/validacionesMatricula.ts`.
- `src/modules/matricula/utils/__tests__/validacionesMatricula.spec.ts`.

## Verificación

| Comprobación | Resultado |
| --- | --- |
| Suite completa backend | 462/462 pruebas, 45 archivos. |
| Suite completa frontend antes del ajuste local | 815/815 pruebas, 67 archivos. |
| Suite completa frontend después del ajuste local | 817/817 pruebas, 67 archivos. |
| Auditoría de publicación contra el servicio backend con Prisma simulado | 19/19 pruebas. |
| Build backend | Aprobado. |
| Build frontend con comprobación de tipos, después del ajuste | Aprobado. |
| ESLint en los cuatro archivos funcionales/de pruebas frontend recibidos o modificados | Sin errores ni advertencias. |
| Oxlint en los 13 archivos backend añadidos/modificados que permanecen | Sin errores; una advertencia anterior al pull por variable `secciones` sin usar. |
| Revisión de diferencias y conflictos | Sin marcadores ni conflictos pendientes; diferencias sin errores de espacios. |

El mensaje de auditoría «base de datos caída» emitido durante la suite backend pertenece a una prueba que simula ese fallo; la prueba pasa y no corresponde a una conexión real fallida.

Comandos principales, desde el proyecto correspondiente:

```powershell
# backend_project
npm.cmd test -- --maxWorkers=4
npm.cmd run build

# frontend_project
npm.cmd run test:unit -- --run --maxWorkers=4
npx.cmd --no-install vitest run --config vitest.config.backend-audit.ts --maxWorkers=2
npm.cmd run build
```

## Pendientes que el pull no resuelve

Estos hallazgos ya existían en la base comparada; no son regresiones introducidas por esta actualización:

- El alta administrativa sigue eligiendo la primera sección del grado/año sin validar aforo; si no existe, guarda `null`. No valida la existencia/vigencia del grado ni conserva por otra vía el destino solicitado en ese caso. Puede persistir el problema de grado destino vacío para un alumno nuevo.
- La consulta masiva `RepositorioSolicitudesAuditoria.obtenerUltimasSolicitudes()` sigue buscando nombres de eventos distintos de los que guarda `registrarDecision()`. La reconstrucción de decisiones no está corregida por este pull.
- La contraseña temporal de apoderados sigue un patrón compartido; esta actualización no cambia ese mecanismo.
- La API valida que la fecha de nacimiento sea una fecha válida, pero no replica el límite de mayoría de edad que impone el frontend. La corrección local de zona horaria no agrega esa regla al backend.

Referencias backend: `src/modules/matricula/matriculas/aplicacion/gestion-matriculas.service.ts:669`, `:678`; `src/modules/matricula/matriculas/infraestructura/repositorio-solicitudes.auditoria.ts:92`; `src/modules/matricula/matriculas/api/dto/registrar-estudiante-admin.dto.ts:114`.

## Límites de la comprobación en ejecución

Durante la revisión no había un proceso escuchando en `localhost:3000`: las consultas GET de Swagger y matrícula no pudieron conectar; la consulta a través de Vite tampoco obtuvo una respuesta útil de la API. No se inició el servidor con la base compartida ni se ejecutaron altas, pagos, semillas o migraciones. Por ello no se declara resuelto el anterior 404 ni verificado un recorrido integral autenticado sobre datos reales.

Las compilaciones y las pruebas locales comprueban la compatibilidad de código y los casos cubiertos, incluidas las protecciones de entregables/notas. Para completar la comprobación operativa se debe iniciar el backend actualizado, verificar las rutas de matrícula en `/docs` y repetir el recorrido con cuentas y datos de un entorno de pruebas.

No se hizo commit ni push. El backend no tiene cambios locales; los ajustes del frontend y este informe quedan disponibles para revisión.
