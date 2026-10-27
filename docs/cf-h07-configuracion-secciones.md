# CF-H07: configuración de secciones e integración escolar

Fecha: 23 de octubre de 2026. Rama de trabajo: `feature/frontend-registro-entregables`. Se conservaron los cambios locales anteriores de Personal y Entregables. Este incremento solo modifica frontend; no ejecuta migraciones, semillas ni escrituras sobre la base compartida.

## Diagnóstico previo

- La configuración académica ya tenía un asistente de tres pasos: evaluación/equivalencias, componentes y resumen. Se conserva, incluido el comportamiento inicial de elegir un año POR_ABRIR para preparar una configuración nueva.
- `modules/estructura-escolar` ya contenía catálogos, servicios de consulta y componentes curriculares, pero no una gestión anual de secciones.
- El backend tiene las operaciones necesarias para CF-H07. El controlador de secciones ofrece GET, POST y PATCH, sin DELETE.
- La edición del backend aplica nombre, aforo y tutor. Aunque su DTO hereda campos del alta, el servicio no aplica cambios de año o grado; el formulario los mantiene fijos al editar.
- `SeccionGradoAnio` se relaciona con año y grado. La sección no tiene un estado ACTIVA/INACTIVA ni una relación directa con el periodo académico; no se añadieron esos conceptos.

### Revalidación de los datos recibidos

El servidor local respondió 200 en `/docs-json`, donde se verificaron las rutas de secciones. Se intentaron GET de:

- `/api/anio-escolar/32b035fd-f6f4-4310-a2aa-2b9cf61b00a2`.
- `/api/periodo-academico/88f75909-5dfb-49dd-a5ba-344b97f89a72`.
- `/api/grado`.
- `/api/seccion-grado-anio?anioEscolarId=32b035fd-f6f4-4310-a2aa-2b9cf61b00a2`.

Todos esos GET de datos respondieron **401 sin sesión**. Por tanto, no se afirma haber confirmado en la base compartida la existencia del año/periodo, su estado ACTIVO, régimen BIMESTRE u orden 1. Esa comprobación queda pendiente con una sesión de Director. Los UUID recibidos no se usan como constantes en componentes de producción.

La pantalla obtiene los años mediante GET con la sesión normal del usuario y muestra su estado y régimen reales. Un año solicitado que no existe en ese catálogo genera una advertencia; no se sustituye silenciosamente por 2027.

## Acceso y contexto anual

**Administración → Configuración académica → Configurar secciones**.

Ruta: `/director/administracion/secciones`.

Nombre: `director-configuracion-secciones`. Requiere Director, usa el layout existente y resalta Administración; no añade otra entrada principal al sidebar. El acceso previo del Administrador a Configuración académica permanece intacto.

El query `anio` contiene el ID del año seleccionado, igual que en la configuración académica:

```text
/director/administracion/secciones?anio=<id-del-anio-seleccionado>
```

- Al entrar desde el asistente se pasa exactamente su selección.
- «Volver a configuración» devuelve ese mismo año al asistente.
- Al cambiar el selector se actualiza el query, de modo que recargar conserva el contexto.
- Un acceso directo sin query prefiere el año ACTIVO del catálogo; esto no cambia el valor inicial POR_ABRIR del asistente de configuración nueva.
- Actualizar relee años, grados y secciones, conservando el año y los grupos desplegados cuando sigue disponible.
- Las respuestas tardías de otro año no sustituyen el listado vigente. No se envía `periodoAcademicoId` en consultas, creación o edición de secciones.

## Funcionalidad implementada

La vista muestra año, estado y régimen, indicadores de grados disponibles/secciones/capacidad, agrupación desplegable por grado, aforo por sección y tutor. Los indicadores y aforos se calculan con los registros de la API; no hay totales fijos de Figma.

El formulario permite crear con grado, nombre, aforo y tutor opcional. Al editar conserva el ID, el año y el grado. Valida nombre no vacío, máximo de 100 caracteres, aforo entero positivo, grado del catálogo y duplicidad de nombre dentro del grado/año. Compara nombres sin diferencias de mayúsculas ni espacios exteriores, como el backend.

La tutoría utiliza docentes activos del servicio de Usuarios. Se señalan docentes ocupados en otra sección del mismo año. Un tutor actual que ya no aparece en el catálogo puede conservarse sin reenviar su ID; seleccionar «Sin tutor asignado» envía `null` al editar. No se liberan automáticamente otras tutorías ni se trasladan docentes entre secciones.

Los errores 400, 401, 403, 404 y 409 dejan abierto el formulario y conservan sus datos. Mientras guarda, se bloquean el cierre accidental, el doble envío y el cambio de ruta/año. Tras guardar se incorpora la entidad devuelta por la API y se actualizan los totales; no se repite una mutación para refrescar el listado.

### Reutilización de componentes

Se reutilizan `PageHeader`, `BaseSelect`, `BaseInput`, `BaseBoton`, `BaseBadgeEstado`, `BaseAlerta`, `BaseEstadoVacio`, `BaseModal`, `useErrorApi`, `usePermisos` y los tokens CSS existentes, sin modificar componentes compartidos en este incremento.

Existe `ModalAsignarTutoria` en Usuarios, orientado a elegir secciones desde un docente: carga su propio año y contempla liberar otra tutoría antes de asignar. No se fuerza ese flujo dentro de CF-H07 porque cambiaría el contexto anual y añadiría operaciones ajenas al guardado de una sección. Se conserva intacto. CF-H07 gestiona el campo opcional de tutor con el POST/PATCH de sección ya existente y reutiliza la consulta de docentes; no agrega otro CRUD ni un servicio de tutorías.

## Contratos utilizados

Todos los paths siguientes están bajo el prefijo `/api`. Los GET requieren autenticación; POST/PATCH de secciones admiten Director o Administrador en el backend, mientras que la nueva pantalla queda restringida a Director según el pedido.

| Operación | Contrato |
| --- | --- |
| Catálogo de años | `GET /anio-escolar`. Se leen ID, año, `activo` y `numPeriodos`. |
| Grados disponibles | `GET /grado?vigente=true`, mediante el servicio existente. |
| Secciones anuales | `GET /seccion-grado-anio?anioEscolarId=…`. La tabla no consulta por periodo académico. |
| Crear | `POST /seccion-grado-anio`: `nombre`, `aforo` numérico, `gradoId`, `anioEscolarId`, `tutorDocenteId` opcional/null. |
| Editar | `PATCH /seccion-grado-anio/:id`: nombre y aforo; tutor solo si cambia. No se envían año, grado ni un ID sustituto. |
| Catálogo de tutores | `GET /docentes?activo=true`, reutilizando `usuariosService.listarDocentes`. |

También se verificó la existencia de `GET /seccion-grado-anio/disponibles-tutoria` y `PATCH /seccion-grado-anio/:id/tutor`. CF-H07 no necesita llamar a esas operaciones adicionales porque crear/editar sección ya permite guardar su tutor.

## Articulación con los otros módulos

```mermaid
flowchart LR
  A[Año escolar] --> S[SeccionGradoAnio]
  G[Grado] --> S
  S --> M[Matrícula de estudiante]
  S --> H[Horario de la sección]
  H --> C[Asignación docente + componente]
  C --> E[Entregable del periodo académico]
  M --> N[Nota / evidencia]
  E --> N
```

Matrícula consulta vacantes desde `seccion_grado_anio` y devuelve su mismo ID. Horarios consulta esa misma tabla y conserva el ID, año y grado en su respuesta. Crear la sección deja disponible esa referencia anual; **no crea automáticamente** una matrícula, horario o asignación de curso.

La verificación combina lectura de los repositorios backend con una prueba aislada que crea en memoria una sección y la consume mediante los servicios frontend reales de Matrícula y Horarios. Comprueba la identidad compartida y que su horario sigue siendo `null`; no se presenta como una prueba contra PostgreSQL real.

Mis cursos requiere una asignación de curso real creada desde Horarios. Entregables utiliza esa asignación y el periodo correspondiente; Registro de notas requiere matrículas CONFIRMADA de la sección y entregables habilitados. CF-H07 no cambia esas condiciones.

## Archivos de este incremento

| Archivo | Motivo |
| --- | --- |
| `modules/estructura-escolar/views/ConfiguracionSeccionesView.vue` | Vista CF-H07, contexto anual, grupos, indicadores, carga, errores y coordinación del formulario. |
| `modules/estructura-escolar/components/FormularioSeccion.vue` | Alta/edición de sección y tutor opcional con componentes compartidos. |
| `modules/estructura-escolar/stores/seccionesStore.ts` | Consultas, totales, protección frente a respuestas atrasadas y actualización del registro devuelto por la API. |
| `modules/estructura-escolar/services/estructuraEscolarService.ts` | Amplía el servicio existente con listar/crear/editar secciones. |
| `modules/estructura-escolar/types/EstructuraEscolar.ts` | Entidad anual, DTOs de sección y campos de lectura de los catálogos. |
| `modules/estructura-escolar/utils/secciones.ts` | Validación del formulario y nombre del tutor. |
| `modules/estructura-escolar/rutas.ts` | Define la ruta del módulo para montarla una sola vez bajo Administración. |
| `modules/academico/rutas.ts` | Registra ese acceso sin agregar otro menú principal. |
| `modules/academico/views/ConfiguracionAcademicaView.vue` | Botón de acceso y conservación de `anio` al navegar o cambiarlo. |
| `modules/academico/stores/configuracionAcademicaStore.ts` | Evita reemplazar un año explícito inexistente y descarta configuración anterior al inicializar. |
| `modules/estructura-escolar/__tests__/ConfiguracionSecciones.spec.ts` | 20 casos de consulta, alta, edición, errores, tutoría, recarga y navegación. |
| `modules/estructura-escolar/__tests__/seccionesStore.spec.ts` | Seis casos de contexto, respuestas tardías, identidad para consumidores, totales y validación. |
| `modules/estructura-escolar/__tests__/accesoSecciones.spec.ts` | Siete casos con el guard real del router y roles. |
| `modules/estructura-escolar/__tests__/fixtures/seccionesHttp.ts` | API en memoria exclusiva de tests; rechaza operaciones inesperadas. |

Las rutas de código de la tabla son relativas a `src/`. No se sobrescribió el trabajo local anterior de Personal y Entregables.

## Verificación y capturas

La comprobación visual monta las vistas reales con el layout y un transporte Axios completamente sustituido dentro de una prueba de navegador aislada. No utiliza sesiones ni datos de la base compartida. El harness temporal y su perfil se retiran al finalizar.

| Comprobación | Evidencia |
| --- | --- |
| Suite completa frontend | **863/863**, 71 archivos. Incluye la regresión de los módulos existentes. |
| Type-check y build frontend | Aprobados. |
| ESLint de los 14 archivos de este incremento | 0 errores y 0 advertencias. |
| Pruebas nuevas CF-H07 | 33 casos: 20 de integración, 6 de store/contratos/validación, 7 de acceso. |
| Chrome a 1440, 390 y 320 px | Vista y formulario dentro del ancho de la ventana; tabla con desplazamiento local. |
| Guardado en navegador aislado | El botón real crea en memoria, Actualizar recupera el mismo registro y la navegación conserva el año. |
| GET al entorno local real | Swagger 200; datos de año/periodo/grados/secciones 401 sin sesión. Sin mutaciones. |

Comandos ejecutados desde el frontend:

```powershell
npm.cmd run type-check
npm.cmd run test:unit -- --run --maxWorkers=4
npm.cmd run build
```

Se ejecutó además ESLint sobre los 14 archivos Vue/TypeScript de este incremento.

| Captura | Escritorio | Móvil |
| --- | --- | --- |
| Gestión de secciones | [1440 px](cf-h07-verificacion-visual/vista-1440.png) | [390 px](cf-h07-verificacion-visual/vista-390.png), [320 px](cf-h07-verificacion-visual/vista-320.png) |
| Formulario | [1440 px](cf-h07-verificacion-visual/formulario-1440.png) | [390 px](cf-h07-verificacion-visual/formulario-390.png), [320 px](cf-h07-verificacion-visual/formulario-320.png) |

Las capturas contienen únicamente datos de prueba. [Medidas y resultados del navegador](cf-h07-verificacion-visual/resultados.json).

## Guía manual para el año 2026

1. Iniciar sesión como Director. Desde Swagger autorizado o las solicitudes de la aplicación, consultar el año `32b035fd-f6f4-4310-a2aa-2b9cf61b00a2`. Confirmar que corresponde a 2026, ACTIVO y BIMESTRE antes de utilizarlo.
2. Consultar el periodo `88f75909-5dfb-49dd-a5ba-344b97f89a72`. Confirmar que pertenece a ese año y tiene orden 1. No modificar su estado, régimen ni los demás periodos.
3. Ir a Administración, elegir explícitamente 2026 y pulsar Configurar secciones. También puede abrirse `/director/administracion/secciones?anio=32b035fd-f6f4-4310-a2aa-2b9cf61b00a2` si el GET anterior confirmó ese ID.
4. Verificar el año, estado y régimen del encabezado. Expandir los grados y contrastar nombres, aforos y tutores con el GET anual de secciones. Revisar los totales.
5. **Creación real pendiente:** si se decide registrar una sección real autorizada, elegir el grado, un nombre no utilizado y aforo positivo; dejar tutor vacío o elegir uno disponible. Guardar y comprobar el POST y el ID devuelto. Esta escritura no se ejecutó durante la revisión.
6. Pulsar Actualizar y recargar el navegador. Comprobar que el GET conserva el mismo ID, año, grado y aforo. El query debe seguir indicando el año elegido.
7. **Edición real pendiente:** abrir Editar sección, cambiar solo datos autorizados y guardar. Comprobar que PATCH no envía otro ID, grado ni año, y que el GET posterior refleja los cambios. Tampoco se ejecutó esta escritura automáticamente.
8. Volver a configuración y confirmar que sigue seleccionado 2026. Si se prepara un año nuevo sin contexto previo, comprobar que el asistente sigue prefiriendo el año POR_ABRIR.

## Pendientes y límites del flujo

- Revalidar los registros reales con una sesión autorizada y completar la persistencia manual indicada. Las pruebas en memoria no certifican el contenido de la base compartida.
- Matrícula necesita seleccionar una sección de ese mismo año y completar su proceso hasta CONFIRMADA para que el alumno figure en notas. Los defectos administrativos anteriores ajenos a CF-H07 no se corrigen aquí.
- Horarios necesita la configuración de jornada, componentes vinculados al grado y docentes habilitados. Debe crearse o continuarse su horario y asignar docente/componente; la sección por sí sola no genera esas relaciones.
- Académico necesita asignación real, configuración anual de evaluación y periodo correcto. No se convierte el año en un periodo único ni se cambia su régimen bimestral.
- El contrato de sección no expone ocupación de matrícula y el servicio actual valida aforo positivo, sin contrastarlo con estudiantes ya matriculados. No se agregó una regla artificial ni se modificó el backend para ello.
- El diseño se contrastó con las referencias existentes y la descripción de Figma del pedido; no se proporcionó un archivo o enlace de Figma para una comparación exacta. La revisión móvil se hizo con viewports de Chrome, no con un dispositivo físico.

No se realizaron commit, push ni merge.
