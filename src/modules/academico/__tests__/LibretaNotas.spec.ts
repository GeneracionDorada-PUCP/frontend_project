import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import LibretaConsulta from '../components/libreta/LibretaConsulta.vue';
import LibretaDetalleModal from '../components/libreta/LibretaDetalleModal.vue';
import LibretaEstudiante from '../components/libreta/LibretaEstudiante.vue';
import { libretaNotasService } from '../services/libretaNotasService';
import type { EstudianteLibreta, HojaLibreta, LibretaNotas, UnidadLibreta } from '../types/LibretaNotas';

const pdf = vi.hoisted(() => {
  const encadenado: Record<'set' | 'from' | 'save', ReturnType<typeof vi.fn>> = {
    set: vi.fn<() => unknown>(() => encadenado),
    from: vi.fn<() => unknown>(() => encadenado),
    save: vi.fn<() => Promise<void>>(() => Promise.resolve()),
  };
  return encadenado;
});
vi.mock('html2pdf.js', () => ({ default: () => pdf }));

function hojaLibreta(extra: Partial<HojaLibreta> = {}): HojaLibreta {
  return {
    id: 'h1',
    titulo: 'Práctica de ADN',
    descripcion: null,
    estado: 'HABILITADO',
    pesoComponente: 100,
    fechaLimite: '2026-04-01',
    competencia: { id: 'c1', nombre: 'Indaga' },
    unidad: null,
    estadoResultado: 'CALIFICADO',
    resultado: '18.00',
    ...extra,
  };
}

const libreta: LibretaNotas = {
  matriculaId: 'm1',
  estudiante: {
    id: 'e1',
    codigo: 'EST-1',
    nombre: 'Fernández López, Valeria',
    dni: '74829103',
    correo: null,
  },
  grado: '3.º',
  seccion: 'A',
  tutor: 'Santillán, Marco',
  anioEscolarId: 'anio',
  anio: 2026,
  tipoRegistro: 'CUANTITATIVO',
  periodos: [
    { id: 'p1', orden: 1, estado: 'CERRADO' },
    { id: 'p2', orden: 2, estado: 'ABIERTO' },
    { id: 'p3', orden: 3, estado: 'POR_ABRIR' },
    { id: 'p4', orden: 4, estado: 'POR_ABRIR' },
  ],
  cursos: [
    {
      asignacionCursoId: 'propio',
      curso: 'Biología',
      areaCurricular: 'Ciencia',
      docente: 'Ana Torres',
      horasSemanales: 4,
      detalleDisponible: true,
      bimestres: [
        {
          periodoAcademicoId: 'p1',
          orden: 1,
          estado: 'CALIFICADO',
          resultado: '18.00',
          calificados: 1,
          exigidos: 1,
          unidades: [
            {
              id: 'u1',
              titulo: 'Unidad 1',
              pesoComponente: 50,
              resultado: '18.00',
              hojas: [hojaLibreta()],
            },
          ],
        },
        {
          periodoAcademicoId: 'p2',
          orden: 2,
          estado: 'PENDIENTE',
          resultado: null,
          calificados: 0,
          exigidos: 1,
          unidades: [
            {
              id: null,
              titulo: 'Entregables sin unidad',
              pesoComponente: null,
              resultado: null,
              hojas: [
                hojaLibreta({
                  id: 'h2',
                  titulo: 'Informe',
                  estadoResultado: 'PENDIENTE',
                  resultado: null,
                }),
              ],
            },
          ],
        },
        {
          periodoAcademicoId: 'p3',
          orden: 3,
          estado: 'VACIO',
          resultado: null,
          calificados: 0,
          exigidos: 0,
          unidades: [],
        },
        {
          periodoAcademicoId: 'p4',
          orden: 4,
          estado: 'VACIO',
          resultado: null,
          calificados: 0,
          exigidos: 0,
          unidades: [],
        },
      ],
      calificacionFinal: null,
    },
    {
      asignacionCursoId: 'ajeno',
      curso: 'Física',
      areaCurricular: 'Ciencia',
      docente: 'Carlos Mendoza',
      horasSemanales: 3,
      detalleDisponible: false,
      bimestres: [
        {
          periodoAcademicoId: 'p1',
          orden: 1,
          estado: 'CALIFICADO',
          resultado: '16.00',
          calificados: 1,
          exigidos: 1,
          unidades: [],
        },
        {
          periodoAcademicoId: 'p2',
          orden: 2,
          estado: 'CALIFICADO',
          resultado: '15.00',
          calificados: 1,
          exigidos: 1,
          unidades: [],
        },
        {
          periodoAcademicoId: 'p3',
          orden: 3,
          estado: 'CALIFICADO',
          resultado: '17.00',
          calificados: 1,
          exigidos: 1,
          unidades: [],
        },
        {
          periodoAcademicoId: 'p4',
          orden: 4,
          estado: 'CALIFICADO',
          resultado: '16.00',
          calificados: 1,
          exigidos: 1,
          unidades: [],
        },
      ],
      calificacionFinal: '16.00',
    },
  ],
  competencias: [
    {
      competenciaId: 'c1',
      competencia: 'Indaga mediante métodos científicos',
      cursos: ['Biología'],
      docentes: ['Ana Torres'],
      completo: false,
      bimestres: [
        {
          periodoAcademicoId: 'p1',
          orden: 1,
          estado: 'CALIFICADO',
          resultado: '18.00',
          nivelLogro: 'AD',
        },
        {
          periodoAcademicoId: 'p2',
          orden: 2,
          estado: 'PENDIENTE',
          resultado: null,
          nivelLogro: null,
        },
        { periodoAcademicoId: 'p3', orden: 3, estado: 'VACIO', resultado: null, nivelLogro: null },
        {
          periodoAcademicoId: 'p4',
          orden: 4,
          estado: 'EXONERADO',
          resultado: null,
          nivelLogro: null,
        },
      ],
    },
  ],
  resultadoAnualOficial: null,
  observaciones: [],
};

function montarLibreta(propsExtra: Record<string, unknown> = {}) {
  return mount(LibretaEstudiante, {
    props: { libreta, ...propsExtra },
    global: {
      stubs: {
        LibretaDocumento: { template: '<div class="documento-stub" />' },
        Teleport: true,
      },
    },
  });
}

function filaDe(wrapper: ReturnType<typeof montarLibreta>, curso: string) {
  return wrapper.findAll('tbody tr').find((fila) => fila.text().includes(curso))!;
}

describe('Libreta del estudiante', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.clearAllMocks();
  });

  it('organiza los cursos en columnas por bimestre', () => {
    const wrapper = montarLibreta();

    const columnas = wrapper.findAll('thead th').map((th) => th.text());
    expect(columnas).toEqual(
      expect.arrayContaining(['I Bimestre', 'II Bimestre', 'III Bimestre', 'IV Bimestre', 'Final']),
    );
  });

  it('solo el bimestre en curso muestra Pendiente; los demás quedan vacíos', () => {
    const wrapper = montarLibreta();

    const celdas = filaDe(wrapper, 'Biología')
      .findAll('td')
      .map((td) => td.text());
    expect(celdas[2]).toBe('18.00');
    expect(celdas[3]).toBe('Pendiente');
    expect(celdas[4]).toBe('');
    expect(celdas[5]).toBe('');
  });

  it('la calificación final aparece solo con todos los bimestres', () => {
    const wrapper = montarLibreta();

    expect(filaDe(wrapper, 'Biología').get('.columna-final').text()).toBe('');
    expect(filaDe(wrapper, 'Física').get('.columna-final').text()).toBe('16.00');
    expect(wrapper.text()).toContain('No es una nota anual oficial ni una decisión de promoción');
  });

  it('muestra solo los cursos; el desglose se consulta al hacer click en la celda del bimestre', () => {
    const wrapper = montarLibreta();

    expect(wrapper.find('.fila-entregable').exists()).toBe(false);
    expect(wrapper.text()).not.toContain('Práctica de ADN');
    expect(wrapper.text()).not.toContain('Informe');
    const celdaBtn = filaDe(wrapper, 'Biología').find('button.libreta__celda-btn');
    expect(celdaBtn.exists()).toBe(true);
    expect(celdaBtn.attributes('title')).toContain('Ver detalle');
  });

  it('bloquea el detalle de los cursos a los que el usuario no tiene acceso', () => {
    const wrapper = montarLibreta();

    const fisica = filaDe(wrapper, 'Física');
    expect(fisica.find('.libreta__celda-bloqueada').exists()).toBe(true);
    expect(fisica.find('button.libreta__celda-btn').exists()).toBe(false);
    expect(wrapper.find('.libreta__expandir').exists()).toBe(false);
  });

  it('en competencias muestra el nivel oficial, exonerado y pendiente sin inventar valores', async () => {
    const wrapper = montarLibreta();

    await wrapper.findAll('.libreta__vista')[1]!.trigger('click');

    const celdas = wrapper
      .findAll('tbody tr')[0]!
      .findAll('td')
      .map((td) => td.text());
    expect(celdas[2]).toBe('AD');
    expect(celdas[3]).toBe('Pendiente');
    expect(celdas[4]).toBe('');
    expect(celdas[5]).toBe('EXO');
    expect(wrapper.text()).toContain('Logro destacado');
  });

  it('mantiene deshabilitada la descarga de libreta', async () => {
    const wrapper = montarLibreta();

    const botonDescargar = wrapper
      .findAll('button')
      .find((b) => b.text().includes('Descargar libreta'))!;

    expect(botonDescargar.attributes('disabled')).toBeDefined();
    expect(pdf.save).not.toHaveBeenCalled();
  });

  it('en modo curso aísla el curso y periodo específico mostrando el desglose inline con porcentaje', async () => {
    const wrapper = montarLibreta({
      asignacionCursoId: 'propio',
      periodoAcademicoId: 'p1',
    });

    expect(wrapper.find('.libreta-curso-card').exists()).toBe(true);
    expect(wrapper.find('.libreta__tabla').exists()).toBe(false);
    expect(wrapper.text()).toContain('Biología');
    expect(wrapper.text()).toContain('Bimestre 1');
    expect(wrapper.text()).toContain('Calificación del periodo:');
    expect(wrapper.text()).toContain('Unidad 1');
    expect(wrapper.text()).toContain('NOTA DE UNIDAD: 18.00');
    expect(wrapper.text()).toContain('Práctica de ADN');
    expect(wrapper.text()).toContain('Aporte: 100%');
    expect(wrapper.text()).toContain('Competencia: Indaga');
    expect(wrapper.text()).toContain('Fecha límite: 01/04/2026');
    expect(wrapper.text()).not.toContain('Física');
    expect(wrapper.text()).not.toContain('Sin acceso');
    expect(wrapper.text()).not.toContain('Ver detalle');
  });

  it('en modo curso muestra descripción si existe, y textos por defecto sin competencia y sin fecha límite', async () => {
    const libretaConDetalles: LibretaNotas = {
      ...libreta,
      cursos: [
        {
          ...libreta.cursos[0]!,
          bimestres: [
            {
              ...libreta.cursos[0]!.bimestres[0]!,
              unidades: [
                {
                  id: 'u1',
                  titulo: 'Unidad 1',
                  pesoComponente: 1,
                  resultado: null,
                  hojas: [
                    hojaLibreta({
                      id: 'h-desc',
                      titulo: 'Pasito tuntun',
                      descripcion: 'Guía de ejercicios prácticos de calentamiento',
                      pesoComponente: 1,
                      competencia: null,
                      fechaLimite: null,
                    }),
                  ],
                },
              ],
            },
          ],
        },
      ],
    };

    const wrapper = mount(LibretaEstudiante, {
      props: {
        libreta: libretaConDetalles,
        asignacionCursoId: 'propio',
        periodoAcademicoId: 'p1',
      },
      global: {
        stubs: {
          LibretaDocumento: { template: '<div class="documento-stub" />' },
          Teleport: true,
        },
      },
    });

    expect(wrapper.text()).toContain('Pasito tuntun');
    expect(wrapper.text()).toContain('Guía de ejercicios prácticos de calentamiento');
    expect(wrapper.text()).toContain('Competencia: Sin competencia asociada');
    expect(wrapper.text()).toContain('Fecha límite: Sin fecha límite');
  });

  it('desglosa jerárquicamente subunidades dentro de unidades padre multinivel calculando aportes exactos', async () => {
    const libretaMultinivel: LibretaNotas = {
      ...libreta,
      cursos: [
        {
          asignacionCursoId: 'c-multi',
          curso: 'Álgebra y Trigonometría',
          areaCurricular: 'Matemática',
          docente: 'Test Docente',
          horasSemanales: 4,
          detalleDisponible: true,
          calificacionFinal: '13.03',
          bimestres: [
            {
              periodoAcademicoId: 'p1',
              orden: 1,
              estado: 'CALIFICADO',
              resultado: '13.03',
              calificados: 3,
              exigidos: 3,
              unidades: [
                {
                  id: 'padre-1',
                  titulo: 'PADRE 1 PODEROSO',
                  pesoComponente: 1,
                  resultado: '13.03',
                  hojas: [
                    hojaLibreta({
                      id: 'h-padre2',
                      titulo: 'padre 2',
                      descripcion: 'QU ENO TENDRA NADA',
                      pesoComponente: 55,
                      resultado: '11.00',
                    }),
                  ],
                  subunidades: [
                    {
                      id: 'sub-padre2-sffs',
                      titulo: 'PADRE 2 SFFS',
                      pesoComponente: 45,
                      resultado: '15.50',
                      subunidades: [],
                      hojas: [
                        hojaLibreta({
                          id: 'h-sau1',
                          titulo: 'SAU 1',
                          descripcion: 'SDSDSDD',
                          pesoComponente: 1,
                          resultado: '11.00',
                        }),
                        hojaLibreta({
                          id: 'h-sau2',
                          titulo: 'SAU 2',
                          descripcion: 'SLHFSKFHSD',
                          pesoComponente: 1,
                          resultado: '20.00',
                        }),
                      ],
                    },
                  ],
                },
              ],
            },
          ],
        },
      ],
    };

    const wrapper = mount(LibretaEstudiante, {
      props: {
        libreta: libretaMultinivel,
        asignacionCursoId: 'c-multi',
        periodoAcademicoId: 'p1',
      },
      global: {
        stubs: {
          LibretaDocumento: { template: '<div class="documento-stub" />' },
          Teleport: true,
        },
      },
    });

    const texto = wrapper.text();
    // 1. Debe contener la raíz y el resultado
    expect(texto).toContain('PADRE 1 PODEROSO');
    expect(texto).toContain('13.03');

    // 2. padre 2 es hoja directa con peso 55 de (55+45) -> 55%
    expect(texto).toContain('padre 2');
    expect(texto).toContain('Aporte: 55%');
    expect(texto).toContain('11.00');

    // 3. PADRE 2 SFFS es subunidad con peso 45 de (55+45) -> Aporte: 45% y resultado 15.50
    expect(texto).toContain('PADRE 2 SFFS');
    expect(texto).toContain('Aporte: 45%');
    expect(texto).toContain('15.50');

    // 4. Los nietos SAU 1 y SAU 2 aportan 50% cada uno dentro de PADRE 2 SFFS
    expect(texto).toContain('SAU 1');
    expect(texto).toContain('SAU 2');
    expect(texto).toContain('Aporte: 50%');
    expect(texto).toContain('20.00');
  });

  it('en modo curso y pestaña competencias filtra a las competencias del curso y periodo actual', async () => {
    const wrapper = montarLibreta({
      asignacionCursoId: 'propio',
      periodoAcademicoId: 'p1',
    });

    await wrapper.findAll('.libreta__vista')[1]!.trigger('click');

    expect(wrapper.text()).toContain('Indaga mediante métodos científicos');
    const encabezados = wrapper.findAll('thead th').map((th) => th.text());
    expect(encabezados).toContain('I Bimestre');
    expect(encabezados).not.toContain('II Bimestre');
    expect(encabezados).not.toContain('Curso y docente');
  });

  it('al hacer click en una nota bimestral abre el modal de detalle para ese bimestre específico', async () => {
    const wrapper = montarLibreta();

    // Hacemos click en la celda de Biología (I Bimestre con 18.00)
    const celdaBtn = filaDe(wrapper, 'Biología').findAll('button.libreta__celda-btn')[0]!;
    await celdaBtn.trigger('click');

    // Debe abrir el modal con el título y las unidades del I Bimestre sin el selector de periodos
    expect(wrapper.text()).toContain('Biología — I Bimestre');
    expect(wrapper.text()).toContain('Unidad 1');
    expect(wrapper.text()).toContain('Práctica de ADN');
    // En modo bimestre fijo, el selector de periodos en el slot no se renderiza
    expect(wrapper.find('.selector-periodos').exists()).toBe(false);
  });

  it('muestra la jerarquía completa del modal de entregables, incluyendo nietos', () => {
    const hoja = hojaLibreta({ id: 'hoja-nivel-3', titulo: 'Hoja nivel 3' });
    const unidades: UnidadLibreta[] = [
      {
        id: 'padre-nivel-1',
        titulo: 'Padre nivel 1',
        pesoComponente: 100,
        resultado: '18.00',
        hojas: [],
        subunidades: [
          {
            id: 'padre-nivel-2',
            titulo: 'Padre nivel 2',
            pesoComponente: 100,
            resultado: '18.00',
            hojas: [],
            subunidades: [
              {
                id: 'padre-nivel-3',
                titulo: 'Padre nivel 3',
                pesoComponente: 100,
                resultado: '18.00',
                hojas: [hoja],
                subunidades: [],
              },
            ],
          },
        ],
      },
    ];

    const wrapper = mount(LibretaDetalleModal, {
      props: {
        modelValue: true,
        titulo: 'Biología — III Bimestre',
        descripcion: 'Detalle de entregables',
        unidades,
      },
      global: { stubs: { Teleport: true } },
    });

    expect(wrapper.text()).toContain('Padre nivel 1');
    expect(wrapper.text()).toContain('Padre nivel 2');
    expect(wrapper.text()).toContain('Padre nivel 3');
    expect(wrapper.text()).toContain('Hoja nivel 3');
    expect(wrapper.findAll('.arbol-fila--padre')).toHaveLength(3);
  });

  it('agrupa las competencias por área curricular en la tabla oficial y permite consultar su detalle por bimestre', async () => {
    const wrapper = montarLibreta();

    await wrapper.findAll('.libreta__vista')[1]!.trigger('click');

    // Debe agrupar por el área (Ciencia)
    expect(wrapper.find('.libreta__col-area').exists()).toBe(true);
    expect(wrapper.find('.libreta__area-nombre').text()).toBe('Ciencia');
    expect(wrapper.text()).toContain('Indaga mediante métodos científicos');

    // Click en la celda AD del I Bimestre
    const btnCompetencia = wrapper.find('button.libreta__celda-btn--competencia');
    expect(btnCompetencia.exists()).toBe(true);
    await btnCompetencia.trigger('click');

    // Debe abrir el modal para esa competencia y ese bimestre
    expect(wrapper.text()).toContain('Indaga mediante métodos científicos — I Bimestre');
  });
});

describe('Consulta de libretas', () => {
  const estudiante: EstudianteLibreta = {
    matriculaId: 'm1',
    estudianteId: 'e1',
    codigo: 'EST-1',
    nombre: 'Fernández López, Valeria',
    dni: '74829103',
    correo: null,
    grado: '3.º',
    seccion: 'A',
    anioEscolarId: 'anio',
    anio: 2026,
  };
  const otro: EstudianteLibreta = {
    ...estudiante,
    matriculaId: 'm2',
    codigo: 'EST-2',
    nombre: 'Ramírez Torres, Diego',
  };

  beforeEach(() => {
    setActivePinia(createPinia());
    vi.spyOn(libretaNotasService, 'consultar').mockResolvedValue(libreta);
    vi.spyOn(libretaNotasService, 'listarSecciones').mockResolvedValue([]);
    vi.spyOn(libretaNotasService, 'listarAnios').mockResolvedValue([
      { id: 'anio', anio: 2026, estado: 'ACTIVO' },
    ]);
  });
  afterEach(() => vi.restoreAllMocks());

  function montar(props = {}) {
    return mount(LibretaConsulta, {
      props,
      global: { stubs: { LibretaDocumento: true, Teleport: true } },
    });
  }

  it('selecciona el año activo y lista a los estudiantes permitidos', async () => {
    const listar = vi
      .spyOn(libretaNotasService, 'listarEstudiantes')
      .mockResolvedValue([estudiante, otro]);

    const wrapper = montar();
    await flushPromises();

    expect(listar).toHaveBeenCalledWith('anio', undefined, undefined);
    expect(wrapper.text()).toContain('Ramírez Torres, Diego');
  });

  it('busca por nombre o código y abre la libreta del elegido', async () => {
    vi.spyOn(libretaNotasService, 'listarEstudiantes').mockResolvedValue([estudiante, otro]);

    const wrapper = montar();
    await flushPromises();
    await wrapper.get('input[type="search"]').setValue('EST-2');
    expect(wrapper.text()).not.toContain('Fernández');
    await wrapper
      .findAll('button')
      .find((b) => b.text().includes('Ver notas'))!
      .trigger('click');
    await flushPromises();

    expect(libretaNotasService.consultar).toHaveBeenCalledWith('m2');
  });

  it('con un solo estudiante, como un apoderado, abre directo y no ofrece cambiar', async () => {
    vi.spyOn(libretaNotasService, 'listarEstudiantes').mockResolvedValue([estudiante]);

    const wrapper = montar();
    await flushPromises();

    expect(libretaNotasService.consultar).toHaveBeenCalledWith('m1');
    expect(wrapper.text()).toContain('Fernández López, Valeria');
    expect(wrapper.text()).not.toContain('Cambiar estudiante');
  });

  it('desde un curso usa el año fijo y la sección de ese curso', async () => {
    const listar = vi
      .spyOn(libretaNotasService, 'listarEstudiantes')
      .mockResolvedValue([otro, estudiante]);

    montar({ anioEscolarId: 'anio', asignacionCursoId: 'a1' });
    await flushPromises();

    expect(libretaNotasService.listarAnios).not.toHaveBeenCalled();
    expect(listar).toHaveBeenCalledWith('anio', 'a1', undefined);
  });

  it('muestra el rechazo del servidor sin inventar datos', async () => {
    vi.spyOn(libretaNotasService, 'listarEstudiantes').mockRejectedValue(new Error('Sin permiso'));

    const wrapper = montar();
    await flushPromises();

    expect(wrapper.text()).toContain('Sin permiso');
  });

  it('en modo general muestra los apartados de asistencia, comportamiento y apreciaciones del tutor', async () => {
    const libretaConAsistencia: LibretaNotas = {
      ...libreta,
      tutor: 'Prof. Mario Vargas',
      asistencia: [
        {
          periodoAcademicoId: 'p1',
          orden: 1,
          inasistenciasJustificadas: 2,
          inasistenciasInjustificadas: 1,
          tardanzasJustificadas: 3,
          tardanzasInjustificadas: 0,
        },
      ],
      comportamiento: [
        {
          periodoAcademicoId: 'p1',
          orden: 1,
          nota: 'AD',
        },
      ],
      apreciaciones: [
        {
          periodoAcademicoId: 'p1',
          orden: 1,
          texto: 'Excelente desempeño y participación constante.',
        },
      ],
    };

    const wrapper = mount(LibretaEstudiante, {
      props: {
        libreta: libretaConAsistencia,
      },
      global: {
        stubs: {
          LibretaDocumento: { template: '<div class="documento-stub" />' },
          Teleport: true,
        },
      },
    });

    expect(wrapper.text()).toContain('Resumen de asistencia del estudiante');
    expect(wrapper.text()).toContain('COMPORTAMIENTO*');
    expect(wrapper.text()).toContain('APRECIACIONES DEL TUTOR SOBRE EL COMPORTAMIENTO DEL ESTUDIANTE');
    expect(wrapper.text()).toContain('Prof. Mario Vargas');
    expect(wrapper.text()).toContain('Excelente desempeño y participación constante.');
  });
});
