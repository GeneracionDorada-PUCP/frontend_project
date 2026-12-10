import { flushPromises, mount } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';
import ConsolidacionCompetenciasColegiada from '../components/evaluaciones/ConsolidacionCompetenciasColegiada.vue';
import type { CoberturaCurso, HojaCursoNotas, ResumenCursoNotas } from '../types/EvaluacionesNotas';
import type { DetalleCalificaciones } from '../types/Calificaciones';
import type { ConsolidacionNotasRespuesta } from '../types/ConsolidacionNotas';
import { calificacionesService } from '../services/calificacionesService';
import { consolidacionNotasService } from '../services/consolidacionNotasService';

vi.mock('../services/calificacionesService', () => ({
  calificacionesService: {
    obtener: vi.fn<(id: string) => Promise<DetalleCalificaciones>>(),
  },
}));

vi.mock('../services/consolidacionNotasService', () => ({
  consolidacionNotasService: {
    previsualizar: vi.fn<() => Promise<ConsolidacionNotasRespuesta>>().mockResolvedValue({
      asignacionCursoId: 'asig-1',
      periodoAcademicoId: 'per-1',
      anioEscolarId: 'anio-1',
      anio: 2026,
      tipoRegistro: 'CUALITATIVO',
      periodoEstado: 'ABIERTO',
      notasPersistidas: 0,
      completo: true,
      origen: 'CALCULADO',
      observaciones: [],
      resultados: [],
    }),
    guardar: vi.fn<() => Promise<ConsolidacionNotasRespuesta>>().mockResolvedValue({
      asignacionCursoId: 'asig-1',
      periodoAcademicoId: 'per-1',
      anioEscolarId: 'anio-1',
      anio: 2026,
      tipoRegistro: 'CUALITATIVO',
      periodoEstado: 'ABIERTO',
      notasPersistidas: 2,
      completo: true,
      origen: 'PERSISTIDO',
      observaciones: [],
      resultados: [],
    }),
  },
}));

describe('ConsolidacionCompetenciasColegiada (AC-H11)', () => {
  const cursoMock: ResumenCursoNotas = {
    asignacionCursoId: 'asig-1',
    curso: 'Ciencia y Tecnología',
    areaCurricular: 'Ciencia y Tecnología',
    docente: 'Prof. Ana Salas',
    grado: '4to de Secundaria',
    seccion: 'A',
    anioEscolarId: 'anio-1',
    anio: 2026,
    periodoAcademicoId: 'per-1',
    periodoOrden: 2,
    periodoEstado: 'ABIERTO',
    estudiantes: 6,
    entregablesHoja: 5,
    entregablesBorrador: 0,
    entregablesCompletos: 5,
    estudiantesCompletos: 6,
    registrosCalificados: 30,
    registrosExigidos: 30,
    exonerados: 0,
    porcentaje: 100,
    estadoFinalizacion: 'EN_PROCESO',
    fechaFinalizacion: null,
  };

  const coberturaMock: CoberturaCurso = {
    esEvaluable: true,
    estadoConfiguracion: 'CONFIGURADA',
    todasLasCompetenciasCubiertas: true,
    competenciasExigibles: [
      {
        id: 'c1',
        nombre: 'Explica el mundo físico basándose en conocimientos científicos',
      },
      {
        id: 'c2',
        nombre: 'Indaga mediante métodos científicos para construir conocimientos',
      },
    ],
    competenciasCubiertas: [],
    competenciasFaltantes: [],
    hojas: [],
    totalExigibles: 2,
    totalCubiertas: 2,
    observaciones: [],
  };

  it('inicia mostrando la Vista 1 (Tarjetas de Competencias del Bimestre)', async () => {
    const wrapper = mount(ConsolidacionCompetenciasColegiada, {
      props: {
        curso: cursoMock,
        periodoId: 'per-1',
        periodoNombre: 'Bimestre 2',
        cobertura: coberturaMock,
        itemsArbol: [
          {
            tipo: 'HOJA_RAIZ',
            id: 'e1',
            titulo: 'Actividad 1',
            descripcion: '',
            peso: 1,
            pesoCursoPorcentaje: 100,
            competenciaNombre:
              'Explica el mundo físico basándose en conocimientos científicos',
            total: 6,
            calificados: 6,
            porcentaje: 100,
          },
        ],
        hojas: [],
      },
    });

    // Esperar a que se procese cargarDatos
    await flushPromises();

    expect(wrapper.text()).toContain('Consolidación de Competencias del Bimestre 2');
    expect(wrapper.text()).toContain('Explica el mundo físico');
    expect(wrapper.text()).toContain('Indaga mediante métodos científicos');
    expect(wrapper.text()).toContain('Criterio Metodológico Institucional');
  });

  it('cambia a la Vista 2 (Matriz) al seleccionar una competencia', async () => {
    const wrapper = mount(ConsolidacionCompetenciasColegiada, {
      props: {
        curso: cursoMock,
        periodoId: 'per-1',
        periodoNombre: 'Bimestre 2',
        cobertura: coberturaMock,
        itemsArbol: [
          {
            tipo: 'HOJA_RAIZ',
            id: 'e1',
            titulo: 'Actividad 1',
            descripcion: '',
            peso: 1,
            pesoCursoPorcentaje: 100,
            competenciaNombre:
              'Explica el mundo físico basándose en conocimientos científicos',
            total: 6,
            calificados: 6,
            porcentaje: 100,
          },
        ],
        hojas: [],
      },
    });

    await flushPromises();

    const botonIngresar = wrapper.findAll('button').find((b) =>
      b.text().includes('Ingresar a consolidación'),
    );
    expect(botonIngresar).toBeDefined();

    await botonIngresar!.trigger('click');

    // Ahora debe mostrar la vista de la matriz
    expect(wrapper.text()).toContain('Matriz de estudiantes');
    expect(wrapper.text()).toContain('Volver a competencias del área');

    // Click en volver
    const botonVolver = wrapper.find('.matriz-comp__btn-volver');
    await botonVolver.trigger('click');

    // Vuelve a la lista de tarjetas
    expect(wrapper.text()).toContain('Consolidación de Competencias del Bimestre 2');
  });

  it('conecta directamente a las calificaciones reales de las hojas y calcula moda/empates reales', async () => {
    const { calificacionesService } = await import('../services/calificacionesService');

    const hoja1: HojaCursoNotas = {
      id: 'h1',
      titulo: 'Primera evaluación: Práctica de Célula',
      descripcion: null,
      estado: 'HABILITADO',
      fechaLimite: null,
      pesoComponente: 1,
      unidad: null,
      competencia: {
        id: 'c1',
        nombre: 'Explica el mundo físico basándose en conocimientos científicos',
      },
      total: 2,
      calificados: 2,
      exonerados: 0,
      pendientes: 0,
      noVerificables: 0,
    };

    const hoja2: HojaCursoNotas = {
      id: 'h2',
      titulo: 'Tercera evaluación: Ecosistemas y Biomas',
      descripcion: null,
      estado: 'HABILITADO',
      fechaLimite: null,
      pesoComponente: 1,
      unidad: null,
      competencia: {
        id: 'c1',
        nombre: 'Explica el mundo físico basándose en conocimientos científicos',
      },
      total: 2,
      calificados: 2,
      exonerados: 0,
      pendientes: 0,
      noVerificables: 0,
    };

    vi.mocked(calificacionesService.obtener).mockImplementation(async (id: string) => {
      if (id === 'h1') {
        return {
          asignacionCursoId: 'asig-1',
          periodoAcademicoId: 'per-1',
          curso: 'Biología',
          seccion: '1ro A',
          anio: 2026,
          entregable: {
            id: 'h1',
            titulo: 'Primera evaluación: Práctica de Célula',
            fechaLimite: null,
            peso: 1,
            competencia: 'Explica el mundo físico basándose en conocimientos científicos',
            unidad: null,
            estado: 'HABILITADO',
          },
          configuracion: {
            tipoRegistro: 'NUMERICO_VIGESIMAL',
            minimo: 0,
            maximo: 20,
            niveles: ['AD', 'A', 'B', 'C'],
          },
          estudiantes: [
            {
              matriculaId: 'mat-zavala',
              codigo: 'EST-2b3e19a1',
              nombre: 'Zavala Algo, Juan',
              nota: 16.0,
              nivel: null,
              estado: 'CALIFICADA',
              coberturaExoneracion: 'NO_APLICA',
              motivoExoneracion: null,
            },
            {
              matriculaId: 'mat-alvarez',
              codigo: 'EST-dc5dcee3',
              nombre: 'Alvarez Rosas, Belen',
              nota: 18.0,
              nivel: null,
              estado: 'CALIFICADA',
              coberturaExoneracion: 'NO_APLICA',
              motivoExoneracion: null,
            },
          ],
        } as unknown as DetalleCalificaciones;
      }
      return {
        asignacionCursoId: 'asig-1',
        periodoAcademicoId: 'per-1',
        curso: 'Biología',
        seccion: '1ro A',
        anio: 2026,
        entregable: {
          id: 'h2',
          titulo: 'Tercera evaluación: Ecosistemas y Biomas',
          fechaLimite: null,
          peso: 1,
          competencia: 'Explica el mundo físico basándose en conocimientos científicos',
          unidad: null,
          estado: 'HABILITADO',
        },
        configuracion: {
          tipoRegistro: 'NUMERICO_VIGESIMAL',
          minimo: 0,
          maximo: 20,
          niveles: ['AD', 'A', 'B', 'C'],
        },
        estudiantes: [
          {
            matriculaId: 'mat-zavala',
            codigo: 'EST-2b3e19a1',
            nombre: 'Zavala Algo, Juan',
            nota: 12.0,
            nivel: null,
            estado: 'CALIFICADA',
            coberturaExoneracion: 'NO_APLICA',
            motivoExoneracion: null,
          },
          {
            matriculaId: 'mat-alvarez',
            codigo: 'EST-dc5dcee3',
            nombre: 'Alvarez Rosas, Belen',
            nota: 16.0,
            nivel: null,
            estado: 'CALIFICADA',
            coberturaExoneracion: 'NO_APLICA',
            motivoExoneracion: null,
          },
        ],
      } as unknown as DetalleCalificaciones;
    });

    const wrapper = mount(ConsolidacionCompetenciasColegiada, {
      props: {
        curso: cursoMock,
        periodoId: 'per-1',
        periodoNombre: 'Bimestre 2',
        cobertura: coberturaMock,
        itemsArbol: [
          {
            tipo: 'HOJA_RAIZ',
            id: 'h1',
            titulo: 'Primera evaluación: Práctica de Célula',
            descripcion: '',
            peso: 1,
            pesoCursoPorcentaje: 50,
            competenciaNombre:
              'Explica el mundo físico basándose en conocimientos científicos',
            total: 2,
            calificados: 2,
            porcentaje: 100,
            hoja: hoja1,
          },
          {
            tipo: 'HOJA_RAIZ',
            id: 'h2',
            titulo: 'Tercera evaluación: Ecosistemas y Biomas',
            descripcion: '',
            peso: 1,
            pesoCursoPorcentaje: 50,
            competenciaNombre:
              'Explica el mundo físico basándose en conocimientos científicos',
            total: 2,
            calificados: 2,
            porcentaje: 100,
            hoja: hoja2,
          },
        ],
        hojas: [hoja1, hoja2],
      },
    });

    await flushPromises();

    // Seleccionar C1
    const botonIngresar = wrapper.findAll('button').find((b) =>
      b.text().includes('Ingresar a consolidación'),
    );
    expect(botonIngresar).toBeDefined();
    await botonIngresar!.trigger('click');

    // Debe mostrar la nómina real con Zavala Algo, Juan y Alvarez Rosas, Belen
    expect(wrapper.text()).toContain('Zavala Algo, Juan');
    expect(wrapper.text()).toContain('Alvarez Rosas, Belen');

    // Juan Zavala debe tener sus notas reales, sin decimales: 16 (A) y 12 (B)
    expect(wrapper.text()).toContain('(16)');
    expect(wrapper.text()).toContain('(12)');
    expect(wrapper.text()).not.toContain('16.00');

    // Juan Zavala tiene 1 A y 1 B -> Empate bimodal detectado
    expect(wrapper.text()).toContain('Sin moda (Empate)');
  });

  it('Gate G0 / P0-01: al presionar Guardar para la competencia, envía validaciones manuales al backend', async () => {
    const hoja1: HojaCursoNotas = {
      id: 'h1',
      titulo: 'Primera evaluación',
      descripcion: null,
      estado: 'HABILITADO',
      fechaLimite: null,
      pesoComponente: 1,
      unidad: null,
      competencia: {
        id: 'c1',
        nombre: 'Explica el mundo físico basándose en conocimientos científicos',
      },
      total: 1,
      calificados: 1,
      exonerados: 0,
      pendientes: 0,
      noVerificables: 0,
    };

    vi.mocked(calificacionesService.obtener).mockResolvedValue({
      curso: 'Ciencia y Tecnología',
      seccion: '4to A',
      anio: 2026,
      entregable: {
        id: 'h1',
        titulo: 'Primera evaluación',
        fechaLimite: '2026-11-20',
        peso: 1,
        competencia: 'Explica el mundo físico basándose en conocimientos científicos',
      },
      configuracion: {
        tipoRegistro: 'CUALITATIVO',
        minimo: null,
        maximo: null,
        niveles: ['AD', 'A', 'B', 'C'],
      },
      estudiantes: [
        {
          matriculaId: 'm1',
          codigo: 'EST-001',
          nombre: 'Zavala Algo, Juan',
          nota: null,
          nivel: 'B',
          estado: 'CALIFICADA',
        },
      ],
    });

    const wrapper = mount(ConsolidacionCompetenciasColegiada, {
      props: {
        curso: cursoMock,
        periodoId: 'per-1',
        periodoNombre: 'Bimestre 2',
        cobertura: coberturaMock,
        itemsArbol: [
          {
            tipo: 'HOJA_RAIZ',
            id: 'h1',
            titulo: 'Primera evaluación',
            descripcion: '',
            peso: 1,
            pesoCursoPorcentaje: 100,
            competenciaNombre: 'Explica el mundo físico basándose en conocimientos científicos',
            total: 1,
            calificados: 1,
            porcentaje: 100,
            hoja: hoja1,
          },
        ],
        hojas: [hoja1],
      },
    });

    await flushPromises();

    // Entrar a consolidación de C1 emitiendo seleccionarCompetencia
    const lista = wrapper.findComponent({ name: 'CompetenciasListaTarjetas' });
    expect(lista.exists()).toBe(true);
    lista.vm.$emit('seleccionarCompetencia', 'c1');
    await flushPromises();

    // Cambiar manualmente el nivel de Juan Zavala de B a A
    const matriz = wrapper.findComponent({ name: 'MatrizConsolidacionCompetencia' });
    expect(matriz.exists()).toBe(true);

    matriz.vm.$emit('actualizarNivel', {
      matriculaId: 'm1',
      nivel: 'A',
      observacion: 'Participación destacada en clase',
    });
    await flushPromises();

    // Guardar para la competencia desde el Drawer de detalle
    const drawer = wrapper.findComponent({ name: 'DrawerDetalleCompetenciaEstudiante' });
    expect(drawer.exists()).toBe(true);

    drawer.vm.$emit('guardar', {
      matriculaId: 'm1',
      nivel: 'A',
      observacion: 'Participación destacada en clase',
    });
    await flushPromises();

    // Verificar que se invocó guardar con el payload de validación sin sellar todavía el curso
    expect(consolidacionNotasService.guardar).toHaveBeenCalledWith(
      {
        asignacionCursoId: 'asig-1',
        periodoAcademicoId: 'per-1',
      },
      [
        {
          matriculaId: 'm1',
          competenciaId: 'c1',
          nivel: 'A',
          observacion: 'Participación destacada en clase',
        },
      ],
      { confirmarCierre: false },
    );

    // Debe mostrar la alerta de éxito
    expect(wrapper.text()).toContain('se guardaron exitosamente en el servidor');
  });

  it('P0-02: si guardar falla con error HTTP, muestra el error y no muestra mensaje de éxito falso', async () => {
    const hoja1: HojaCursoNotas = {
      id: 'h1',
      titulo: 'Primera evaluación',
      descripcion: null,
      estado: 'HABILITADO',
      fechaLimite: null,
      pesoComponente: 1,
      unidad: null,
      competencia: {
        id: 'c1',
        nombre: 'Explica el mundo físico basándose en conocimientos científicos',
      },
      total: 1,
      calificados: 1,
      exonerados: 0,
      pendientes: 0,
      noVerificables: 0,
    };

    vi.mocked(calificacionesService.obtener).mockResolvedValue({
      curso: 'Ciencia y Tecnología',
      seccion: '4to A',
      anio: 2026,
      entregable: {
        id: 'h1',
        titulo: 'Primera evaluación',
        fechaLimite: '2026-11-20',
        peso: 1,
        competencia: 'Explica el mundo físico basándose en conocimientos científicos',
      },
      configuracion: {
        tipoRegistro: 'CUALITATIVO',
        minimo: null,
        maximo: null,
        niveles: ['AD', 'A', 'B', 'C'],
      },
      estudiantes: [
        {
          matriculaId: 'm1',
          codigo: 'EST-001',
          nombre: 'Zavala Algo, Juan',
          nota: null,
          nivel: 'B',
          estado: 'CALIFICADA',
        },
      ],
    });

    vi.mocked(consolidacionNotasService.guardar).mockRejectedValueOnce(
      new Error('Fallo de red en el servidor'),
    );

    const wrapper = mount(ConsolidacionCompetenciasColegiada, {
      props: {
        curso: cursoMock,
        periodoId: 'per-1',
        periodoNombre: 'Bimestre 2',
        cobertura: coberturaMock,
        itemsArbol: [
          {
            tipo: 'HOJA_RAIZ',
            id: 'h1',
            titulo: 'Primera evaluación',
            descripcion: '',
            peso: 1,
            pesoCursoPorcentaje: 100,
            competenciaNombre: 'Explica el mundo físico basándose en conocimientos científicos',
            total: 1,
            calificados: 1,
            porcentaje: 100,
            hoja: hoja1,
          },
        ],
        hojas: [hoja1],
      },
    });

    await flushPromises();

    // Entrar a C1 y guardar
    const lista = wrapper.findComponent({ name: 'CompetenciasListaTarjetas' });
    expect(lista.exists()).toBe(true);
    lista.vm.$emit('seleccionarCompetencia', 'c1');
    await flushPromises();

    const drawer = wrapper.findComponent({ name: 'DrawerDetalleCompetenciaEstudiante' });
    expect(drawer.exists()).toBe(true);
    drawer.vm.$emit('guardar', {
      matriculaId: 'm1',
      nivel: 'A',
      observacion: 'Participación destacada en clase',
    });
    await flushPromises();

    // NO debe mostrar éxito falso
    expect(wrapper.text()).not.toContain('se guardaron exitosamente');
    // Debe mostrar error real
    expect(wrapper.text()).toContain('Fallo de red en el servidor');
  });

  it('Paso 1: al recargar (previsualizar), carga y respeta las validaciones manuales persistidas', async () => {
    const hoja1: HojaCursoNotas = {
      id: 'h1',
      titulo: 'Primera evaluación',
      descripcion: null,
      estado: 'HABILITADO',
      fechaLimite: null,
      pesoComponente: 1,
      unidad: null,
      competencia: {
        id: 'c1',
        nombre: 'Explica el mundo físico basándose en conocimientos científicos',
      },
      total: 1,
      calificados: 1,
      exonerados: 0,
      pendientes: 0,
      noVerificables: 0,
    };

    vi.mocked(calificacionesService.obtener).mockResolvedValue({
      curso: 'Ciencia y Tecnología',
      seccion: '4to A',
      anio: 2026,
      entregable: {
        id: 'h1',
        titulo: 'Primera evaluación',
        fechaLimite: '2026-11-20',
        peso: 1,
        competencia: 'Explica el mundo físico basándose en conocimientos científicos',
      },
      configuracion: {
        tipoRegistro: 'CUALITATIVO',
        minimo: null,
        maximo: null,
        niveles: ['AD', 'A', 'B', 'C'],
      },
      estudiantes: [
        {
          matriculaId: 'm1',
          codigo: 'EST-001',
          nombre: 'Zavala Algo, Juan',
          nota: null,
          nivel: 'B',
          estado: 'CALIFICADA',
        },
      ],
    });

    // Simular que el backend devuelve en previsualizar una validación previa de nivel AD
    vi.mocked(consolidacionNotasService.previsualizar).mockResolvedValueOnce({
      asignacionCursoId: 'asig-1',
      periodoAcademicoId: 'per-1',
      anioEscolarId: 'anio-1',
      anio: 2026,
      tipoRegistro: 'CUALITATIVO',
      periodoEstado: 'ABIERTO',
      notasPersistidas: 1,
      completo: true,
      origen: 'CALCULADO',
      observaciones: [],
      resultados: [
        {
          matriculaId: 'm1',
          estudiante: 'Zavala Algo, Juan',
          competenciaId: 'c1',
          competencia: 'Explica el mundo físico basándose en conocimientos científicos',
          estado: 'CALIFICADO',
          entregablesAplicables: 1,
          evidenciasCalificadas: 1,
          evidenciasPendientes: 0,
          exoneraciones: 0,
          promedioExacto: '4',
          promedioMostrado: null,
          nivelLogro: { id: 'n-ad', nombre: 'AD', valorOrdinal: 4 },
          nivelLogroSugerido: { id: 'n-b', nombre: 'B', valorOrdinal: 2 },
          esValidacionManual: true,
          observacion: 'Persistido en el backend previamente',
          docenteValidador: 'Prof. Ana Salas',
          fechaValidacion: '2026-11-12T10:00:00Z',
          completo: true,
          faltantes: [],
          hojasPendientes: [],
          hojasNoVerificables: [],
        },
      ],
    });

    const wrapper = mount(ConsolidacionCompetenciasColegiada, {
      props: {
        curso: cursoMock,
        periodoId: 'per-1',
        periodoNombre: 'Bimestre 2',
        cobertura: coberturaMock,
        itemsArbol: [
          {
            tipo: 'HOJA_RAIZ',
            id: 'h1',
            titulo: 'Primera evaluación',
            descripcion: '',
            peso: 1,
            pesoCursoPorcentaje: 100,
            competenciaNombre: 'Explica el mundo físico basándose en conocimientos científicos',
            total: 1,
            calificados: 1,
            porcentaje: 100,
            hoja: hoja1,
          },
        ],
        hojas: [hoja1],
      },
    });

    await flushPromises();

    // Entrar a C1
    const lista = wrapper.findComponent({ name: 'CompetenciasListaTarjetas' });
    expect(lista.exists()).toBe(true);
    lista.vm.$emit('seleccionarCompetencia', 'c1');
    await flushPromises();

    // Debe mostrar que el estudiante está validado con nivel AD
    expect(wrapper.text()).toContain('AD');
    expect(wrapper.text()).toContain('Zavala Algo, Juan');
    expect(wrapper.text()).toContain('Validado');
  });

  it('al confirmar en el Drawer de detalle, persiste inmediatamente al backend y cierra el modal', async () => {
    const hoja1: HojaCursoNotas = {
      id: 'h1',
      titulo: 'Primera evaluación',
      descripcion: null,
      estado: 'HABILITADO',
      fechaLimite: null,
      pesoComponente: 1,
      unidad: null,
      competencia: {
        id: 'c1',
        nombre: 'Explica el mundo físico basándose en conocimientos científicos',
      },
      total: 1,
      calificados: 1,
      exonerados: 0,
      pendientes: 0,
      noVerificables: 0,
    };

    vi.mocked(calificacionesService.obtener).mockResolvedValue({
      curso: 'Ciencia y Tecnología',
      seccion: '4to A',
      anio: 2026,
      entregable: {
        id: 'h1',
        titulo: 'Primera evaluación',
        fechaLimite: '2026-11-20',
        peso: 1,
        competencia: 'Explica el mundo físico basándose en conocimientos científicos',
      },
      configuracion: {
        tipoRegistro: 'CUALITATIVO',
        minimo: null,
        maximo: null,
        niveles: ['AD', 'A', 'B', 'C'],
      },
      estudiantes: [
        {
          matriculaId: 'm1',
          codigo: 'EST-001',
          nombre: 'Zavala Algo, Juan',
          nota: null,
          nivel: 'B',
          estado: 'CALIFICADA',
        },
      ],
    });

    vi.mocked(consolidacionNotasService.guardar).mockResolvedValue({
      asignacionCursoId: 'asig-1',
      periodoAcademicoId: 'per-1',
      anioEscolarId: 'anio-1',
      anio: 2026,
      tipoRegistro: 'CUALITATIVO' as never,
      periodoEstado: 'ABIERTO' as never,
      resultados: [],
      notasPersistidas: 1,
      completo: true,
      observaciones: [],
      origen: 'CALCULADO',
    });

    const wrapper = mount(ConsolidacionCompetenciasColegiada, {
      props: {
        curso: cursoMock,
        periodoId: 'per-1',
        periodoNombre: 'Bimestre 2',
        cobertura: coberturaMock,
        itemsArbol: [
          {
            tipo: 'HOJA_RAIZ',
            id: 'h1',
            titulo: 'Primera evaluación',
            descripcion: '',
            peso: 1,
            pesoCursoPorcentaje: 100,
            competenciaNombre: 'Explica el mundo físico basándose en conocimientos científicos',
            total: 1,
            calificados: 1,
            porcentaje: 100,
            hoja: hoja1,
          },
        ],
        hojas: [hoja1],
      },
    });

    await flushPromises();

    const lista = wrapper.findComponent({ name: 'CompetenciasListaTarjetas' });
    lista.vm.$emit('seleccionarCompetencia', 'c1');
    await flushPromises();

    const drawer = wrapper.findComponent({ name: 'DrawerDetalleCompetenciaEstudiante' });
    expect(drawer.exists()).toBe(true);

    drawer.vm.$emit('guardar', {
      matriculaId: 'm1',
      nivel: 'A',
      observacion: 'Acordado en reunión de área',
    });
    await flushPromises();

    expect(consolidacionNotasService.guardar).toHaveBeenCalledWith(
      {
        asignacionCursoId: 'asig-1',
        periodoAcademicoId: 'per-1',
      },
      [
        {
          matriculaId: 'm1',
          competenciaId: 'c1',
          nivel: 'A',
          observacion: 'Acordado en reunión de área',
        },
      ],
      { confirmarCierre: false },
    );
  });

  it('bloquea la edición en modo solo lectura cuando previsualizar devuelve consolidacionConfirmada=true', async () => {
    vi.mocked(consolidacionNotasService.previsualizar).mockResolvedValueOnce({
      asignacionCursoId: 'asig-1',
      periodoAcademicoId: 'per-1',
      anioEscolarId: 'anio-1',
      anio: 2026,
      tipoRegistro: 'CUALITATIVO',
      periodoEstado: 'ABIERTO',
      notasPersistidas: 2,
      completo: true,
      consolidacionConfirmada: true,
      contenidoAreaCompleto: true,
      origen: 'CALCULADO',
      observaciones: [],
      resultados: [],
    });

    const wrapper = mount(ConsolidacionCompetenciasColegiada, {
      props: {
        curso: cursoMock,
        periodoId: 'per-1',
        periodoNombre: 'Bimestre 2',
        cobertura: coberturaMock,
        itemsArbol: [],
        hojas: [],
      },
    });

    await flushPromises();

    expect(wrapper.text()).toContain('modo solo lectura');
    const lista = wrapper.findComponent({ name: 'CompetenciasListaTarjetas' });
    expect(lista.props('finalizada')).toBe(true);
  });
});
