# Flujo académico y diagnóstico de matrícula

Revisión del 23 de octubre de 2026. Frontend: `e18b5f8` (`feature/frontend-registro-entregables`). Backend: `4730910` (`fix/registro-entregables`).

## Alcance y evidencia

Se contrastó la prueba manual descrita por el usuario con servicios, controladores, relaciones Prisma y pruebas existentes. Se consultaron únicamente Swagger y rutas GET sin autenticación del servidor local. No se accedió a registros de alumnos ni se realizaron matrículas, pagos, migraciones o escrituras en la base de datos.

El recorrido académico tiene enlaces consistentes entre sus módulos. Esto verifica el contrato y la lógica examinada; no certifica los registros concretos creados durante la prueba manual ni sustituye una prueba integral autenticada.

## Cómo circula la información

```mermaid
flowchart TD
    C[Componente curricular] --> DC[Docente habilitado para el componente]
    C --> CG[Componente vinculado al grado]
    CG --> O[Operaciones: colocar clases]
    DC --> O
    S[Sección + grado + año escolar] --> H[Horario]
    H --> O
    O --> A[Asignación de curso + bloques de horario]
    A --> AC[Académico: cursos del docente]
    AC --> E[Entregable de una asignación y periodo]
    E --> P[Publicación: HABILITADO]
    S --> M[Matrícula del estudiante en esa sección]
    M --> MC[Matrícula CONFIRMADA]
    MC --> N[Registro de notas]
    P --> N
    N --> EV[Evidencia: matrícula + entregable]
```

| Paso | Persistencia / enlace comprobado | Implicación |
| --- | --- | --- |
| Crear componente | `componente_curricular`; API `/api/componente-curricular`. | Es un catálogo global. Su creación por sí sola no crea secciones ni matrículas. |
| Vincular componente al grado | `componente_grado`; la configuración de evaluación vincula componentes y grados vigentes. | Operaciones consulta esta relación para ofrecer cursos del grado. Un componente creado después de configurar evaluación requiere comprobar que tenga ese vínculo. |
| Asignarlo al docente | `docente_componente`, desde alta/edición del docente. | Habilita al docente para impartir el componente; todavía no es una asignación a una sección. |
| Colocar clases en Operaciones | `PUT /api/horarios/secciones/:seccionId/clases`. El repositorio crea o actualiza `asignacion_curso` y persiste `bloque_horario`. | La asignación enlaza docente, componente y horario; el horario aporta sección, grado y año. |
| Ver el curso en Académico | `GET /api/docentes/me/asignaciones`. `entregablesService.listarCursos()` convierte `asignacionId` en el identificador del curso mostrado. | **El ID usado para entregables es el de la asignación, no el del componente curricular.** La consulta de asignaciones no exige horario aprobado; ver el curso no demuestra que se haya publicado el horario. |
| Crear y publicar entregable | `/api/entregable`; `asignacionCursoId` + `periodoAcademicoId`. Creación en `BORRADOR`; publicación por PATCH de estado. | Se valida pertenencia del docente, año activo, periodo abierto y contexto de la jerarquía. |
| Registrar nota | `GET/PUT /api/calificaciones/entregable/:id`; resultados con `matriculaId`. | Solo se modifica una hoja `HABILITADO`, por su docente y para matrículas `CONFIRMADA` de su sección. Una matrícula recién creada como `PENDIENTE` no aparece todavía. |
| Guardar resultado | `evidencia`, con clave única de matrícula y entregable. | La nota está ligada a la matrícula anual del alumno, no solo a su persona ni al catálogo de cursos. |

La confirmación de matrícula depende del proceso administrativo y del cobro de matrícula. `PagosService` marca `CONFIRMADA` al completar el pago correspondiente; contempla también el cobro cubierto con descuento del 100 %. Crear el alumno desde Administración no ejecuta toda esa secuencia.

Hay una discrepancia de conteo: `DocentesService.findAsignaciones()` incluye todas las matrículas de la sección y `DocenteAsignacionEntity.fromPrisma()` usa su longitud como `estudiantesMatriculados`; Calificaciones filtra solo `CONFIRMADA`. Por ello el número de la tarjeta del curso puede superar al de alumnos que admiten notas, incluyendo pendientes o anulados. No implica que se hayan perdido notas.

Referencias backend: `src/modules/horarios/armado-horarios/infraestructura/repositorio-horario.prisma.ts:305`, `src/modules/usuarios/docentes/aplicacion/docentes.service.ts:435`, `src/modules/usuarios/docentes/dominio/docente-asignacion.entity.ts:144`, `src/modules/academico/calificaciones/aplicacion/calificaciones.service.ts:138` y `:278`.

## Error reproducido al abrir Administración

| Consulta real sin token | Resultado |
| --- | --- |
| `http://localhost:3000/docs-json` | 200; ningún path con `matricula`. |
| `http://localhost:3000/api/matriculas/anios-escolares` | 404: `Cannot GET /api/matriculas/anios-escolares`. |
| `http://localhost:3000/api/matriculas/secciones-vacantes` | 404: `Cannot GET /api/matriculas/secciones-vacantes`. |
| `http://localhost:5173/api/matriculas/anios-escolares` | El mismo 404; el proxy alcanza el backend. |
| `http://localhost:3000/api/entregable` | 401: `Unauthorized`; control de ruta académica montada y protegida. |

La petición de secciones sin parámetros se utilizó únicamente para comprobar si la ruta estaba montada. La consulta funcional requiere `anioEscolarId` con un UUID válido y sesión autorizada.

En el código local, ambas rutas de matrícula existen: `MatriculasController`, líneas 79 y 97, registra `anios-escolares` y `secciones-vacantes`; `MatriculaModule` está importado en `AppModule`. Los métodos del frontend solicitan esos mismos paths. El `dist/app.module.js` local también incluye el módulo.

**Conclusión comprobada:** el servidor que atiende el puerto 3000 no está exponiendo las rutas que declara el código local. **Hipótesis principal:** un proceso anterior o iniciado desde otra copia/build. No se pudo consultar su línea de lanzamiento por restricciones de acceso del sistema. Se observó un proceso Node escuchando en 3000; no se detuvo ni reinició.

No hay evidencia de que el 404 se deba a tablas vacías o al año elegido: se produce antes de invocar el servicio de matrícula. Con el controlador montado, una consulta sin sesión debería llegar al guard y responder 401.

## Por qué no aparece el grado de destino

1. `GestionMatriculasView.cargarTodo()` y el montaje de `InscribirEstudianteAdminView` esperan primero `store.cargarAnios()`.
2. El GET de años devuelve 404 y la ejecución entra en el manejo de error.
3. No se llega a obtener la lista de secciones del año. Los grados se construyen deduplicando `gradoId` y `gradoNombre` de esas secciones; la lista permanece vacía.

Después de restablecer las rutas, un GET de secciones que responda **200 con `[]`** sería otra situación: hay que comprobar que existan `seccion_grado_anio` para el año de destino. Tener grados en el catálogo, componentes o un horario de otro año no los crea automáticamente. No se consultó la base para afirmar que falte esa configuración.

El campo `gradoDestino` de una matrícula ya listada se reconstruye desde su sección, la solicitud enviada o el origen de continuidad, en ese orden. No es el mismo problema que la lista de opciones vacía del formulario.

Referencias frontend: `src/modules/matricula/services/matriculaService.ts:16`, `src/modules/matricula/views/GestionMatriculasView.vue:144`, `src/modules/matricula/views/InscribirEstudianteAdminView.vue:82`.

## Defectos adicionales en Administración

Estos hallazgos proceden de lectura de código; no se ejecutaron altas reales para reproducirlos. Permanecen pendientes de corrección.

| Prioridad | Hallazgo | Efecto y corrección necesaria |
| --- | --- | --- |
| Alta | `GestionMatriculasService.registrarEstudianteAdmin()` consulta `where: { anio: 2026 }`, ignorando `anioEscolarId` recibido. | Puede guardar en un año diferente al seleccionado o en uno cerrado. Debe resolver y validar el año solicitado antes de crear registros. |
| Alta | Elige la primera sección del grado/año sin comprobar aforo; si no encuentra ninguna, guarda `seccion_grado_anio_id: null`. | Puede ocupar una sección sin vacantes. Para un alumno nuevo sin solicitud u origen, la falta de sección también deja `gradoDestino` sin información. Debe definirse y validar la asignación de sección o conservar explícitamente el grado solicitado para una asignación posterior. |
| Alta | El endpoint de alta declara `@Body() dto: any`. | No dispone de un DTO de clase con las reglas de entrada para año, grado, estudiante y apoderado. Las validaciones del navegador no sustituyen las de la API; `whitelist` por sí solo no agrega reglas al objeto `any`. |
| Alta | Las credenciales temporales nuevas siguen un patrón compartido y predecible. | Deben generarse individualmente con aleatoriedad y un mecanismo de cambio inicial. |
| Media | Se fija el género del estudiante y se usan fechas de nacimiento de respaldo; no se persiste el teléfono del apoderado enviado por la pantalla. | Puede almacenarse información distinta de la ingresada o inventada. Deben validarse y mapearse los datos reales requeridos. |
| Media | `obtenerUltimasSolicitudes()` busca decisiones con nombres de acción distintos de los usados por `registrarDecision()`. | La consulta masiva no recupera las decisiones emitidas por el propio repositorio; debe usar las constantes de aprobación/observación. Algunas vistas tienen lógica de respaldo, por lo que esto no prueba que todo estado observado falle. |

Referencias backend: `src/modules/matricula/matriculas/aplicacion/gestion-matriculas.service.ts:555` (año fijo en `:574`, sección en `:684`, matrícula en `:695`); `src/modules/matricula/matriculas/api/matriculas.controller.ts:119`; `src/modules/matricula/matriculas/aplicacion/proceso-matricula.service.ts:99`; `src/modules/matricula/matriculas/infraestructura/repositorio-solicitudes.auditoria.ts:92`.

## Verificación ejecutada y pasos siguientes

Pruebas existentes ejecutadas en esta revisión, sin E2E ni base de datos real:

| Suite | Resultado |
| --- | --- |
| Backend: Académico, Horarios, Docentes, Componentes curriculares y Matrícula | **399/399**, 35 archivos. |
| Frontend: Académico, Horarios, Matrícula y modales de docentes | **548/548**, 37 archivos. |

Comandos reproducibles desde cada proyecto:

```powershell
# backend_project
npm.cmd test -- src/modules/academico src/modules/horarios src/modules/usuarios/docentes src/modules/estructura-escolar/componentes-curriculares src/modules/matricula --maxWorkers=4

# frontend_project
npm.cmd run test:unit -- --run src/modules/academico src/modules/horarios src/modules/matricula src/modules/usuarios/__tests__/ModalesDocente.spec.ts --maxWorkers=4
```

Las pruebas usan dobles locales. El resultado favorable no detecta por sí solo un servidor antiguo ni certifica el alta administrativa: no hay una prueba de integración de ese método con año elegido, aforo y grado destino.

Orden de actuación:

1. Detener en su terminal el backend que actualmente usa el puerto 3000 y arrancar la copia correcta:

   ```powershell
   Set-Location C:\GENERACION_DORADA\backend_project
   npm.cmd run start:dev
   ```

2. Abrir `http://localhost:3000/docs` y comprobar que estén las rutas `/api/matriculas/anios-escolares` y `/api/matriculas/secciones-vacantes`. Si no aparecen, revisar la terminal, la copia de trabajo y el proceso que ocupa 3000. No cambiar los paths del frontend para ocultar esta diferencia.
3. Recargar `/admin/matricula` con sesión de Director o Administrador. Comprobar en Red el GET de años (200) y después el de secciones con el UUID del año (200). Un 401 o 403 se trata como autenticación/permisos; un 200 vacío, como configuración/datos.
4. Corregir el alta administrativa y agregar pruebas sobre año solicitado, sección/grado/aforo y campos personales antes de considerar validado ese recorrido completo.
5. En un entorno de prueba aislado, completar alta, ficha, revisión y confirmación; comprobar que esa matrícula aparece en notas de la misma sección y año y que un resultado persiste para su `matriculaId` y entregable.

El único archivo agregado en esta revisión es este informe. No se modificó código funcional ni se declaró resuelto el 404 del proceso en ejecución.
