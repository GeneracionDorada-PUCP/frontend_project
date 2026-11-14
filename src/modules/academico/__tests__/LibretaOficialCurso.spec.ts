import { flushPromises, mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import LibretaOficialCurso from '../components/LibretaOficialCurso.vue';
import { http } from '@/shared/api/http';
import type { ConsolidacionNotasRespuestaDto } from '../types/ConsolidacionNotas';

const mockRespuestaCuantitativa: ConsolidacionNotasRespuestaDto = {
  asignacionCursoId: 'asig-1',
  periodoAcademicoId: 'per-1',
  anioEscolarId: 'anio-1',
  anio: 2026,
  tipoRegistro: 'CUANTITATIVO',
  periodoEstado: 'ABIERTO',
  notasPersistidas: 2,
  completo: true,
  observaciones: [],
  origen: 'PERSISTIDO',
  resultados: [
    {
      matriculaId: 'mat-1',
      estudiante: 'ALVAREZ, CARLOS',
      competenciaId: 'comp-1',
      competencia: 'Resuelve problemas de cantidad',
      estado: 'CALIFICADO',
      entregablesAplicables: 2,
      evidenciasCalificadas: 2,
      evidenciasPendientes: 0,
      exoneraciones: 0,
      promedioExacto: '17.0',
      promedioMostrado: '17',
      nivelLogro: null,
      completo: true,
      faltantes: [],
      hojasPendientes: [],
      hojasNoVerificables: [],
    },
    {
      matriculaId: 'mat-1',
      estudiante: 'ALVAREZ, CARLOS',
      competenciaId: 'comp-2',
      competencia: 'Resuelve problemas de regularidad',
      estado: 'CALIFICADO',
      entregablesAplicables: 1,
      evidenciasCalificadas: 1,
      evidenciasPendientes: 0,
      exoneraciones: 0,
      promedioExacto: '15.0',
      promedioMostrado: '15',
      nivelLogro: null,
      completo: true,
      faltantes: [],
      hojasPendientes: [],
      hojasNoVerificables: [],
    },
    {
      matriculaId: 'mat-2',
      estudiante: 'BENITEZ, LUCIA',
      competenciaId: 'comp-1',
      competencia: 'Resuelve problemas de cantidad',
      estado: 'EXONERADO_SIN_NOTA',
      entregablesAplicables: 2,
      evidenciasCalificadas: 0,
      evidenciasPendientes: 0,
      exoneraciones: 2,
      promedioExacto: null,
      promedioMostrado: null,
      nivelLogro: null,
      completo: true,
      faltantes: [],
      hojasPendientes: [],
      hojasNoVerificables: [],
    },
  ],
};

const mockRespuestaCualitativa: ConsolidacionNotasRespuestaDto = {
  ...mockRespuestaCuantitativa,
  tipoRegistro: 'CUALITATIVO',
  resultados: [
    {
      matriculaId: 'mat-1',
      estudiante: 'ALVAREZ, CARLOS',
      competenciaId: 'comp-1',
      competencia: 'Construye interpretaciones históricas',
      estado: 'CALIFICADO',
      entregablesAplicables: 1,
      evidenciasCalificadas: 1,
      evidenciasPendientes: 0,
      exoneraciones: 0,
      promedioExacto: null,
      promedioMostrado: null,
      nivelLogro: { id: 'logro-ad', nombre: 'AD', valorOrdinal: 4 },
      completo: true,
      faltantes: [],
      hojasPendientes: [],
      hojasNoVerificables: [],
    },
  ],
};

describe('LibretaOficialCurso', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    document.body.innerHTML = '';
  });

  it('muestra estado bloqueado e instructivo cuando el curso no está finalizado', async () => {
    const spyGet = vi.spyOn(http, 'get');

    const wrapper = mount(LibretaOficialCurso, {
      props: {
        asignacionCursoId: 'asig-1',
        periodoAcademicoId: 'per-1',
        periodoNombre: 'Periodo 1',
        finalizado: false,
      },
    });

    await flushPromises();

    expect(wrapper.text()).toContain('Libreta oficial no disponible');
    expect(wrapper.text()).toContain('En evaluación (Abierto)');
    expect(wrapper.find('.libreta-oficial__bloqueada').exists()).toBe(true);
    expect(spyGet).not.toHaveBeenCalled();
  });

  it('consulta y muestra la tabla oficial consolidada de competencias cuando el curso está finalizado', async () => {
    const spyGet = vi.spyOn(http, 'get').mockResolvedValue({
      data: mockRespuestaCuantitativa,
    });

    const wrapper = mount(LibretaOficialCurso, {
      props: {
        asignacionCursoId: 'asig-1',
        periodoAcademicoId: 'per-1',
        periodoNombre: 'Periodo 1',
        finalizado: true,
        tabInicial: 'competencias',
      },
    });

    await flushPromises();

    expect(spyGet).toHaveBeenCalledWith('/consolidaciones-notas', {
      params: { asignacionCursoId: 'asig-1', periodoAcademicoId: 'per-1' },
    });

    expect(wrapper.text()).toContain('Curso finalizado · Resultados oficiales');
    expect(wrapper.text()).toContain('ALVAREZ, CARLOS');
    expect(wrapper.text()).toContain('BENITEZ, LUCIA');
    expect(wrapper.text()).toContain('17');
    expect(wrapper.text()).toContain('15');
    expect(wrapper.text()).toContain('Exonerado');
  });

  it('muestra calificaciones en formato cualitativo (letras) correctamente', async () => {
    vi.spyOn(http, 'get').mockResolvedValue({
      data: mockRespuestaCualitativa,
    });

    const wrapper = mount(LibretaOficialCurso, {
      props: {
        asignacionCursoId: 'asig-1',
        periodoAcademicoId: 'per-1',
        periodoNombre: 'Periodo 1',
        finalizado: true,
        tabInicial: 'competencias',
      },
    });

    await flushPromises();

    expect(wrapper.text()).toContain('Cualitativo (Escala de letras)');
    expect(wrapper.text()).toContain('AD');
  });

  it('muestra la libreta de contenidos - Nivel 1 (nómina de aula con promedio general de curso)', async () => {
    vi.spyOn(http, 'get').mockResolvedValue({
      data: mockRespuestaCuantitativa,
    });

    const wrapper = mount(LibretaOficialCurso, {
      props: {
        asignacionCursoId: 'asig-1',
        periodoAcademicoId: 'per-1',
        periodoNombre: 'Periodo 1',
        nombreCurso: 'Biología',
        seccionCurso: '3° de Secundaria · Sección A',
        finalizado: true,
        tabInicial: 'contenidos',
      },
    });

    await flushPromises();

    expect(wrapper.text()).toContain('Consolidado oficial de notas');
    expect(wrapper.text()).toContain(
      'Calificaciones definitivas e inmutables calculadas para este periodo escolar',
    );
    expect(wrapper.text()).toContain('FILTRO DE SELECCIÓN ESTUDIANTIL');
    expect(wrapper.text()).toContain('NÓMINA DEL SALÓN: 3° DE SECUNDARIA · SECCIÓN A');
    expect(wrapper.text()).toContain('Promedio Aula:');
    expect(wrapper.text()).toContain('Carlos Alvarez');
    expect(wrapper.text()).toContain('Prom. 16.0');
    expect(wrapper.text()).toContain('EXONERADO');
    expect(wrapper.text()).not.toContain('Prom. Exonerado');
    expect(wrapper.text()).not.toContain('Imprimir acta');
    expect(wrapper.text()).not.toContain('Régimen de calificación: Numérico');
    expect(wrapper.find('.libreta-icono-check').exists()).toBe(false);
    expect(wrapper.text()).toContain('Ver notas →');
    // Asegura que no se muestren cursos del área en la nómina
    expect(wrapper.text()).not.toContain('Cursos del área');
    expect(wrapper.text()).not.toContain('Física');
  });

  it('permite ver notas de un solo estudiante (Nivel 2) con curva bimestral y sin ponderación de área', async () => {
    vi.spyOn(http, 'get').mockResolvedValue({
      data: mockRespuestaCuantitativa,
    });

    const wrapper = mount(LibretaOficialCurso, {
      props: {
        asignacionCursoId: 'asig-1',
        periodoAcademicoId: 'per-1',
        periodoNombre: 'Periodo 1',
        nombreCurso: 'Biología',
        docenteNombre: 'Prof. Ana Torres',
        finalizado: true,
        tabInicial: 'contenidos',
      },
    });

    await flushPromises();

    // Clic en "Ver notas →" del primer estudiante
    const btnVerNotas = wrapper.find('.libreta-btn-ver-notas');
    expect(btnVerNotas.exists()).toBe(true);
    await btnVerNotas.trigger('click');
    await flushPromises();

    // Nivel 2 activo
    expect(wrapper.text()).toContain('Volver a la nómina de estudiantes');
    expect(wrapper.text()).toContain('Carlos Alvarez');
    expect(wrapper.text()).toContain('ACTA CUANTITATIVA DEL CURSO — BIOLOGÍA');
    expect(wrapper.text()).toContain('Prof. Ana Torres');
    expect(wrapper.text()).toContain('Curva Bimestral por Asignatura');
    // Verifica cambios UX solicitados por el usuario
    expect(wrapper.text()).not.toContain(
      'Exclusivamente notas de curso, sin mezclar competencias ni fórmulas.',
    );
    expect(wrapper.text()).not.toContain('CURSO / ASIGNATURA');
    expect(wrapper.find('.libreta-curva-leyenda').exists()).toBe(false);
    // Debe excluir la ponderación académica del área según solicitud del usuario
    expect(wrapper.text()).not.toContain('Ponderación Académica del Área');
    expect(wrapper.text()).not.toContain('Física');
    expect(wrapper.text()).not.toContain('Química');

    // Verificación de la hoja de impresión oficial (formato Folio imagen 2)
    const hojaImpresion = wrapper.find('.libreta-hoja-impresion');
    expect(hojaImpresion.exists()).toBe(true);
    expect(hojaImpresion.text()).toContain('I.E. PRIVADA COLEGIO HORIZONTE');
    expect(hojaImpresion.text()).toContain('LIBRETA DE CALIFICACIONES CUANTITATIVAS');
    expect(hojaImpresion.text()).toContain('FOLIO:');
    expect(hojaImpresion.text()).toContain('MATRIZ DE ASIGNATURA • SISTEMA CUANTITATIVO PURO');
    expect(hojaImpresion.text()).toContain('OBSERVACIONES ACADÉMICAS DEL CURSO');
    expect(hojaImpresion.text()).toContain('Docente Titular');
    expect(hojaImpresion.text()).toContain('Director General');
    expect(hojaImpresion.text()).toContain('VALIDEZ OFICIAL INTERNA');
  });

  it('abre el modal de desglose bimestral y contenidos (Nivel 3) con padres e hijos', async () => {
    vi.spyOn(http, 'get').mockResolvedValue({
      data: mockRespuestaCuantitativa,
    });

    const wrapper = mount(LibretaOficialCurso, {
      props: {
        asignacionCursoId: 'asig-1',
        periodoAcademicoId: 'per-1',
        periodoNombre: 'Periodo 1',
        nombreCurso: 'Biología',
        finalizado: true,
        tabInicial: 'contenidos',
      },
    });

    await flushPromises();

    // Entrar a Nivel 2
    await wrapper.find('.libreta-btn-ver-notas').trigger('click');
    await flushPromises();

    // Abrir modal "Ver detalle de notas"
    const btnDetalle = wrapper.find('.libreta-btn-ver-detalle');
    expect(btnDetalle.exists()).toBe(true);
    await btnDetalle.trigger('click');
    await flushPromises();

    expect(document.body.textContent).toContain('Desglose Bimestral y Contenidos');
    expect(document.body.textContent).toContain('Bimestre 1');
    expect(document.body.textContent).toContain('Bimestre 2');
    expect(document.body.textContent).toContain('UNIDAD 1 — GENÉTICA');
    expect(document.body.textContent).toContain('Actividad 1 — ADN');
    expect(document.body.textContent).toContain('Imprimir ficha de curso');
  });

  it('muestra "Evaluación en curso" y "—" cuando el curso aún no concluye los 4 periodos', async () => {
    vi.spyOn(http, 'get').mockResolvedValue({
      data: mockRespuestaCuantitativa,
    });

    const wrapper = mount(LibretaOficialCurso, {
      props: {
        asignacionCursoId: 'asig-1',
        periodoAcademicoId: 'per-1',
        periodoNombre: 'Periodo 1',
        periodoOrden: 1, // Solo Bimestre 1 evaluado
        nombreCurso: 'Educación Física',
        finalizado: true,
        tabInicial: 'contenidos',
      },
    });

    await flushPromises();

    // Ver notas de Carlos Alvarez
    await wrapper.find('.libreta-btn-ver-notas').trigger('click');
    await flushPromises();

    // En curso activo (solo Bimestre 1)
    expect(wrapper.text()).toContain('Evaluación en curso');
    expect(wrapper.text()).toContain('(Periodo en curso)');
    expect(wrapper.find('.libreta-promedio-final-pendiente').text()).toBe('—');
    expect(wrapper.text()).not.toContain('Aprobado');

    // SVG curva bimestral con escala vigesimal completa de 0 a 20
    const svgCurva = wrapper.find('.libreta-curva-svg');
    expect(svgCurva.exists()).toBe(true);
    expect(svgCurva.text()).toContain('20');
    expect(svgCurva.text()).toContain('15');
    expect(svgCurva.text()).toContain('10');
    expect(svgCurva.text()).toContain('5');
    expect(svgCurva.text()).toContain('0');
  });

  it('muestra condición de "Exonerado" correctamente en el resumen y sin notas numéricas', async () => {
    vi.spyOn(http, 'get').mockResolvedValue({
      data: mockRespuestaCuantitativa,
    });

    const wrapper = mount(LibretaOficialCurso, {
      props: {
        asignacionCursoId: 'asig-1',
        periodoAcademicoId: 'per-1',
        periodoNombre: 'Periodo 1',
        periodoOrden: 1,
        nombreCurso: 'Educación Física',
        finalizado: true,
        tabInicial: 'contenidos',
      },
    });

    await flushPromises();

    // Encontrar botón de notas para Lucia Benitez (exonerada)
    const filas = wrapper.findAll('.libreta-tabla tbody tr');
    const filaLucia = filas.find((f) => f.text().includes('Lucia Benitez'));
    expect(filaLucia?.exists()).toBe(true);
    await filaLucia!.find('.libreta-btn-ver-notas').trigger('click');
    await flushPromises();

    expect(wrapper.text()).toContain('Lucia Benitez');
    expect(wrapper.text()).toContain('EXONERADO');
    expect(wrapper.text()).toContain('Estudiante exonerado de evaluaciones en este periodo');
    expect(wrapper.text()).not.toContain('Aprobado');
    expect(wrapper.text()).not.toContain('Evaluación en curso');
  });

  it('calcula los pesos representativos de nodos hoja individuales (ej. 7 entregables con peso 1 = 14.3%) sin duplicar encabezados de unidad', async () => {
    const sieteEntregables = Array.from({ length: 7 }, (_, i) => ({
      id: `ent-${i + 1}`,
      asignacionCursoId: 'asig-1',
      periodoAcademicoId: 'per-1',
      titulo: i === 0 ? 'corre' : `Entregable ${i + 1}`,
      descripcion: i === 0 ? 'corazon' : `Actividad proceso ${i + 1}`,
      estado: 'HABILITADO',
      fechaLimite: '2026-05-10',
      pesoComponente: 1,
      entregablePadreId: null,
      subEntregables: [],
    }));

    vi.spyOn(http, 'get').mockImplementation(async (url: string) => {
      if (url === '/consolidaciones-notas') {
        return { data: mockRespuestaCuantitativa };
      }
      if (url.includes('/entregable')) {
        return { data: sieteEntregables };
      }
      return { data: [] };
    });

    const wrapper = mount(LibretaOficialCurso, {
      props: {
        asignacionCursoId: 'asig-1',
        periodoAcademicoId: 'per-1',
        periodoNombre: 'Periodo 1',
        periodoOrden: 1,
        nombreCurso: 'Educación Física',
        finalizado: true,
        tabInicial: 'contenidos',
      },
    });

    await flushPromises();

    // Ver notas de Carlos Alvarez
    await wrapper.find('.libreta-btn-ver-notas').trigger('click');
    await flushPromises();

    // Abrir modal de desglose
    await wrapper.find('.libreta-btn-ver-detalle').trigger('click');
    await flushPromises();

    // Verificamos que los 7 entregables se renderizan como nodos hoja directamente
    expect(document.body.textContent).toContain('corre');
    expect(document.body.textContent).toContain('corazon');
    // Al haber 7 entregables de peso 1, cada uno representa 14.3%
    expect(document.body.textContent).toContain('14.3 %');
    // No debe crear encabezados ficticios de unidad con "NOTA DE UNIDAD" para nodos hoja
    const cabecerasUnidad = document.body.querySelectorAll('.desglose-padre__header');
    expect(cabecerasUnidad.length).toBe(0);
  });

  it('filtra entregables exclusivamente por el bimestre seleccionado y muestra aviso en bimestres sin actividades', async () => {
    const entregablesBimestre1 = [
      {
        id: 'ent-b1',
        asignacionCursoId: 'asig-1',
        periodoAcademicoId: 'per-1',
        titulo: 'Trabajo Bimestre 1',
        descripcion: 'Evaluación única',
        estado: 'HABILITADO',
        fechaLimite: '2026-04-10',
        pesoComponente: 1,
        entregablePadreId: null,
      },
    ];

    vi.spyOn(http, 'get').mockImplementation(async (url: string) => {
      if (url === '/consolidaciones-notas') {
        return { data: mockRespuestaCuantitativa };
      }
      if (url.includes('/entregable')) {
        return { data: entregablesBimestre1 };
      }
      return { data: [] };
    });

    const wrapper = mount(LibretaOficialCurso, {
      props: {
        asignacionCursoId: 'asig-1',
        periodoAcademicoId: 'per-1',
        periodoNombre: 'Periodo 1',
        periodoOrden: 1,
        nombreCurso: 'Educación Física',
        finalizado: true,
        tabInicial: 'contenidos',
      },
    });

    await flushPromises();

    await wrapper.find('.libreta-btn-ver-notas').trigger('click');
    await flushPromises();

    await wrapper.find('.libreta-btn-ver-detalle').trigger('click');
    await flushPromises();

    // Bimestre 1 tiene entregables
    expect(document.body.textContent).toContain('Trabajo Bimestre 1');

    // Cambiar a Bimestre 2 (no tiene entregables asignados)
    const botonesBimestre = document.body.querySelectorAll('.libreta-modal-desglose__tab-btn');
    expect(botonesBimestre.length).toBe(4);
    (botonesBimestre[1] as HTMLButtonElement).click();
    await flushPromises();

    expect(document.body.textContent).toContain(
      'No se registran entregables ni evaluaciones para el Bimestre 2',
    );
    expect(document.body.textContent).not.toContain('Trabajo Bimestre 1');
  });
});
