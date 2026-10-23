# Presentación y usabilidad de Personal y Entregables

Trabajo realizado el 23 de octubre de 2026 en `feature/frontend-registro-entregables`, sin cambiar de rama, modificar el backend ni ejecutar operaciones contra la base compartida.

## Resultado por interfaz

### Personal Administrativo y Comunidad

- Se separan encabezado, pestañas, filtros y registros con los tokens de espaciado existentes. La búsqueda y el selector tienen etiquetas visibles y Actualizar mantiene su indicador de carga.
- Se sustituyen variables CSS inexistentes por las definidas en `shared/styles/tokens.css`. Los cambios de estilo están limitados a esta vista.
- La tabla tiene más espacio en celdas, códigos y DNI sin cortes, cursos en etiquetas y acciones con iconos y texto. En pantallas pequeñas el desplazamiento horizontal se limita al contenedor de la tabla.
- Cada pestaña tiene paginación local de 10 registros sobre sus resultados filtrados. El contador aparece exclusivamente debajo: «Mostrando X–Y de Z registros», con los controles a la derecha en escritorio y distribuidos en filas en móvil.
- Búsqueda, filtro de estado y cambio de pestaña reinician la página; si Actualizar reduce los resultados, se ajusta la página. Sin coincidencias se muestra el estado vacío y «0–0 de 0», sin números de páginas inexistentes.

### Ver detalle del entregable

- Hijos directos se presenta como tabla de nombre, estado, peso y acciones. En móvil, sus filas se organizan en bloques para evitar desbordamientos.
- Visualizar navega al hijo por su ID. Editar y Eliminar reutilizan los manejadores existentes y respetan el estado del hijo, los ancestros y el periodo. Al cancelar o guardar una edición iniciada desde una fila se recupera el detalle del padre.
- El padre inmediato se muestra como texto; debajo se encuentra «Volver al padre». La raíz conserva el mensaje de que no tiene padre. La navegación usa el árbol ya cargado, sin nuevas consultas.
- Se retiran Editar y Eliminar del pie y la sección informativa Publicación. Se mantienen el badge, Publicar con su elegibilidad original, Agregar subentregable y Cerrar.
- Se conserva el contrato anterior de eventos del detalle para otros consumidores, añadiendo eventos específicos con el hijo seleccionado.
- Se amplía el modal, se separan las secciones y se distribuye el pie en móvil. En la raíz se evita repetir el título en un breadcrumb sin ancestros.

### Confirmar publicación

- El título del modal es «Confirmar publicación». El nombre aparece una sola vez dentro del resumen, conservando la navegación existente por su ruta.
- El resumen agrupa nombre, curso/sección, periodo, peso, fecha y estados; ambos estados usan el badge existente de entregables.
- El aviso de bloqueo tiene un bloque propio con icono. Se conservan los textos funcionales, los mensajes de error y el resumen navegable de descendientes de un padre.
- Cancelar y Confirmar publicación mantienen sus manejadores, la prevención de doble envío y la protección de cierre mientras se guarda. Se reutiliza el indicador de carga de `BaseBoton`.

## Archivos funcionales

| Archivo | Motivo |
| --- | --- |
| `src/shared/components/data/BasePaginacion.vue` | Nuevo componente reutilizable de contador y navegación; no existía uno compartido. |
| `src/modules/usuarios/views/PersonalAdministrativoView.vue` | Distribución, tokens, tablas, paginación filtrada y uso de los componentes compartidos. |
| `src/modules/academico/components/entregables/EntregableDetalle.vue` | Tabla de hijos, acciones por fila, navegación al padre, pie y estilos adaptables. |
| `src/modules/academico/components/entregables/EntregablePublicarConfirmacion.vue` | Resumen, badges, aviso y distribución de confirmación. |
| `src/modules/academico/views/RegistroEntregablesView.vue` | Conecta los eventos de los hijos con las operaciones vigentes y conserva el contexto de retorno. |

Se reutilizan `PageHeader`, `BaseInput`, `BaseSelect`, `BaseBoton`, `BaseBadgeEstado`, `BaseAlerta`, `BaseEstadoVacio`, `BaseModal`, `EntregableEstado`, `EntregableRuta` y los estilos académicos existentes. No se alteran los estilos globales, el layout, el header ni el sidebar.

Durante la inspección se detectaron usos que no coincidían con los componentes compartidos: slots de iconos que `BaseBoton` no expone y propiedades/eventos antiguos para `BaseAlerta`. En esta vista se usa ahora la prop `icono`, el slot de contenido de la alerta y su evento `cerrar`, conservando las mismas operaciones y el mismo manejo de errores.

## Pruebas y verificaciones

Las pruebas actualizadas conservan las aserciones de contratos y restricciones. Solo se adaptan los accesos o textos que cambian por el pedido, por ejemplo la tabla de hijos, el título de confirmación y el retiro de la sección informativa.

Archivos de pruebas:

- `src/shared/components/data/__tests__/BasePaginacion.spec.ts`: páginas visibles acotadas y navegación.
- `src/modules/usuarios/__tests__/PersonalAdministrativoView.spec.ts`: paginación en las tres pestañas, búsqueda, filtro, recarga, ajuste de página, vacío y alerta.
- `src/modules/academico/__tests__/DetalleJerarquico.spec.ts`: texto del padre, hijos exclusivamente directos y ausencia de acciones redundantes.
- `src/modules/academico/__tests__/JerarquiaEntregablesView.spec.ts`: fila correcta al editar/eliminar, conservación del padre y bloqueos por publicación, cierre y ancestros.
- `src/modules/academico/__tests__/GestionSubentregables.spec.ts`: conserva la verificación del contrato de eventos y de los payloads existentes tras retirar los botones del pie.
- `src/modules/academico/__tests__/PublicacionEntregables.spec.ts` y `PublicacionAcciones.spec.ts`: presentación nueva, navegación y publicación con las reglas originales.

| Comprobación | Resultado |
| --- | --- |
| Suite completa frontend | 830/830 pruebas, 68 archivos. |
| Build frontend, incluyendo `vue-tsc --build` | Aprobado. |
| ESLint en los 12 archivos Vue/TypeScript añadidos o modificados | 0 errores y 0 advertencias. |
| Auditoría de publicación contra el servicio backend con Prisma simulado | 19/19. |
| Chrome: tres interfaces a 1440, 390 y 320 píxeles | Nueve combinaciones dentro del ancho de la ventana; modales dentro del viewport. |
| Navegación en Chrome | Paginación de las tres pestañas en los tres tamaños; navegación hijo → padre en el detalle móvil. |

Comandos de comprobación desde el frontend:

```powershell
npm.cmd run test:unit -- --run --maxWorkers=4
npm.cmd run build
npx.cmd --no-install vitest run --config vitest.config.backend-audit.ts --maxWorkers=2
```

La comprobación visual montó los componentes reales y el layout en un harness temporal, con servicios de prueba y el adaptador HTTP bloqueado. No se añadieron datos simulados a las pantallas de producción ni se cambiaron sus conexiones con la API. El harness y el perfil de navegador se retiran al finalizar.

## Capturas

Las capturas contienen datos exclusivamente de prueba. Las medidas y errores del navegador quedan en [resultados.json](verificacion-visual-2026-10-23/resultados.json).

| Interfaz | Escritorio | Móvil |
| --- | --- | --- |
| Personal | [1440 px](verificacion-visual-2026-10-23/personal-1440.png) | [390 px](verificacion-visual-2026-10-23/personal-390.png) |
| Detalle | [1440 px](verificacion-visual-2026-10-23/detalle-1440.png) | [390 px](verificacion-visual-2026-10-23/detalle-390.png), [tabla de hijos](verificacion-visual-2026-10-23/detalle-hijos-390.png), [padre inmediato](verificacion-visual-2026-10-23/detalle-padre-390.png) |
| Publicación | [1440 px](verificacion-visual-2026-10-23/publicacion-1440.png) | [390 px](verificacion-visual-2026-10-23/publicacion-390.png) |

## Alcance y límites

Se conservaron servicios, endpoints, payloads, rutas, roles, permisos y cálculos de pesos. La publicación sigue siendo la transición ordinaria de BORRADOR a HABILITADO, con revalidación y una única confirmación.

La edición de un padre en borrador que ya contiene un descendiente habilitado sigue las reglas anteriores. Asimismo, la eliminación de un padre con hijos sigue pasando por su confirmación y por el rechazo existente del servidor: este trabajo no agrega eliminación recursiva ni modifica esa operación.

Las pruebas funcionales usan la API en memoria existente; no sustituyen una prueba autenticada contra la base compartida. La revisión visual utiliza Chromium de escritorio con cambios de viewport; no se probó un dispositivo móvil físico.

Los cambios quedan locales para revisión, sin commit, push ni merge.
