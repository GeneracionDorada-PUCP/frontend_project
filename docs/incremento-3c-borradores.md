# Incremento 3C: edición y eliminación lógica de borradores

## Diagnóstico del backend local

Se inspeccionaron los controladores, DTO, entidades y servicio de `../backend_project/src/modules/academico/entregables`, sin modificar el backend ni ejecutar escrituras reales.

- `PATCH /api/entregable/:id` recibe `UpdateEntregableDto`, que hereda `PartialType(CreateEntregableDto)`. Admite título, descripción, fecha, contexto, estado y peso. El frontend usa únicamente título, descripción y fecha para la edición pedagógica.
- `update` exige que exista un entregable activo, valida la propiedad del docente, claves relacionadas y peso cuando corresponde, y rechaza una descripción vacía. Devuelve la entidad persistida.
- `DELETE /api/entregable/:id` valida existencia y propiedad. Devuelve 409 si existen evidencias o hijos activos. Actualiza `fecha_eliminacion` y devuelve la entidad; no elimina físicamente ni recorre descendientes.
- Las consultas de activos y el resumen de ponderaciones excluyen registros con `fecha_eliminacion`.
- Los dos endpoints mantienen los guards JWT, roles y validación UUID existentes. No se cambiaron autenticación ni permisos.

### Incompatibilidades pendientes de corrección en el servidor

1. **Falta la restricción por estado:** en el código inspeccionado, `update` y `remove` no rechazan `HABILITADO` o `CERRADO`. La interfaz, sus manejadores y Pinia restringen estas acciones a `BORRADOR`, pero eso no protege el API de solicitudes directas ni de un cambio concurrente de estado. Queda pendiente coordinar con backend una validación del estado persistido, idealmente atómica con la escritura, sin bloquear indebidamente la operación separada de pesos de AC10. No se considera resuelta esta regla de seguridad por ocultar botones.
2. **Fecha nula en PATCH:** `update` utiliza `datos.fechaLimite ?? datos.fecha_limite` y solo escribe si el resultado es distinto de `undefined`. Por ello, `{ fechaLimite: null }` no quita la fecha. El DTO también admite `fecha_limite`; se utiliza exclusivamente `{ fecha_limite: null }` al vaciarla, y `fechaLimite` cuando hay una fecha. Debe coordinarse una corrección del backend para respetar el `null` explícito de camelCase. No se envían valores vacíos o formatos ajenos al DTO.
3. Se conserva el hallazgo de 3B sobre notas por ID. Registro de notas y su backend no forman parte de este incremento.

## 3C.1: edición

La tarjeta agrega «Editar» solamente para el estado real `BORRADOR`. El formulario existente incorpora un modo de edición con precarga de los campos y normalización de la fecha ISO a `YYYY-MM-DD`. Mantiene nombre y descripción obligatorios; el peso actual es de solo lectura. Su acción final es «Guardar cambios»; la creación conserva su revisión y «Guardar borrador» de 3B.

El PATCH lleva el ID en la ruta y únicamente `titulo`, `descripcion` y la fecha. No incluye peso, estado, contexto, competencia, padre ni identificadores en el cuerpo. Pinia espera la respuesta antes de reemplazar el registro y consulta nuevamente el resumen para actualizar los nombres de la leyenda. No reconstruye fórmulas ni porcentajes.

Cancelar deja el registro persistido intacto y conserva los valores locales para reabrir ese borrador en el mismo contexto. Los valores pendientes se descartan al cambiar de curso o periodo y al completar el guardado o la eliminación. Si falla el servidor, el formulario permanece abierto con sus valores y el error. Durante el guardado se bloquean campos, cancelación y envíos repetidos. Las respuestas tardías no actualizan el contexto al que se acaba de navegar.

**Validación antes de iniciar 3C.2:** type-check, build, ESLint localizado y 92 pruebas correctas en 11 archivos. Se corrigieron durante la validación un tipo auxiliar y una aserción de texto de las pruebas, sin cambiar el comportamiento funcional.

## 3C.2: eliminación lógica

La tarjeta agrega «Eliminar» solo para `BORRADOR` y usa la variante destructiva institucional. Un modal independiente identifica nombre, estado, curso y periodo, explica que dejará de aparecer entre los activos y solicita «Confirmar eliminación». El foco inicial se dirige a «Cancelar». Cerrar, Escape o cancelar antes de confirmar no envían DELETE.

Tras la respuesta satisfactoria de DELETE, Pinia retira el registro activo y consulta el resumen del backend; los contadores y la barra existente se actualizan con esos datos. El detalle y los datos temporales del borrador eliminado se cierran o descartan. No se borran descendientes ni se realizan actualizaciones optimistas.

Los errores 403, 404, 409, red y servidor conservan el registro y la confirmación; se utiliza el intérprete de errores existente. Los conflictos por hijos o evidencias muestran el mensaje del servidor. El guardado en curso bloquea cancelación y confirmaciones repetidas. Si DELETE ya terminó pero falla la consulta del resumen, no se ofrece repetir la eliminación: el elemento se retira, el modal se cierra y se muestra el error separado del resumen.

La edición y eliminación pedagógicas se restringen por estado. No se agregó una restricción nueva por estado del periodo que el backend no aplica a estas operaciones. Creación y AC10 conservan sus restricciones actuales del periodo académico.

## Archivos

Rutas relativas a `src/modules/academico/`:

| Archivo                                                     | Cambio                                                                       |
| ----------------------------------------------------------- | ---------------------------------------------------------------------------- |
| `views/RegistroEntregablesView.vue`                         | Coordina edición, cancelación, confirmación y limpieza del detalle/contexto. |
| `components/entregables/EntregableTarjeta.vue`              | Acciones de borrador y disposición adaptable.                                |
| `components/entregables/EntregableFormulario.vue`           | Reutiliza los campos para editar y conserva el modo de creación.             |
| `components/entregables/EntregableEliminarConfirmacion.vue` | Nuevo modal de eliminación con carga y errores.                              |
| `services/entregablesApiService.ts`                         | Adaptadores PATCH por ID y DELETE existentes.                                |
| `services/entregablesService.ts`                            | Expone edición y eliminación.                                                |
| `stores/entregablesStore.ts`                                | Respuestas confirmadas, controles de estado/contexto y recarga del resumen.  |
| `types/Entregable.ts`                                       | Payload limitado de edición pedagógica.                                      |
| `types/EntregablesApi.ts`                                   | Subconjunto del DTO real para editar.                                        |
| `utils/entregablesApiMapper.ts`                             | Lista explícita de campos, validación y alias para fecha nula.               |
| `__tests__/GestionBorradores.spec.ts`                       | Nuevas pruebas de edición y eliminación.                                     |
| `__tests__/RegistroEntregables.spec.ts`                     | Actualiza las acciones esperadas de BORRADOR.                                |
| `__tests__/fixtures/entregablesHttp.ts`                     | HTTP en memoria para PATCH y borrado lógico, exclusivo de tests.             |

Se agregó este documento. No se cambiaron los componentes de la barra 3A, fórmula, cálculo de AC10, estado visual, detalle, confirmación de creación, Registro de notas, rutas o sidebar. El detalle se actualiza mediante el registro reactivo del store.

## Validación final

- `npm run type-check`: correcto.
- `npm run build`: correcto.
- ESLint limitado a los archivos TypeScript/Vue modificados y agregados: correcto.
- `npx vitest run src/modules/academico/__tests__`: 105 pruebas correctas en 11 archivos.
- `git diff --check`: correcto.

Las pruebas cubren visibilidad por estado, precarga, descripción obligatoria, cancelación, cuerpo e ID del PATCH, fecha vacía, respuesta confirmada, errores, solicitudes duplicadas, eliminación cancelada/confirmada, los dos conflictos 409, recarga con otra instancia de Pinia, resumen fallido después de DELETE y navegación con respuestas tardías. También pasan las regresiones existentes de creación de borradores, AC10, barra 3A y navegación.

Se usaron los lanzadores `npm.cmd` y `npx.cmd` en PowerShell. Todos los HTTP de las pruebas están interceptados; no se crearon, editaron o eliminaron registros reales. La persistencia en PostgreSQL queda pendiente de la prueba manual del usuario.

## Prueba manual persistente: ejecución exclusiva del usuario

Utilizar un borrador autorizado creado específicamente para estas pruebas y sin hijos ni evidencias. No reutilizar un entregable académico real para probar eliminación.

1. Abrir Registro de entregables con una sesión Docente y el curso/periodo del borrador. En Red del navegador, conservar el registro de peticiones. Anotar el ID, estado, peso y contexto del registro.
2. Comprobar «Editar» y «Eliminar» en el borrador y su ausencia en entregables `HABILITADO` y `CERRADO`. Sus etiquetas visuales deben seguir siendo «Publicado» y «Cerrado».
3. Abrir «Editar»: verificar nombre, descripción, fecha y peso de solo lectura. Cambiar los campos, cancelar y comprobar que no hubo PATCH ni cambió la tarjeta. Reabrir: deben conservarse temporalmente los valores pendientes.
4. Vaciar la descripción y comprobar que no se envía PATCH. Completarla, cambiar nombre/fecha y pulsar «Guardar cambios» una vez.
5. Comprobar `PATCH /api/entregable/<ID>` con únicamente `titulo`, `descripcion` y `fechaLimite`. Si se quita la fecha, debe enviarse `fecha_limite: null`. Verificar que el cuerpo no contiene estado, peso, contexto, padre o competencia.
6. Comprobar respuesta satisfactoria con el mismo ID y `BORRADOR`, la tarjeta y el detalle actualizados, y el mismo curso/periodo. Recargar la página y verificar los valores recuperados desde GET. Revisar el título en la leyenda y la fórmula recibida del servidor.
7. Abrir «Eliminar»: comprobar nombre, Borrador, contexto y advertencia. Cancelar y verificar que no hubo DELETE ni desapareció el registro.
8. Para revisar errores sin una escritura adicional, bloquear la URL exacta de PATCH o DELETE en las herramientas de desarrollo. Confirmar y verificar que el formulario/modal conserva datos y muestra el error. Cancelar y retirar el bloqueo. No simular 403/409 modificando datos reales ni agregando evidencias.
9. Solo para el borrador de prueba autorizado: abrir «Eliminar» y pulsar «Confirmar eliminación» una sola vez. Verificar un DELETE al ID correcto y su respuesta satisfactoria, seguida del GET del resumen. El elemento, detalle y segmento deben desaparecer; los contadores deben reflejar el resumen del backend.
10. Recargar y verificar que el ID eliminado no aparece en el GET de activos. Confirmar el borrado lógico mediante el campo `fechaEliminacion` de la respuesta DELETE, sin ejecutar borrados físicos.
11. Los casos 403, 404, 409 por hijos/evidencias, fallos de servidor y respuestas tardías están cubiertos automáticamente con HTTP simulado. No ejecutar intentos de edición/eliminación sobre publicados para probar la falta de restricción del backend en la base compartida.

No se realizaron commits, push, merges, cambios de rama o reset. No se implementó 3D, publicación ni creación de subentregables.
