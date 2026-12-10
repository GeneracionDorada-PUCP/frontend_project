<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import BaseLoader from '@/shared/components/feedback/BaseLoader.vue';
import BaseAlerta from '@/shared/components/feedback/BaseAlerta.vue';
import { useErrorApi } from '@/shared/composables/useErrorApi';
import { calificacionesService } from '../../services/calificacionesService';
import { consolidacionNotasService } from '../../services/consolidacionNotasService';
import type { ItemArbolEntregable, NotaHijoEstudiante } from '../../types/CalculoPadre';
import type {
  CoberturaCurso,
  HojaCursoNotas,
  ResumenCursoNotas,
} from '../../types/EvaluacionesNotas';
import type {
  AporteCompetencia,
  CompetenciaBimestreResumen,
  EstudianteConsolidacionCompetencia,
  NivelLogroCNEB,
} from '../../types/ConsolidacionCompetencias';
import {
  calcularResumenCompetencia,
  consolidarEstudianteCompetencia,
  determinarNivelCNEB,
} from '../../utils/calculoModaCompetencia';
import { consolidarEstudiantePadre } from '../../utils/calculoPadre';
import CompetenciasListaTarjetas from './CompetenciasListaTarjetas.vue';
import DrawerDetalleCompetenciaEstudiante from './DrawerDetalleCompetenciaEstudiante.vue';
import MatrizConsolidacionCompetencia from './MatrizConsolidacionCompetencia.vue';
import ModalFinalizarCompetencias from './ModalFinalizarCompetencias.vue';
import { competenciasDeHoja } from '../../utils/competenciasEntregable';

interface Props {
  curso: ResumenCursoNotas;
  periodoId: string;
  periodoNombre: string;
  cobertura: CoberturaCurso | null;
  itemsArbol: ItemArbolEntregable[];
  hojas: HojaCursoNotas[];
}

const props = defineProps<Props>();

const cargando = ref(false);
const guardando = ref(false);
const guardandoCompetencia = ref(false);
const finalizada = ref(false);
const contenidoAreaCompleto = ref(false);
const cursosPendientes = ref<string[]>([]);
const mensajeExito = ref('');
const { mensaje, tipoAlerta, manejarError, limpiarError } = useErrorApi();

const competenciaSeleccionadaId = ref<string | null>(null);
const estudianteDetalle = ref<EstudianteConsolidacionCompetencia | null>(null);
const drawerDetalleAbierto = ref(false);
const modalFinalizarAbierto = ref(false);
/** Validaciones modificadas en esta sesión: solo estas deben generar auditoría. */
const cambiosPendientes = ref<Set<string>>(new Set());

function claveValidacion(competenciaId: string, matriculaId: string): string {
  return `${competenciaId}:${matriculaId}`;
}

/** Mapa de estudiantes indexado por competenciaId */
const estudiantesMap = ref<Map<string, EstudianteConsolidacionCompetencia[]>>(new Map());

/** Resumen de competencias del área curricular */
const competenciasLista = ref<CompetenciaBimestreResumen[]>([]);

const competenciaActiva = computed(() => {
  if (!competenciaSeleccionadaId.value) {
    return null;
  }
  return (
    competenciasLista.value.find(
      (c) => c.competenciaId === competenciaSeleccionadaId.value,
    ) ?? null
  );
});

const estudiantesCompetenciaActiva = computed(() => {
  if (!competenciaSeleccionadaId.value) {
    return [];
  }
  return estudiantesMap.value.get(competenciaSeleccionadaId.value) ?? [];
});

/**
 * Reconstruye el modelo de datos de competencias colegiadas a partir de la cobertura,
 * árbol de entregables de AC-H16 y calificaciones reales de cada hoja.
 */
async function cargarDatos(): Promise<void> {
  cargando.value = true;
  limpiarError();
  mensajeExito.value = '';

  try {
    // 1. Intentar leer la previsualización oficial del backend si está disponible
    const preview = await consolidacionNotasService
      .previsualizar({
        asignacionCursoId: props.curso.asignacionCursoId,
        periodoAcademicoId: props.periodoId,
      })
      .catch(() => null);

    contenidoAreaCompleto.value = preview?.contenidoAreaCompleto ?? false;
    cursosPendientes.value = (preview?.cursosArea ?? [])
      .filter((curso) => curso.estadoContenido !== 'FINALIZADO')
      .map((curso) => curso.nombre);

    // La fase de competencias queda en modo solo lectura cuando el periodo fue cerrado
    // institucionalmente o cuando la consolidación del curso ya fue confirmada/sellada.
    finalizada.value =
      props.curso.periodoEstado === 'CERRADO' || preview?.consolidacionConfirmada === true;

    const validacionesPersistidasMap = new Map<
      string,
      { nivel: NivelLogroCNEB; observacion?: string; docente?: string; fecha?: string }
    >();

    if (preview?.resultados) {
      for (const r of preview.resultados) {
        if (r.esValidacionManual && r.nivelLogro) {
          validacionesPersistidasMap.set(`${r.competenciaId}:${r.matriculaId}`, {
            nivel: r.nivelLogro.nombre as NivelLogroCNEB,
            observacion: r.observacion ?? undefined,
            docente: r.docenteValidador ?? undefined,
            fecha: r.fechaValidacion ? String(r.fechaValidacion) : undefined,
          });
        }
      }
    }

    // 2. Consultar el detalle de calificaciones de todas las hojas en paralelo
    const detallesHojas = await Promise.all(
      props.hojas.map(async (hoja) => {
        try {
          const detalle = await calificacionesService.obtener(hoja.id);
          return { hoja, detalle };
        } catch {
          return { hoja, detalle: null };
        }
      }),
    );

    // Determinar tipo de registro de evaluación a partir de la configuración devuelta
    const tipoRegistroDetectado =
      detallesHojas.find((d) => d.detalle?.configuracion?.tipoRegistro)?.detalle?.configuracion
        ?.tipoRegistro ?? 'NUMERICO_VIGESIMAL';
    const tipoRegistroCalculo: 'CUANTITATIVO' | 'CUALITATIVO' =
      tipoRegistroDetectado === 'CUALITATIVO' ? 'CUALITATIVO' : 'CUANTITATIVO';

    // 3. Extraer nómina real de estudiantes matriculados y sus notas indexadas por hoja
    interface AlumnoConsolidacion {
      matriculaId: string;
      codigo: string;
      nombreCompleto: string;
      nombres: string;
      apellidoPaterno: string;
      apellidoMaterno: string;
      documento: string;
      notasHojas: Record<
        string,
        {
          hojaId: string;
          hojaTitulo: string;
          peso: number;
          nota: number | null;
          nivel: string | null;
          estado: string;
          exonerado: boolean;
          motivoExoneracion: string | null;
        }
      >;
    }

    const mapaAlumnos = new Map<string, AlumnoConsolidacion>();

    for (const { hoja, detalle } of detallesHojas) {
      if (!detalle?.estudiantes) {
        continue;
      }
      for (const est of detalle.estudiantes) {
        if (!mapaAlumnos.has(est.matriculaId)) {
          const partes = est.nombre.split(', ');
          const ape = partes[0] ?? 'Apellido';
          const nom = partes[1] ?? 'Nombre';
          const partesApe = ape.split(' ');
          const apePat = partesApe[0] ?? ape;
          const apeMat = partesApe.slice(1).join(' ');

          mapaAlumnos.set(est.matriculaId, {
            matriculaId: est.matriculaId,
            codigo: est.codigo,
            nombreCompleto: est.nombre,
            nombres: nom,
            apellidoPaterno: apePat,
            apellidoMaterno: apeMat,
            documento: est.codigo || est.matriculaId.slice(-8),
            notasHojas: {},
          });
        }

        const alumno = mapaAlumnos.get(est.matriculaId)!;
        const esExonerado =
          est.coberturaExoneracion === 'APLICA' || est.estado === 'EXONERADO';

        alumno.notasHojas[hoja.id] = {
          hojaId: hoja.id,
          hojaTitulo: hoja.titulo,
          peso: hoja.pesoComponente,
          nota: est.nota,
          nivel: est.nivel,
          estado: est.estado,
          exonerado: esExonerado,
          motivoExoneracion: est.motivoExoneracion ?? null,
        };
      }
    }

    // Si no hubo hojas con estudiantes, recurrir a los resultados del preview si existen
    if (mapaAlumnos.size === 0 && preview?.resultados && preview.resultados.length > 0) {
      for (const r of preview.resultados) {
        if (!mapaAlumnos.has(r.matriculaId)) {
          const partes = r.estudiante.split(', ');
          const ape = partes[0] ?? 'Apellido';
          const nom = partes[1] ?? 'Nombre';
          const partesApe = ape.split(' ');

          mapaAlumnos.set(r.matriculaId, {
            matriculaId: r.matriculaId,
            codigo: r.matriculaId.slice(-8),
            nombreCompleto: r.estudiante,
            nombres: nom,
            apellidoPaterno: partesApe[0] ?? ape,
            apellidoMaterno: partesApe.slice(1).join(' '),
            documento: r.matriculaId.slice(-8),
            notasHojas: {},
          });
        }
      }
    }

    const alumnos = Array.from(mapaAlumnos.values()).sort((a, b) =>
      a.nombreCompleto.localeCompare(b.nombreCompleto, 'es'),
    );

    // 4. Obtener el catálogo de competencias del área curricular (Fuente única: backend)
    const catalogoCompetencias: Array<{ id: string; nombre: string; descripcion?: string }> = [];

    if (props.cobertura?.competenciasExigibles && props.cobertura.competenciasExigibles.length > 0) {
      for (const comp of props.cobertura.competenciasExigibles) {
        catalogoCompetencias.push({
          id: comp.id,
          nombre: comp.nombre,
          descripcion: 'Comprende conocimientos y métodos científicos aplicados.',
        });
      }
    } else if (preview?.resultados && preview.resultados.length > 0) {
      const compMap = new Map<string, string>();
      for (const r of preview.resultados) {
        if (!compMap.has(r.competenciaId)) {
          compMap.set(r.competenciaId, r.competencia);
          catalogoCompetencias.push({
            id: r.competenciaId,
            nombre: r.competencia,
            descripcion: 'Comprende conocimientos y métodos científicos aplicados.',
          });
        }
      }
    } else {
      // Cobertura desde hojas y entregables padre reales
      const nombresUnicos = new Set<string>();
      for (const hoja of props.hojas) {
        for (const competencia of competenciasDeHoja(hoja)) {
          if (!nombresUnicos.has(competencia.id)) {
            nombresUnicos.add(competencia.id);
            catalogoCompetencias.push({
              id: competencia.id,
              nombre: competencia.nombre,
              descripcion: 'Comprende conocimientos y métodos científicos aplicados.',
            });
          }
        }
      }
      for (const item of props.itemsArbol) {
        if (item.competenciaNombre && !nombresUnicos.has(item.competenciaNombre)) {
          nombresUnicos.add(item.competenciaNombre);
          catalogoCompetencias.push({
            id: `comp-${item.id}`,
            nombre: item.competenciaNombre,
            descripcion: 'Comprende conocimientos y métodos científicos aplicados.',
          });
        }
      }
    }

    const nuevoMapa = new Map<string, EstudianteConsolidacionCompetencia[]>();
    const nuevaListaResumen: CompetenciaBimestreResumen[] = [];

    // 5. Para cada competencia, identificar entregables aportantes reales y consolidar notas
    catalogoCompetencias.forEach((comp, idx) => {
      const codigo = `C${idx + 1}`;
      const compNombreNorm = comp.nombre.trim().toLowerCase();

      interface ItemAportante {
        id: string;
        titulo: string;
        esPadre: boolean;
        peso: number;
        hijos?: HojaCursoNotas[];
      }

      const aportantesComp: ItemAportante[] = [];
      const evaluaCompetencia = (competencias: { id: string; nombre: string }[]): boolean =>
        competencias.some(
          ({ id, nombre }) => id === comp.id || nombre.trim().toLowerCase() === compNombreNorm,
        );

      for (const item of props.itemsArbol) {
        const itemCompNorm = item.competenciaNombre?.trim().toLowerCase();
        if (item.tipo === 'PADRE') {
          if (itemCompNorm === compNombreNorm || evaluaCompetencia(item.competencias ?? [])) {
            // El padre completo aporta como una sola evidencia consolidada
            aportantesComp.push({
              id: item.id,
              titulo: item.titulo,
              esPadre: true,
              peso: item.peso,
              hijos: item.hijos ?? [],
            });
          } else {
            // Si el padre no tiene competencia, revisar si alguno de sus hijos la tiene individualmente
            for (const hijo of item.hijos ?? []) {
              if (evaluaCompetencia(competenciasDeHoja(hijo))) {
                aportantesComp.push({
                  id: hijo.id,
                  titulo: hijo.titulo,
                  esPadre: false,
                  peso: hijo.pesoComponente,
                });
              }
            }
          }
        } else {
          // HOJA_RAIZ
          if (
            itemCompNorm === compNombreNorm ||
            (item.hoja && evaluaCompetencia(competenciasDeHoja(item.hoja)))
          ) {
            aportantesComp.push({
              id: item.id,
              titulo: item.titulo,
              esPadre: false,
              peso: item.peso,
            });
          }
        }
      }

      const listaEstudiantesComp: EstudianteConsolidacionCompetencia[] = [];

      for (const alu of alumnos) {
        // Generar aportes correspondientes: preferir aportes del backend (que consolida toda el área)
        const resultadoBackend = preview?.resultados?.find(
          (r) => r.matriculaId === alu.matriculaId && r.competenciaId === comp.id,
        );

        let aportesEstudiante: AporteCompetencia[];
        if (resultadoBackend?.aportes && resultadoBackend.aportes.length > 0) {
          aportesEstudiante = resultadoBackend.aportes.map((ap, apIdx) => ({
            id: `aporte-${comp.id}-${alu.matriculaId}-${ap.entregableId}-${apIdx}`,
            entregableId: ap.entregableId,
            entregableTitulo: ap.entregableTitulo,
            esPadre: false,
            cursoNombre: ap.cursoNombre,
            docenteNombre: ap.docenteNombre ?? props.curso.docente,
            notaOriginal: ap.notaNumerica,
            nivelLogro: ap.nivelLogro as NivelLogroCNEB | null,
            estado: ap.nivelLogro ? 'CALIFICADO' : 'PENDIENTE',
            peso: ap.peso ?? 1,
          }));
        } else {
          aportesEstudiante = aportantesComp.map((ap) => {
            let estadoAporte: 'CALIFICADO' | 'PENDIENTE' | 'EXONERADO' = 'PENDIENTE';
            let notaFinal: number | null = null;
            let nivelFinal: NivelLogroCNEB | null = null;

            if (ap.esPadre && ap.hijos && ap.hijos.length > 0) {
              // Consolidar aritméticamente el resultado del entregable padre
              const notasHijosPadre: Record<string, NotaHijoEstudiante> = {};
              for (const hijo of ap.hijos) {
                const notaHijo = alu.notasHojas[hijo.id];
                notasHijosPadre[hijo.id] = {
                  hojaId: hijo.id,
                  hojaTitulo: hijo.titulo,
                  peso: hijo.pesoComponente,
                  pesoRelativo: hijo.pesoComponente,
                  nota: notaHijo?.nota ?? null,
                  nivel: notaHijo?.nivel ?? null,
                  exonerado: notaHijo?.exonerado ?? false,
                  motivoExoneracion: notaHijo?.motivoExoneracion ?? null,
                };
              }

              const resultadoPadre = consolidarEstudiantePadre(
                {
                  matriculaId: alu.matriculaId,
                  codigo: alu.codigo,
                  nombre: alu.nombreCompleto,
                },
                notasHijosPadre,
                tipoRegistroCalculo,
              );

              if (resultadoPadre.estado === 'EXONERADO') {
                estadoAporte = 'EXONERADO';
              } else if (resultadoPadre.estado === 'PENDIENTE') {
                estadoAporte = 'PENDIENTE';
              } else {
                estadoAporte = 'CALIFICADO';
                notaFinal = resultadoPadre.promedioPonderado;
                nivelFinal =
                  (resultadoPadre.nivelLogro as NivelLogroCNEB) ??
                  determinarNivelCNEB(resultadoPadre.promedioPonderado);
              }
            } else {
              // Hoja individual real
              const notaHoja = alu.notasHojas[ap.id];
              if (notaHoja) {
                if (notaHoja.exonerado) {
                  estadoAporte = 'EXONERADO';
                } else if (notaHoja.nota !== null && notaHoja.nota !== undefined) {
                  estadoAporte = 'CALIFICADO';
                  notaFinal = notaHoja.nota;
                  nivelFinal =
                    (notaHoja.nivel as NivelLogroCNEB) ?? determinarNivelCNEB(notaHoja.nota);
                } else if (notaHoja.nivel) {
                  estadoAporte = 'CALIFICADO';
                  nivelFinal = notaHoja.nivel as NivelLogroCNEB;
                } else {
                  estadoAporte = 'PENDIENTE';
                }
              } else {
                estadoAporte = 'PENDIENTE';
              }
            }

            return {
              id: `aporte-${comp.id}-${alu.matriculaId}-${ap.id}`,
              entregableId: ap.id,
              entregableTitulo: ap.titulo,
              esPadre: ap.esPadre,
              cursoNombre: props.curso.curso,
              docenteNombre: props.curso.docente,
              notaOriginal: estadoAporte === 'CALIFICADO' ? notaFinal : null,
              nivelLogro: estadoAporte === 'CALIFICADO' ? nivelFinal : null,
              estado: estadoAporte,
              peso: ap.peso,
            };
          });
        }

        // Preservar validación docente previa en memoria o leída desde el backend
        const validacionPersistida = validacionesPersistidasMap.get(`${comp.id}:${alu.matriculaId}`);
        const estudianteExistente = estudiantesMap.value
          .get(comp.id)
          ?.find((e) => e.matriculaId === alu.matriculaId);

        const esValidacionManual =
          estudianteExistente?.esValidacionManual ?? Boolean(validacionPersistida);

        const nivelManual =
          esValidacionManual
            ? (estudianteExistente?.nivelFinal ?? validacionPersistida?.nivel)
            : validacionPersistida?.nivel;

        const observacionManual =
          estudianteExistente?.observacion ?? validacionPersistida?.observacion;

        const ultimoDocente =
          estudianteExistente?.ultimoDocente ?? validacionPersistida?.docente ?? null;

        const fechaModificacion =
          estudianteExistente?.fechaModificacion ?? validacionPersistida?.fecha;

        const consolidado = consolidarEstudianteCompetencia({
          matriculaId: alu.matriculaId,
          nombres: alu.nombres,
          apellidoPaterno: alu.apellidoPaterno,
          apellidoMaterno: alu.apellidoMaterno,
          documento: alu.documento,
          aportes: aportesEstudiante,
          nivelManual,
          esValidacionManual,
          observacionManual,
          ultimoDocente,
          fechaModificacion,
        });

        listaEstudiantesComp.push(consolidado);
      }

      nuevoMapa.set(comp.id, listaEstudiantesComp);

      const cursosUnicosComp = new Set<string>();
      for (const est of listaEstudiantesComp) {
        for (const ap of est.aportes) {
          if (ap.cursoNombre) {
            cursosUnicosComp.add(ap.cursoNombre);
          }
        }
      }
      if (cursosUnicosComp.size === 0 && props.curso.curso) {
        cursosUnicosComp.add(props.curso.curso);
      }
      const cursosAportantesComp = Array.from(cursosUnicosComp);

      const totalAportesComp = listaEstudiantesComp[0]?.aportes?.length || aportantesComp.length;

      const resumen = calcularResumenCompetencia({
        competenciaId: comp.id,
        codigo,
        nombre: comp.nombre,
        descripcion: comp.descripcion ?? 'Desarrollo de capacidades curriculares.',
        cursosAportantes: cursosAportantesComp,
        totalEntregables: totalAportesComp,
        entregablesCompletados: totalAportesComp,
        estudiantes: listaEstudiantesComp,
      });

      nuevaListaResumen.push(resumen);
    });

    estudiantesMap.value = nuevoMapa;
    competenciasLista.value = nuevaListaResumen;
  } catch (error) {
    manejarError(error);
    throw error;
  } finally {
    cargando.value = false;
  }
}

function handleActualizarNivelEstudiante(payload: {
  matriculaId: string;
  nivel: NivelLogroCNEB;
  observacion?: string;
}): void {
  if (finalizada.value || !competenciaSeleccionadaId.value) {
    return;
  }
  const lista = estudiantesMap.value.get(competenciaSeleccionadaId.value);
  if (!lista) {
    return;
  }

  const est = lista.find((e) => e.matriculaId === payload.matriculaId);
  if (!est) {
    return;
  }

  est.nivelFinal = payload.nivel;
  est.observacion = payload.observacion ?? est.observacion;
  est.estadoValidacion = 'VALIDADO';
  est.esValidacionManual = true;
  est.ultimoDocente = props.curso.docente;
  est.fechaModificacion = 'Hoy ' + new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  cambiosPendientes.value.add(claveValidacion(competenciaSeleccionadaId.value, payload.matriculaId));

  // Recalcular el resumen de la competencia
  actualizarResumenCompetencia(competenciaSeleccionadaId.value);
}

function handleAbrirDetalleEstudiante(est: EstudianteConsolidacionCompetencia): void {
  estudianteDetalle.value = est;
  drawerDetalleAbierto.value = true;
}

async function handleGuardarDesdeDrawer(payload: {
  matriculaId: string;
  nivel: NivelLogroCNEB;
  observacion: string;
}): Promise<void> {
  if (finalizada.value) {
    return;
  }
  handleActualizarNivelEstudiante(payload);
  const guardado = await handleGuardarCompetencia();
  if (guardado) {
    drawerDetalleAbierto.value = false;
  }
}

function actualizarResumenCompetencia(compId: string): void {
  const compIndex = competenciasLista.value.findIndex((c) => c.competenciaId === compId);
  if (compIndex === -1) {
    return;
  }
  const estudiantes = estudiantesMap.value.get(compId) ?? [];
  const comp = competenciasLista.value[compIndex]!;

  competenciasLista.value[compIndex] = calcularResumenCompetencia({
    competenciaId: comp.competenciaId,
    codigo: comp.codigo,
    nombre: comp.nombre,
    descripcion: comp.descripcion,
    cursosAportantes: comp.cursosAportantes,
    totalEntregables: comp.totalEntregables,
    entregablesCompletados: comp.entregablesCompletados,
    estudiantes,
  });
}

async function handleGuardarCompetencia(): Promise<boolean> {
  if (finalizada.value || !competenciaSeleccionadaId.value || !competenciaActiva.value) {
    return false;
  }
  guardandoCompetencia.value = true;
  limpiarError();
  mensajeExito.value = '';

  try {
    const estudiantes = estudiantesCompetenciaActiva.value;
    const validaciones = estudiantes.flatMap((e) =>
      e.nivelFinal &&
      cambiosPendientes.value.has(claveValidacion(competenciaSeleccionadaId.value!, e.matriculaId))
        ? [
            {
              matriculaId: e.matriculaId,
              competenciaId: competenciaSeleccionadaId.value!,
              nivel: e.nivelFinal,
              observacion: e.observacion || undefined,
            },
          ]
        : [],
    );

    await consolidacionNotasService.guardar(
      {
        asignacionCursoId: props.curso.asignacionCursoId,
        periodoAcademicoId: props.periodoId,
      },
      validaciones,
      { confirmarCierre: false },
    );

    for (const validacion of validaciones) {
      cambiosPendientes.value.delete(
        claveValidacion(competenciaSeleccionadaId.value, validacion.matriculaId),
      );
    }

    actualizarResumenCompetencia(competenciaSeleccionadaId.value);
    mensajeExito.value = `Los cambios de la competencia ${competenciaActiva.value.codigo} se guardaron exitosamente en el servidor.`;
    return true;
  } catch (error) {
    manejarError(error);
    return false;
  } finally {
    guardandoCompetencia.value = false;
  }
}

async function handleConfirmarFinalizacionFase(): Promise<void> {
  if (finalizada.value) {
    modalFinalizarAbierto.value = false;
    return;
  }
  guardando.value = true;
  limpiarError();
  mensajeExito.value = '';
  try {
    const todasValidaciones: Array<{
      matriculaId: string;
      competenciaId: string;
      nivel: string;
      observacion?: string;
    }> = [];

    for (const [competenciaId, estudiantes] of estudiantesMap.value.entries()) {
      for (const e of estudiantes) {
        if (
          e.nivelFinal &&
          cambiosPendientes.value.has(claveValidacion(competenciaId, e.matriculaId))
        ) {
          todasValidaciones.push({
            matriculaId: e.matriculaId,
            competenciaId,
            nivel: e.nivelFinal,
            observacion: e.observacion || undefined,
          });
        }
      }
    }

    await consolidacionNotasService.guardar(
      {
        asignacionCursoId: props.curso.asignacionCursoId,
        periodoAcademicoId: props.periodoId,
      },
      todasValidaciones,
      { confirmarCierre: true },
    );

    cambiosPendientes.value.clear();
    finalizada.value = true;
    modalFinalizarAbierto.value = false;
    mensajeExito.value =
      'Consolidación de competencias guardada. Los resultados quedaron sellados en modo solo lectura.';
  } catch (error) {
    modalFinalizarAbierto.value = false;
    manejarError(error);
  } finally {
    guardando.value = false;
  }
}

watch(
  () => [props.curso.asignacionCursoId, props.periodoId],
  () => {
    competenciaSeleccionadaId.value = null;
    cambiosPendientes.value.clear();
    void cargarDatos();
  },
  { immediate: true },
);
</script>

<template>
  <div class="colegiada">
    <BaseAlerta v-if="mensaje" :tipo="tipoAlerta">{{ mensaje }}</BaseAlerta>
    <BaseAlerta v-if="mensajeExito" tipo="exito">{{ mensajeExito }}</BaseAlerta>
    <BaseAlerta
      v-else-if="!finalizada && !contenidoAreaCompleto"
      tipo="advertencia"
      titulo="Consolidación aún bloqueada"
    >
      No se guardarán las validaciones de competencias mientras no cierren sus contenidos todos
      los cursos aportantes del área. Pendientes:
      {{ cursosPendientes.length ? cursosPendientes.join(', ') : 'uno o más cursos del área' }}.
    </BaseAlerta>
    <BaseAlerta v-else-if="finalizada" tipo="info">
      Fase de competencias colegiada finalizada en modo solo lectura. Las notas y observaciones están protegidas contra modificaciones.
    </BaseAlerta>

    <BaseLoader
      v-if="cargando"
      texto="Consolidando resultados colegiados de competencias…"
      tamano="seccion"
    />

    <template v-else>
      <!-- VISTA 1: Lista de Tarjetas de Competencias del Bimestre (Mockup Pág. 10) -->
      <CompetenciasListaTarjetas
        v-if="!competenciaSeleccionadaId"
        :area-nombre="curso.areaCurricular ?? curso.curso"
        :periodo-nombre="periodoNombre"
        :competencias="competenciasLista"
        :finalizada="finalizada"
        :contenido-area-completo="contenidoAreaCompleto"
        :cursos-pendientes="cursosPendientes"
        @seleccionar-competencia="competenciaSeleccionadaId = $event"
        @abrir-finalizacion-fase="modalFinalizarAbierto = true"
      />

      <!-- VISTA 2: Matriz de Consolidación de la Competencia Seleccionada (Mockup Pág. 11) -->
      <MatrizConsolidacionCompetencia
        v-else-if="competenciaActiva"
        :competencia-nombre="competenciaActiva.nombre"
        :competencia-codigo="competenciaActiva.codigo"
        :periodo-nombre="periodoNombre"
        :cursos-aportantes="competenciaActiva.cursosAportantes"
        :estudiantes="estudiantesCompetenciaActiva"
        :finalizada="finalizada"
        :guardando="guardandoCompetencia"
        @volver="competenciaSeleccionadaId = null"
        @abrir-detalle="handleAbrirDetalleEstudiante"
        @actualizar-nivel="handleActualizarNivelEstudiante"
      />

      <!-- Panel Lateral / Drawer de Detalle y Empate Bimodal (Mockups Págs. 12 y 14) -->
      <DrawerDetalleCompetenciaEstudiante
        v-model:abierto="drawerDetalleAbierto"
        :estudiante="estudianteDetalle"
        :competencia-nombre="competenciaActiva?.nombre ?? ''"
        :competencia-codigo="competenciaActiva?.codigo ?? ''"
        :periodo-nombre="periodoNombre"
        :finalizada="finalizada"
        :guardando="guardandoCompetencia"
        @guardar="handleGuardarDesdeDrawer"
      />

      <!-- Modal de Finalización Colegiada (Mockup Pág. 13) -->
      <ModalFinalizarCompetencias
        v-model:abierto="modalFinalizarAbierto"
        :area-nombre="curso.areaCurricular ?? curso.curso"
        :periodo-nombre="periodoNombre"
        :grado-seccion="`${curso.grado} ${curso.seccion}`"
        :docente-nombre="curso.docente"
        :competencias="competenciasLista"
        :finalizando="guardando"
        @confirmar="handleConfirmarFinalizacionFase"
      />
    </template>
  </div>
</template>

<style scoped>
.colegiada {
  display: grid;
  gap: var(--espaciado-lg);
}

.colegiada__cargando {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: var(--espaciado-sm);
  padding: var(--espaciado-5xl);
  background: var(--color-superficie);
  border: 1px dashed var(--color-borde);
  border-radius: var(--radio-md);
  color: var(--color-texto-secundario);
  font-size: var(--fuente-secundario);
}

.icono-giratorio {
  animation: girar 1s linear infinite;
}

@keyframes girar {
  from {
    transform: rotate(0deg);
  }
  to {
    transform: rotate(360deg);
  }
}
</style>
