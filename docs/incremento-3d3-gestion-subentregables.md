# Incremento 3D.3 — Detalle y gestión de subentregables

Implementación de frontend para revisión visual y funcional. No se considera cerrado el incremento hasta la revisión del usuario.

## Diagnóstico y contratos conservados

El árbol de 3D.1 ya construía las relaciones mediante `id` y `entregablePadreId`, conservaba la expansión y permitía consultar descendientes. La creación de 3D.2 ya reutilizaba el formulario y comprobaba las restricciones de creación. No se duplicaron estos mecanismos.

El formulario, la confirmación de eliminación, el store y los servicios de 3C ya soportaban PATCH/DELETE por ID. La limitación estaba en `RegistroEntregablesView.vue`: buscaba los objetivos de edición y eliminación exclusivamente entre las raíces. El detalle tampoco exponía estas acciones. Ahora resuelve ambos objetivos en el mapa de la jerarquía válida del curso y periodo actuales.

Se reutilizan sin cambiar sus contratos:

- `PATCH /entregable/:id`: título, descripción y fecha límite opcional, con el mapeador existente. Para limpiar la fecha se conserva el alias `fecha_limite: null` que el servicio ya utilizaba debido al coalescente del backend.
- `DELETE /entregable/:id`: borrado lógico individual.
- Listado por asignación/periodo y resumen de ponderaciones existentes.
- Contexto compartido del Periodo 1 y permiso de escritura del año/periodo activos.

No se consultó PostgreSQL ni se ejecutaron peticiones a la API real. Las operaciones de las pruebas utilizan Axios simulado y registros en memoria.

## Comportamiento implementado

### Detalle y navegación

El encabezado muestra primero el breadcrumb, después una etiqueta secundaria y el nombre real en un `h2` destacado de consulta. Incluye estado, nivel y condición de raíz/padre/hoja. El contenido se organiza en información general, contexto académico, jerarquía y ponderación, evitando repetir el título y estado.

`EntregableRuta.vue` reutiliza la ruta obtenida por los identificadores reales. Elimina repeticiones por ID, conserva nombres iguales de nodos distintos y ofrece botones nativos para los ancestros. El nodo actual usa `aria-current`. Navegar actualiza el mismo modal, enfoca el título y lleva el contenido al inicio. Las rutas extensas admiten saltos de línea y desplazamiento; los estilos preservan el foco visible. No se fija un máximo de cinco niveles en la navegación.

El padre inmediato y los hijos directos son navegables. Cada hijo muestra estado y peso. La participación en el padre se presenta únicamente cuando el resumen de la API proporciona `porcentajeEnPadre` para ese ID; el frontend no calcula una contribución alternativa.

El pie reutiliza la distribución institucional con contenido desplazable y acciones separadas: editar, eliminar, agregar hijo según permisos y cerrar. No incorpora publicación.

### Edición

Desde el detalle de cualquier BORRADOR del contexto editable se abre el formulario de 3C. Ruta, padre, nivel, curso y periodo son información de consulta. Solo se envían título, descripción y fecha; no se envían peso, estado, competencia ni relaciones.

El nodo se actualiza tras la respuesta satisfactoria del PATCH. Se conserva la rama expandida y se regresa al detalle editado, con acceso a su padre. Cancelar restaura el detalle y conserva el borrador local del formulario. Un error mantiene los campos y el mensaje para poder reintentar. El flujo existente desde la tarjeta raíz sigue regresando al listado.

### Eliminación

Desde el detalle se reutiliza la confirmación de 3C, añadiendo ruta, padre, nivel y aviso explícito de borrado lógico. Cancelar regresa al nodo original. La confirmación informa que el servidor impide eliminar nodos con hijos activos o evidencias; esas dependencias se validan en DELETE y no se elimina ninguna rama automáticamente.

El store retira únicamente el ID confirmado por el servidor y refresca el resumen mediante su comportamiento existente. La vista vuelve al padre inmediato, cuyos hijos, contador y condición de hoja se actualizan reactivamente. Eliminar una raíz regresa al listado.

Un 403, 404 o 409 conserva los registros y la confirmación, con el mensaje interpretado por el manejo de errores existente. Durante la petición se bloquean confirmaciones repetidas y cancelación. Un fallo posterior del resumen no repite DELETE: se cierra la confirmación, se conserva el resultado persistido y se muestra el error de lectura. `actualizarListado()` permite reintentar únicamente consultas.

Cambiar de curso mientras hay una operación pendiente cierra los modales; las protecciones de contexto/versionado existentes impiden aplicar su respuesta al nuevo curso.

## Restricciones reales de NestJS y dependencias pendientes

Se inspeccionaron el controlador, `UpdateEntregableDto`, `CreateEntregableDto` y `EntregablesService` de `backend_project/src/modules/academico/entregables`:

| Operación | Validaciones comprobadas en el código |
| --- | --- |
| PATCH | JWT/roles en controlador, UUID, DTO parcial del de creación, existencia no eliminada, propiedad docente sobre la asignación actual y sobre una nueva asignación si cambia; claves foráneas/peso si se envían; ciclos al cambiar padre. |
| DELETE | JWT/roles, UUID, existencia no eliminada y propiedad docente; 409 por cualquier evidencia asociada o por hijos directos no eliminados; actualización de `fecha_eliminacion`. |

Director y administrador tienen la excepción de propiedad definida por el servicio. No se alteró ese permiso.

Incompatibilidades que se deben coordinar con backend antes de ampliar publicación en 3E:

- PATCH y DELETE **no comprueban explícitamente BORRADOR ni periodo abierto/año activo**. Estas restricciones están aplicadas por el frontend y store; no constituyen una garantía frente a una petición directa. No se modificó NestJS por la restricción de alcance.
- PATCH no prohíbe explícitamente cambiar datos pedagógicos de un padre BORRADOR con descendientes HABILITADOS. Se conserva ese comportamiento; no se inventó una regla adicional.
- No hay validación específica de notas en estos dos métodos. DELETE cuenta evidencias; el listado no proporciona contadores de notas/evidencias para decidir todas las dependencias en la interfaz.
- No hay una validación adicional de competencia exclusivamente en hojas dentro de estos dos métodos. Esta edición no cambia competencia ni jerarquía; conserva los identificadores existentes y las restricciones frontend de creación previas.
- El resumen Prisma incluye raíz y cuatro niveles de descendientes. El listado y la navegación no comparten ese límite; más allá de los datos de resumen disponibles no se muestra una contribución calculada localmente. No se cambió la consulta ni el algoritmo de ponderación.

No se implementó publicación condicionada ni se definieron sus nuevas reglas.

## Archivos de esta intervención

- `src/modules/academico/components/entregables/EntregableDetalle.vue`: presentación, accesibilidad, navegación y acciones.
- `src/modules/academico/components/entregables/EntregableRuta.vue` (nuevo): breadcrumb reutilizable.
- `src/modules/academico/components/entregables/EntregableFormulario.vue`: contexto jerárquico de edición, sin alterar creación.
- `src/modules/academico/components/entregables/EntregableEliminarConfirmacion.vue`: contexto y advertencia de eliminación.
- `src/modules/academico/views/RegistroEntregablesView.vue`: resolución de cualquier nodo válido, permisos y retorno de modales.
- `src/modules/academico/types/EntregablesApi.ts`: descripción opcional de subentregables ya presentes en la respuesta del resumen; sin cambiar DTO de escritura ni backend.
- `src/modules/academico/__tests__/DetalleJerarquico.spec.ts` (nuevo).
- `src/modules/academico/__tests__/GestionSubentregables.spec.ts` (nuevo).
- Este documento.

Se preservaron los cambios locales que ya existían al comenzar. No se modificaron en esta intervención Registro de notas, rutas, sidebar, autenticación, servicios de escritura, store, fórmulas, Prisma ni NestJS.

## Verificación

- Fase de detalle: 8 pruebas nuevas de encabezado, niveles 1/2/5/6, navegación por ID en el mismo modal, foco, nombres extensos, deduplicación y contribución recibida de API.
- Fase de edición: 34 pruebas aprobadas entre gestión de descendientes y regresión de borradores raíz.
- Fase de eliminación: 76 pruebas aprobadas entre gestión de descendientes, borradores raíz y creación de subentregables.
- Verificación académica completa: `npm.cmd run test:unit -- --run src/modules/academico/__tests__`: **204 pruebas aprobadas en 17 archivos**, incluyendo Registro de notas, periodo compartido, Mis cursos, creación raíz/hijos, jerarquía y AC10. Se agregaron 29 pruebas en dos archivos.
- `npm.cmd run build`: correcto; ejecuta `vue-tsc --build` y `vite build`.
- ESLint localizado sobre los ocho archivos TypeScript/Vue de esta intervención: correcto, sin errores ni advertencias.

La cobertura nueva comprueba PATCH/DELETE con ID correcto, conservación de campos ajenos, cancelación, errores 403/404/409, rechazo por hijos/evidencias, ausencia de eliminación recursiva/optimista, bloqueo de duplicados, regreso al padre, resumen fallido tras DELETE, estados HABILITADO/CERRADO, periodo cerrado y navegación de curso durante una petición pendiente.

Las pruebas de componentes se ejecutaron con jsdom; no sustituyen una inspección visual en navegador. Queda pendiente la revisión del usuario en escritorio y móvil, especialmente el espacio del encabezado con títulos extensos y el comportamiento nativo de foco/scroll del diálogo. No se realizaron escrituras reales, commits, push ni cambios de rama.
