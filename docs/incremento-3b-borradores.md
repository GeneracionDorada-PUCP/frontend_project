# Incremento 3B: creación de entregables como borrador

## Contrato revisado

Se inspeccionó el código local de NestJS en `../backend_project`, sin modificarlo ni escribir en la base de datos:

- `src/modules/academico/entregables/api/dto/create-entregable.dto.ts`: admite `estado` opcional con `BORRADOR`, `HABILITADO` o `CERRADO`.
- `src/modules/academico/entregables/aplicacion/entregables.service.ts`: `create` persiste el estado recibido y utiliza `BORRADOR` como predeterminado. `findAll` solo filtra por estado cuando se solicita; por tanto, el GET del listado de AC09 incluye borradores.
- `src/modules/academico/entregables/dominio/entregable.entity.ts`: devuelve el estado persistido en la respuesta.

El flujo usa el POST existente `/api/entregable` con `estado: 'BORRADOR'`. El mapeador conserva los estados reales; `EntregableEstado.vue` muestra «Borrador», «Publicado» o «Cerrado» con los estilos existentes. Pinia ya espera la respuesta antes de agregar el registro y cerrar la confirmación. Si falla el POST, conserva los datos de revisión y muestra el error, permitiendo reintentar.

No se modificaron los campos ni las validaciones del formulario, el store, los endpoints, Axios, la barra 3A o el cálculo de AC10. El resumen del backend continúa incluyendo las raíces sin filtrar por estado, tal como antes de este incremento.

## Archivos del incremento

Rutas relativas a `src/modules/academico/`:

| Archivo                                             | Cambio                                                                                                        |
| --------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| `components/entregables/EntregableConfirmacion.vue` | Revisión, aviso y botón para guardar borrador.                                                                |
| `services/entregablesService.ts`                    | Envía explícitamente `BORRADOR` al crear.                                                                     |
| `types/Entregable.ts`                               | Conserva los valores reales del estado.                                                                       |
| `utils/entregablesApiMapper.ts`                     | Deja de convertir `HABILITADO` en `PUBLICADO`.                                                                |
| `components/entregables/EntregableEstado.vue`       | Traduce los estados reales a etiquetas visuales.                                                              |
| `__tests__/RegistroEntregables.spec.ts`             | Creación, espera, errores, reintento, cancelación, nueva instancia de Pinia y etiquetas en tarjeta y detalle. |
| `__tests__/entregablesApiService.spec.ts`           | Preservación de los tres estados reales.                                                                      |
| `__tests__/EntregablePonderaciones.spec.ts`         | Ajuste del estado de la fixture al contrato real.                                                             |
| `__tests__/CalificacionesRegresion.spec.ts`         | Verifica que el listado de notas sigue excluyendo borradores.                                                 |

Se agregó este documento con el diagnóstico y la prueba manual. Los archivos del incremento 3A que ya estaban modificados en el espacio de trabajo se conservaron sin cambios adicionales.

## Validación automatizada

- `npm run type-check`: correcto.
- `npm run build`: correcto.
- ESLint limitado a los nueve archivos TypeScript/Vue del incremento: correcto.
- `npx vitest run src/modules/academico/__tests__`: 80 pruebas correctas en 10 archivos, incluyendo las pruebas existentes de AC10, navegación y barra 3A.
- `git diff --check`: correcto.

En PowerShell se ejecutaron `npm.cmd` y `npx.cmd` para utilizar los lanzadores de Windows sin cambiar la política de ejecución de scripts.

## Incompatibilidad pendiente en el backend de notas

`CalificacionesView.vue` excluye `BORRADOR` de las evaluaciones disponibles y el listado de progreso del backend también los excluye. Se conserva ese comportamiento.

Sin embargo, en `src/modules/academico/calificaciones/aplicacion/calificaciones.service.ts`, `obtener` busca el entregable por ID sin validar su estado. `guardar` utiliza `obtener` y tampoco rechaza explícitamente `BORRADOR`. Por ello, ocultar borradores en el listado no garantiza que el backend impida calificarlos mediante una petición directa por ID. Debe resolverse en un incremento posterior; no se cambiaron Registro de notas ni el backend y no se hicieron peticiones para probar esa escritura.

## Prueba de persistencia real para ejecutar por el usuario

Esta prueba crea un registro real. Queda preparada y sin ejecutar por el agente; realizarla únicamente con un curso, periodo y contenido autorizados.

1. Iniciar sesión como docente y entrar a Registro de entregables de un curso asignado con periodo abierto. Abrir las herramientas del navegador, pestaña Red, y conservar el registro de peticiones.
2. Pulsar «Crear entregable», completar nombre y descripción con contenido autorizado, y dejar la fecha vacía o indicar una fecha válida. Comprobar que el peso inicial sigue siendo 1.
3. Pulsar «Continuar». Revisar los datos, el botón «Guardar borrador» y el aviso de que todavía no estará disponible para registrar notas. «Volver a editar» debe conservar los valores.
4. Pulsar una sola vez «Guardar borrador». Verificar que el POST `/api/entregable` incluye los IDs del curso y periodo seleccionados, `entregablePadreId: null`, los campos completados, `pesoComponente: 1` y `estado: 'BORRADOR'`.
5. Comprobar respuesta HTTP 201 con un ID real y `estado: 'BORRADOR'`. El modal debe cerrarse después de la respuesta; la tarjeta debe mostrar «Borrador» y su detalle debe conservar esa etiqueta. Curso y periodo deben mantenerse seleccionados.
6. Recargar la página. Verificar en el GET `/api/entregable` del mismo contexto que el registro conserva su ID y `estado: 'BORRADOR'`, y que sigue apareciendo en el listado y detalle.
7. Comprobar que los entregables existentes con `HABILITADO` muestran «Publicado» y los `CERRADO` muestran «Cerrado». No deben aparecer nuevas acciones de publicar, editar o eliminar.
8. Abrir Evaluaciones y notas del mismo curso: el borrador no debe ofrecerse para registrar notas. No intentar guardar calificaciones para este registro.
9. Para comprobar un fallo sin crear otro registro, volver a preparar una creación y bloquear únicamente la URL exacta del POST de entregables con las herramientas del navegador antes de confirmar. Debe mostrarse el error, conservarse la revisión y habilitarse nuevamente el botón. Cancelar y retirar el bloqueo; no reintentar el POST salvo que se autorice otro registro.

Las pruebas automatizadas utilizan únicamente el servidor en memoria ya existente en la carpeta de tests. Recuperar un registro con una nueva instancia de Pinia verifica el flujo de lectura, pero no acredita persistencia real en PostgreSQL. Los pasos anteriores comprueban esa persistencia con el backend en ejecución.
