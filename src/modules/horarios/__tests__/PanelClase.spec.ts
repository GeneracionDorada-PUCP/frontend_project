import { DOMWrapper, flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import PanelClase from '@/modules/horarios/components/PanelClase.vue';
import type { SeleccionCelda } from '@/modules/horarios/components/GrillaHorario.vue';
import { armadoHorariosService } from '@/modules/horarios/services/armadoHorariosService';
import { useArmadoHorarioStore } from '@/modules/horarios/stores/armadoHorarioStore';
import type {
  VistaDisponibilidad,
  VistaDocentesCurso,
  VistaEspacios,
} from '@/modules/horarios/types/Horario';
import { useNotificacionesStore } from '@/shared/stores/useNotificacionesStore';

import { vistaDePrueba } from './horarioDePrueba';

vi.mock('@/modules/horarios/services/armadoHorariosService');

const confirmarMock = vi.hoisted(() => vi.fn<() => Promise<boolean>>());
vi.mock('@/shared/composables/useConfirmar', () => ({ useConfirmar: () => confirmarMock }));

const docentes = [
  { id: 'd1', nombre: 'Rosa Quispe' },
  { id: 'd2', nombre: 'Luis Rojas' },
];

const configuracion = { headers: {} } as InternalAxiosRequestConfig;

function errorApi(status: number, codigo: string, message: string): AxiosError {
  return new AxiosError('fallo', AxiosError.ERR_BAD_REQUEST, configuracion, null, {
    status,
    statusText: '',
    headers: {},
    config: configuracion,
    data: { statusCode: status, message, codigo },
  });
}

function disponibilidad(parcial: Partial<VistaDisponibilidad> = {}): VistaDisponibilidad {
  return {
    docenteFijoId: null,
    crucesSeccion: [],
    docentes: docentes.map((docente) => ({ docente, cruces: [] })),
    ...parcial,
  };
}

const montados: VueWrapper[] = [];

/** El panel se dibuja en el body (Teleport): se consulta el documento y no el componente. */
function cuerpo(): DOMWrapper<HTMLElement> {
  return new DOMWrapper(document.body);
}

async function montar(seleccion: SeleccionCelda, soloLectura = false, vista = vistaDePrueba()) {
  const pinia = createPinia();
  setActivePinia(pinia);
  vi.mocked(armadoHorariosService.obtener).mockResolvedValue(vista);
  const store = useArmadoHorarioStore();
  await store.abrirHorario('sec1');

  const wrapper = mount(PanelClase, {
    props: { seleccion, soloLectura },
    global: { plugins: [pinia] },
    attachTo: document.body,
  });
  montados.push(wrapper);
  await flushPromises();
  return { wrapper, store };
}

function combos() {
  return cuerpo().findAll('[role="combobox"]');
}

/** Abre la lista desplegable número `posicion` del panel y elige la opción que empieza con `texto`. */
async function elegir(posicion: number, texto: string): Promise<void> {
  await combos()[posicion]?.trigger('click');
  const opcion = cuerpo()
    .findAll('[role="option"]')
    .find((o) => o.find('.base-select__texto-opcion').text().startsWith(texto));
  await opcion?.trigger('click');
  await flushPromises();
}

function etiquetasDeOpciones(): string[] {
  return cuerpo()
    .findAll('[role="option"]')
    .map((o) => o.find('.base-select__texto-opcion').text());
}

function boton(texto: string) {
  return cuerpo()
    .findAll('button')
    .find((b) => b.text() === texto);
}

const ESPACIOS: VistaEspacios = {
  aulaBase: { id: 'base', nombre: 'Aula 101', capacidad: 35 },
  aulaBaseOcupada: null,
  disponibles: [
    { id: 'lab', nombre: 'Laboratorio de Ciencias', tipo: 'LABORATORIO', capacidad: 40 },
    { id: 'aula2', nombre: 'Aula 202', tipo: 'AULA', capacidad: 35 },
  ],
  noDisponibles: [
    {
      espacio: { id: 'sala', nombre: 'Sala de cómputo', tipo: 'SALA_DE_COMPUTO', capacidad: 30 },
      motivo: { codigo: 'OCUPADO', mensaje: 'Ocupado por 2.° A', seccionId: 's2' },
    },
    {
      espacio: { id: 'chica', nombre: 'Sala chica', tipo: 'OTRO', capacidad: 10 },
      motivo: { codigo: 'CAPACIDAD_INSUFICIENTE', mensaje: 'Capacidad 10 menor al aforo 30' },
    },
  ],
};

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(armadoHorariosService.consultarEspacios).mockResolvedValue(ESPACIOS);
  vi.mocked(armadoHorariosService.consultarDisponibilidad).mockResolvedValue(disponibilidad());
  vi.mocked(armadoHorariosService.consultarDocentesDeCurso).mockResolvedValue({
    docenteActualId: 'd1',
    docentes: docentes.map((docente) => ({ docente, cruces: [] })),
  });
});

afterEach(() => {
  montados.splice(0).forEach((w) => w.unmount());
  document.body.innerHTML = '';
  document.body.style.overflow = '';
});

// En la matriz de prueba, el martes a las 08:00 hay tres franjas libres seguidas (índice 0).
const MARTES_PRIMERA: SeleccionCelda = { dia: 'MARTES', indiceFranja: 0 };
// El lunes a las 09:50 hay una sola franja libre, después de la clase de Matemática.
const LUNES_ULTIMA: SeleccionCelda = { dia: 'LUNES', indiceFranja: 2 };
const LUNES_CLASE: SeleccionCelda = { dia: 'LUNES', indiceFranja: 0 };

describe('PanelClase: estructura del panel', () => {
  it('es un panel modal con título y subtítulo con el día y la franja', async () => {
    await montar(MARTES_PRIMERA);

    const dialogo = cuerpo().find('[role="dialog"]');
    expect(dialogo.attributes('aria-modal')).toBe('true');
    expect(cuerpo().find('h2').text()).toBe('Nueva asignación de bloque');
    expect(dialogo.text()).toContain('Martes 08:00 – 08:45');
  });

  it('muestra la tarjeta de horario heredada de la fila con su duración', async () => {
    await montar(MARTES_PRIMERA);

    const tarjeta = cuerpo().find('[aria-label="Horario de la franja"]');

    expect(tarjeta.text()).toContain('Heredado de la fila');
    expect(tarjeta.text()).toContain('08:00 – 08:45');
    expect(tarjeta.text()).toContain('Duración: 45 minutos (1 hora)');
    expect(tarjeta.text()).toContain('Martes');
  });

  it('ofrece elegir el espacio de la clase con su selector', async () => {
    await montar(MARTES_PRIMERA);

    expect(cuerpo().text()).toContain('Espacio / Aula');
  });

  it('recuerda la regla institucional de cruces y el efecto de los cruces', async () => {
    await montar(MARTES_PRIMERA);

    expect(cuerpo().find('[aria-label="Regla institucional"]').text()).toContain(
      'Ningún docente puede impartir clases en dos secciones a la misma hora',
    );
    expect(cuerpo().text()).toContain('Los cruces impiden la publicación definitiva');
  });

  it('Escape cierra el panel', async () => {
    const { wrapper } = await montar(MARTES_PRIMERA);

    await cuerpo().find('[role="dialog"]').trigger('keydown', { key: 'Escape' });

    expect(wrapper.emitted('cerrar')).toHaveLength(1);
  });

  it('la X lo cierra', async () => {
    const { wrapper } = await montar(MARTES_PRIMERA);

    await cuerpo().find('button[aria-label="Cerrar panel"]').trigger('click');

    expect(wrapper.emitted('cerrar')).toHaveLength(1);
  });

  it('el botón Cancelar lo cierra', async () => {
    const { wrapper } = await montar(MARTES_PRIMERA);

    await boton('Cancelar')?.trigger('click');

    expect(wrapper.emitted('cerrar')).toHaveLength(1);
  });
});

describe('PanelClase: clase nueva', () => {
  it('pide curso, horas y docente', async () => {
    await montar(MARTES_PRIMERA);

    const etiquetas = cuerpo()
      .findAll('label')
      .map((l) => l.text().replace('*', '').trim());

    expect(etiquetas).toEqual([
      'Curso asignado',
      'Cantidad de horas',
      'Docente titular',
      'Espacio / Aula',
    ]);
    expect(combos()).toHaveLength(4);
  });

  it('ofrece los cursos con su avance y bloquea los completos o sin horas definidas', async () => {
    await montar(MARTES_PRIMERA);

    await combos()[0]?.trigger('click');

    expect(etiquetasDeOpciones()).toEqual([
      'Matemática · 2/4 h',
      'Comunicación · 0/2 h',
      'Arte · sin horas definidas',
    ]);
    expect(cuerpo().findAll('[role="option"]')[2]?.attributes('aria-disabled')).toBe('true');
  });

  it('al elegir un curso propone 1 hora y limita las horas a las que quedan y a las libres', async () => {
    await montar(MARTES_PRIMERA);

    await elegir(0, 'Matemática');
    await combos()[1]?.trigger('click');

    // A Matemática le quedan 2 h y hay 3 franjas libres: máximo 2.
    expect(etiquetasDeOpciones()).toEqual(['1 hora', '2 horas']);
    expect(combos()[1]?.text()).toBe('1 hora');
  });

  it('con una sola franja libre solo se puede elegir 1 hora', async () => {
    await montar(LUNES_ULTIMA);

    await elegir(0, 'Matemática');
    await combos()[1]?.trigger('click');

    expect(etiquetasDeOpciones()).toEqual(['1 hora']);
  });

  it('la tarjeta de horario se actualiza con las horas elegidas', async () => {
    await montar(MARTES_PRIMERA);

    await elegir(0, 'Comunicación');
    await elegir(1, '2 horas');

    const tarjeta = cuerpo().find('[aria-label="Horario de la franja"]');
    expect(tarjeta.text()).toContain('08:00 – 09:30');
    expect(tarjeta.text()).toContain('Duración: 90 minutos (2 horas)');
    expect(cuerpo().find('[role="dialog"]').text()).toContain('Martes 08:00 – 09:30');
  });

  it('consulta los docentes disponibles con las franjas de la clase', async () => {
    await montar(MARTES_PRIMERA);

    await elegir(0, 'Comunicación');
    await elegir(1, '2 horas');

    expect(armadoHorariosService.consultarDisponibilidad).toHaveBeenLastCalledWith('sec1', {
      componenteId: 'com',
      dia: 'MARTES',
      franjaIds: ['f1', 'f2'],
    });
  });

  it('el selector de docente muestra una carga mientras llega la lista', async () => {
    await montar(MARTES_PRIMERA);
    let responder: (vista: VistaDisponibilidad) => void = () => undefined;
    vi.mocked(armadoHorariosService.consultarDisponibilidad).mockReturnValue(
      new Promise((resolver) => {
        responder = resolver;
      }),
    );

    await elegir(0, 'Comunicación');

    expect(combos()[2]?.attributes('aria-busy')).toBe('true');
    expect(combos()[2]?.attributes('disabled')).toBeDefined();

    responder(disponibilidad());
    await flushPromises();

    expect(combos()[2]?.attributes('aria-busy')).toBeUndefined();
    expect(combos()[2]?.attributes('disabled')).toBeUndefined();
  });

  it('rotula como Ocupado y bloquea a los docentes con cruce en esas franjas', async () => {
    vi.mocked(armadoHorariosService.consultarDisponibilidad).mockResolvedValue(
      disponibilidad({
        docentes: [
          { docente: docentes[0]!, cruces: [] },
          {
            docente: docentes[1]!,
            cruces: [{ tipo: 'DOCENTE', dia: 'MARTES', franjaId: 'f1', seccionId: 'otra' }],
          },
        ],
      }),
    );
    await montar(MARTES_PRIMERA);

    await elegir(0, 'Comunicación');
    await combos()[2]?.trigger('click');
    const opciones = cuerpo().findAll('[role="option"]');

    expect(etiquetasDeOpciones()).toEqual(['Rosa Quispe', 'Luis Rojas']);
    expect(opciones[1]?.find('.base-badge-estado').text()).toBe('Ocupado');
    expect(opciones[1]?.attributes('aria-disabled')).toBe('true');
    expect(opciones[0]?.find('.base-badge-estado').exists()).toBe(false);
  });

  it('si el curso ya tiene docente en la sección lo deja elegido y lo avisa', async () => {
    vi.mocked(armadoHorariosService.consultarDisponibilidad).mockResolvedValue(
      disponibilidad({
        docenteFijoId: 'd1',
        docentes: [{ docente: docentes[0]!, cruces: [] }],
      }),
    );
    await montar(MARTES_PRIMERA);

    await elegir(0, 'Matemática');

    expect(combos()[2]?.text()).toBe('Rosa Quispe');
    expect(cuerpo().text()).toContain('Rosa Quispe ya dicta este curso en esta sección.');
  });

  it('si el docente fijo del curso ya no está disponible lo dice y no afirma que no haya docentes', async () => {
    vi.mocked(armadoHorariosService.consultarDisponibilidad).mockResolvedValue(
      disponibilidad({ docenteFijoId: 'd1', docentes: [] }),
    );
    await montar(MARTES_PRIMERA);

    await elegir(0, 'Matemática');

    expect(cuerpo().text()).toContain(
      'Rosa Quispe ya dicta este curso en esta sección, pero ya no está disponible. Elija otro docente.',
    );
    expect(cuerpo().text()).not.toContain('Este curso no tiene docentes habilitados.');
  });

  it('avisa cuando el curso no tiene docentes habilitados', async () => {
    vi.mocked(armadoHorariosService.consultarDisponibilidad).mockResolvedValue(
      disponibilidad({ docentes: [] }),
    );
    await montar(MARTES_PRIMERA);

    await elegir(0, 'Comunicación');

    expect(cuerpo().text()).toContain('Este curso no tiene docentes habilitados.');
  });

  it('no deja guardar hasta elegir curso, horas y docente', async () => {
    await montar(MARTES_PRIMERA);

    expect(boton('Guardar asignación')?.attributes('disabled')).toBeDefined();

    await elegir(0, 'Comunicación');
    expect(boton('Guardar asignación')?.attributes('disabled')).toBeDefined();

    await elegir(2, 'Rosa Quispe');
    expect(boton('Guardar asignación')?.attributes('disabled')).toBeUndefined();
  });

  it('guarda la clase, avisa con un toast y se cierra', async () => {
    vi.mocked(armadoHorariosService.colocarClase).mockResolvedValue(vistaDePrueba());
    const { wrapper } = await montar(MARTES_PRIMERA);
    await elegir(0, 'Comunicación');
    await elegir(1, '2 horas');
    await elegir(2, 'Luis Rojas');

    await boton('Guardar asignación')?.trigger('click');
    await flushPromises();

    expect(armadoHorariosService.colocarClase).toHaveBeenCalledWith('sec1', {
      componenteId: 'com',
      docenteId: 'd2',
      dia: 'MARTES',
      franjaIds: ['f1', 'f2'],
    });
    expect(useNotificacionesStore().cola[0]?.mensaje).toContain('Comunicación');
    expect(wrapper.emitted('cerrar')).toHaveLength(1);
  });

  it('un cruce al guardar se muestra como incompatibilidad detectada y no se cierra', async () => {
    vi.mocked(armadoHorariosService.colocarClase).mockRejectedValue(
      errorApi(409, 'CRUCE', 'Hay cruces de docente o de sección en las franjas elegidas'),
    );
    const { wrapper } = await montar(MARTES_PRIMERA);
    await elegir(0, 'Comunicación');
    await elegir(2, 'Rosa Quispe');

    await boton('Guardar asignación')?.trigger('click');
    await flushPromises();

    const alerta = cuerpo().find('[role="alert"], [role="status"].base-alerta');
    expect(cuerpo().text()).toContain('Incompatibilidad detectada');
    expect(cuerpo().text()).toContain('Hay cruces de docente o de sección');
    expect(alerta.exists()).toBe(true);
    expect(wrapper.emitted('cerrar')).toBeUndefined();
  });

  it('otro error del servidor se muestra sin el título de incompatibilidad', async () => {
    vi.mocked(armadoHorariosService.colocarClase).mockRejectedValue(
      errorApi(409, 'HORAS_EXCEDIDAS', 'La clase supera las horas semanales del curso'),
    );
    await montar(MARTES_PRIMERA);
    await elegir(0, 'Comunicación');
    await elegir(2, 'Rosa Quispe');

    await boton('Guardar asignación')?.trigger('click');
    await flushPromises();

    expect(cuerpo().text()).toContain('La clase supera las horas semanales del curso');
    expect(cuerpo().text()).not.toContain('Incompatibilidad detectada');
  });

  it('en solo lectura una franja libre no ofrece el formulario', async () => {
    await montar(MARTES_PRIMERA, true);

    expect(combos()).toHaveLength(0);
    expect(cuerpo().text()).toContain('Esta franja está libre.');
    expect(boton('Guardar asignación')).toBeUndefined();
    expect(boton('Cerrar')).toBeDefined();
  });
});

describe('PanelClase: clase existente', () => {
  const docentesCurso: VistaDocentesCurso = {
    docenteActualId: 'd1',
    docentes: [
      { docente: docentes[0]!, cruces: [] },
      { docente: docentes[1]!, cruces: [] },
    ],
  };

  beforeEach(() => {
    vi.mocked(armadoHorariosService.consultarDocentesDeCurso).mockResolvedValue(docentesCurso);
  });

  it('muestra el título de edición, el curso (solo lectura), el rango y la duración', async () => {
    await montar(LUNES_CLASE);

    expect(cuerpo().find('h2').text()).toBe('Editar asignación de bloque');
    expect(cuerpo().find('[role="dialog"]').text()).toContain('Lunes 08:00 – 09:30');
    expect(cuerpo().text()).toContain('Duración: 90 minutos (2 horas)');
    expect(combos()[0]?.text()).toBe('Matemática');
    expect(combos()[0]?.attributes('disabled')).toBeDefined();
  });

  it('avisa que cambiar el docente afecta todas las clases del curso', async () => {
    await montar(LUNES_CLASE);

    expect(cuerpo().text()).toContain('afecta todas las clases de Matemática');
  });

  it('lista los docentes del curso, marca al actual y bloquea a los que tendrían cruce', async () => {
    vi.mocked(armadoHorariosService.consultarDocentesDeCurso).mockResolvedValue({
      docenteActualId: 'd1',
      docentes: [
        { docente: docentes[0]!, cruces: [] },
        {
          docente: docentes[1]!,
          cruces: [
            { tipo: 'DOCENTE', dia: 'LUNES', franjaId: 'f1', seccionId: 'x' },
            { tipo: 'DOCENTE', dia: 'LUNES', franjaId: 'f2', seccionId: 'x' },
          ],
        },
      ],
    });
    await montar(LUNES_CLASE);

    await combos()[1]?.trigger('click');
    const opciones = cuerpo().findAll('[role="option"]');

    expect(etiquetasDeOpciones()).toEqual(['Rosa Quispe', 'Luis Rojas']);
    expect(opciones[0]?.find('.base-badge-estado').text()).toBe('Actual');
    expect(opciones[1]?.find('.base-badge-estado').text()).toBe('Cruce en 2 clases');
    expect(opciones[1]?.attributes('aria-disabled')).toBe('true');
  });

  it('el selector de docente muestra una carga mientras llega la lista', async () => {
    let responder: (vista: VistaDocentesCurso) => void = () => undefined;
    vi.mocked(armadoHorariosService.consultarDocentesDeCurso).mockReturnValue(
      new Promise((resolver) => {
        responder = resolver;
      }),
    );
    const pinia = createPinia();
    setActivePinia(pinia);
    vi.mocked(armadoHorariosService.obtener).mockResolvedValue(vistaDePrueba());
    await useArmadoHorarioStore().abrirHorario('sec1');
    const wrapper = mount(PanelClase, {
      props: { seleccion: LUNES_CLASE },
      global: { plugins: [pinia] },
      attachTo: document.body,
    });
    montados.push(wrapper);
    await flushPromises();

    expect(combos()[1]?.attributes('aria-busy')).toBe('true');

    responder(docentesCurso);
    await flushPromises();

    expect(combos()[1]?.attributes('aria-busy')).toBeUndefined();
    // El control cerrado muestra el nombre y, a su lado, la insignia de la opción elegida.
    expect(combos()[1]?.find('.base-select__texto').text()).toBe('Rosa Quispe');
  });

  it('solo permite guardar cuando el docente es distinto del actual', async () => {
    await montar(LUNES_CLASE);

    expect(boton('Guardar asignación')?.attributes('disabled')).toBeDefined();

    await elegir(1, 'Luis Rojas');
    expect(boton('Guardar asignación')?.attributes('disabled')).toBeUndefined();
  });

  it('cambia el docente del curso y se cierra', async () => {
    vi.mocked(armadoHorariosService.reasignarDocente).mockResolvedValue(vistaDePrueba());
    const { wrapper } = await montar(LUNES_CLASE);
    await elegir(1, 'Luis Rojas');

    await boton('Guardar asignación')?.trigger('click');
    await flushPromises();

    expect(armadoHorariosService.reasignarDocente).toHaveBeenCalledWith('sec1', 'mate', 'd2');
    expect(wrapper.emitted('cerrar')).toHaveLength(1);
  });

  it('un cruce al cambiar el docente se muestra como incompatibilidad detectada', async () => {
    vi.mocked(armadoHorariosService.reasignarDocente).mockRejectedValue(
      errorApi(409, 'CRUCE', 'Hay cruces de docente o de sección en las franjas elegidas'),
    );
    const { wrapper } = await montar(LUNES_CLASE);
    await elegir(1, 'Luis Rojas');

    await boton('Guardar asignación')?.trigger('click');
    await flushPromises();

    expect(cuerpo().text()).toContain('Incompatibilidad detectada');
    expect(wrapper.emitted('cerrar')).toBeUndefined();
  });

  it('libera la clase tras confirmar', async () => {
    vi.mocked(armadoHorariosService.liberarClase).mockResolvedValue(vistaDePrueba());
    confirmarMock.mockResolvedValue(true);
    const { wrapper } = await montar(LUNES_CLASE);

    await boton('Liberar clase')?.trigger('click');
    await flushPromises();

    expect(confirmarMock).toHaveBeenCalledWith(expect.objectContaining({ peligro: true }));
    expect(armadoHorariosService.liberarClase).toHaveBeenCalledWith('sec1', {
      dia: 'LUNES',
      franjaIds: ['f1', 'f2'],
    });
    expect(wrapper.emitted('cerrar')).toHaveLength(1);
  });

  it('al liberar la última clase del curso avisa que podrá elegir otro docente', async () => {
    confirmarMock.mockResolvedValue(false);
    await montar(LUNES_CLASE);

    await boton('Liberar clase')?.trigger('click');
    await flushPromises();

    // En la matriz de prueba Matemática tiene 2 horas asignadas y esta clase es de 2.
    expect(confirmarMock).toHaveBeenCalledWith(
      expect.objectContaining({
        mensaje: expect.stringContaining('última clase del curso'),
      }),
    );
  });

  it('si al curso le quedan otras clases avisa que conserva su docente', async () => {
    confirmarMock.mockResolvedValue(false);
    const base = vistaDePrueba();
    await montar(
      LUNES_CLASE,
      false,
      vistaDePrueba({
        cursos: base.cursos.map((c) =>
          c.componenteId === 'mate' ? { ...c, horasAsignadas: 4 } : c,
        ),
      }),
    );

    await boton('Liberar clase')?.trigger('click');
    await flushPromises();

    expect(confirmarMock).toHaveBeenCalledWith(
      expect.objectContaining({
        mensaje: expect.stringContaining('conserva su docente mientras tenga otras clases'),
      }),
    );
  });

  it('no libera la clase si se cancela la confirmación', async () => {
    confirmarMock.mockResolvedValue(false);
    const { wrapper } = await montar(LUNES_CLASE);

    await boton('Liberar clase')?.trigger('click');
    await flushPromises();

    expect(armadoHorariosService.liberarClase).not.toHaveBeenCalled();
    expect(wrapper.emitted('cerrar')).toBeUndefined();
  });

  it('en solo lectura muestra la clase sin acciones, sin consultas y sin la regla', async () => {
    await montar(LUNES_CLASE, true);

    expect(cuerpo().find('h2').text()).toBe('Detalle de la asignación');
    expect(cuerpo().text()).toContain('Rosa Quispe');
    expect(combos()).toHaveLength(1);
    expect(boton('Liberar clase')).toBeUndefined();
    expect(boton('Guardar asignación')).toBeUndefined();
    expect(boton('Cerrar')).toBeDefined();
    expect(cuerpo().find('[aria-label="Regla institucional"]').exists()).toBe(false);
    expect(armadoHorariosService.consultarDocentesDeCurso).not.toHaveBeenCalled();
  });
});

describe('PanelClase: espacio de la clase', () => {
  const AULA = { id: 'base', nombre: 'Aula 101', capacidad: 35 };
  const vistaConAula = (aulaBase: typeof AULA | null) => {
    const base = vistaDePrueba();
    return vistaDePrueba({ seccion: { ...base.seccion, aulaBase } });
  };

  it('al elegir curso y horas consulta los espacios de esas franjas', async () => {
    await montar(MARTES_PRIMERA, false, vistaConAula(AULA));
    await elegir(0, 'Comunicación');
    await elegir(1, '2 horas');

    expect(armadoHorariosService.consultarEspacios).toHaveBeenLastCalledWith('sec1', {
      dia: 'MARTES',
      franjaIds: ['f1', 'f2'],
    });
  });

  it('ofrece primero el aula base y debajo solo los espacios disponibles', async () => {
    await montar(MARTES_PRIMERA, false, vistaConAula(AULA));
    await elegir(0, 'Comunicación');
    await combos()[3]?.trigger('click');

    expect(etiquetasDeOpciones()).toEqual([
      'Aula base de la sección (Aula 101)',
      'Aula 202 · Aula · 35 plazas',
      'Laboratorio de Ciencias · Laboratorio · 40 plazas',
    ]);
  });

  it('resume los espacios no disponibles y da el motivo de cada uno', async () => {
    await montar(MARTES_PRIMERA, false, vistaConAula(AULA));
    await elegir(0, 'Comunicación');

    const resumen = cuerpo().find('.panel__no-disponibles');
    expect(resumen.find('summary').text()).toBe('2 espacios no disponibles en esta franja');
    expect(resumen.text()).toContain('Sala de cómputo · Ocupado por 2.° A');
    expect(resumen.text()).toContain('Sala chica · Capacidad 10 menor al aforo 30');
  });

  it('una clase nueva sin espacio propio no envía espacioId', async () => {
    vi.mocked(armadoHorariosService.colocarClase).mockResolvedValue(vistaDePrueba());
    await montar(MARTES_PRIMERA, false, vistaConAula(AULA));
    await elegir(0, 'Comunicación');
    await elegir(1, '2 horas');
    await elegir(2, 'Luis Rojas');

    await boton('Guardar asignación')?.trigger('click');
    await flushPromises();

    const dto = vi.mocked(armadoHorariosService.colocarClase).mock.calls[0]?.[1];
    expect(dto).toBeDefined();
    expect(dto).not.toHaveProperty('espacioId');
  });

  it('una clase nueva con otro espacio lo envía como espacioId', async () => {
    vi.mocked(armadoHorariosService.colocarClase).mockResolvedValue(vistaDePrueba());
    await montar(MARTES_PRIMERA, false, vistaConAula(AULA));
    await elegir(0, 'Comunicación');
    await elegir(1, '2 horas');
    await elegir(2, 'Luis Rojas');
    await elegir(3, 'Laboratorio');

    await boton('Guardar asignación')?.trigger('click');
    await flushPromises();

    expect(armadoHorariosService.colocarClase).toHaveBeenCalledWith(
      'sec1',
      expect.objectContaining({ espacioId: 'lab' }),
    );
  });

  it('avisa cuando la sección no tiene aula base y la clase no tiene espacio propio', async () => {
    await montar(MARTES_PRIMERA, false, vistaConAula(null));
    await elegir(0, 'Comunicación');

    expect(cuerpo().text()).toContain('Esta sección no tiene aula base');
  });

  it('en una clase existente parte con el aula base y cambiar el espacio habilita guardar', async () => {
    vi.mocked(armadoHorariosService.cambiarEspacioClase).mockResolvedValue(vistaDePrueba());
    vi.mocked(armadoHorariosService.consultarDocentesDeCurso).mockResolvedValue({
      docenteActualId: 'd1',
      docentes: docentes.map((docente) => ({ docente, cruces: [] })),
    });
    const { wrapper } = await montar(LUNES_CLASE, false, vistaConAula(AULA));
    expect(boton('Guardar asignación')?.attributes('disabled')).toBeDefined();

    await elegir(2, 'Laboratorio');
    await boton('Guardar asignación')?.trigger('click');
    await flushPromises();

    expect(armadoHorariosService.cambiarEspacioClase).toHaveBeenCalledWith('sec1', {
      dia: 'LUNES',
      franjaIds: ['f1', 'f2'],
      espacioId: 'lab',
    });
    expect(wrapper.emitted('cerrar')).toHaveLength(1);
  });

  it('en solo lectura muestra el aula de la clase y de dónde viene', async () => {
    const base = vistaDePrueba();
    const vista = vistaDePrueba({
      seccion: { ...base.seccion, aulaBase: AULA },
      matriz: {
        filas: (base.matriz?.filas ?? []).map((fila) =>
          fila.tipo === 'FRANJA' && fila.celdas.LUNES.tipo === 'INICIO'
            ? {
                ...fila,
                celdas: {
                  ...fila.celdas,
                  LUNES: {
                    ...fila.celdas.LUNES,
                    espacio: { id: 'base', nombre: 'Aula 101', origen: 'AULA_BASE' as const },
                  },
                },
              }
            : fila,
        ),
      },
    });
    await montar(LUNES_CLASE, true, vista);

    expect(cuerpo().text()).toContain('Aula 101');
    expect(cuerpo().text()).toContain('Aula base de la sección');
    expect(armadoHorariosService.consultarEspacios).not.toHaveBeenCalled();
  });
});

describe('PanelClase: aula base ocupada y cambios en secuencia', () => {
  const AULA = { id: 'base', nombre: 'Aula 101', capacidad: 35 };
  const vistaConAula = () => {
    const base = vistaDePrueba();
    return vistaDePrueba({ seccion: { ...base.seccion, aulaBase: AULA } });
  };

  it('con el aula base ocupada no deja guardar una clase nueva hasta elegir otro espacio', async () => {
    vi.mocked(armadoHorariosService.consultarEspacios).mockResolvedValue({
      ...ESPACIOS,
      aulaBaseOcupada: { seccionId: 's2', mensaje: 'Ocupada por 2.° A' },
    });
    await montar(MARTES_PRIMERA, false, vistaConAula());
    await elegir(0, 'Comunicación');
    await elegir(1, '2 horas');
    await elegir(2, 'Luis Rojas');

    expect(boton('Guardar asignación')?.attributes('disabled')).toBeDefined();

    await elegir(3, 'Laboratorio');
    expect(boton('Guardar asignación')?.attributes('disabled')).toBeUndefined();
  });

  it('si el espacio falla tras cambiar el docente, reintentar no vuelve a reasignar el docente', async () => {
    vi.mocked(armadoHorariosService.consultarDocentesDeCurso).mockResolvedValue({
      docenteActualId: 'd1',
      docentes: docentes.map((docente) => ({ docente, cruces: [] })),
    });
    vi.mocked(armadoHorariosService.reasignarDocente).mockResolvedValue(vistaConAula());
    vi.mocked(armadoHorariosService.cambiarEspacioClase)
      .mockRejectedValueOnce(errorApi(409, 'CRUCE', 'Espacio ocupado'))
      .mockResolvedValueOnce(vistaConAula());
    await montar(LUNES_CLASE, false, vistaConAula());
    await elegir(1, 'Luis Rojas');
    await elegir(2, 'Laboratorio');

    await boton('Guardar asignación')?.trigger('click');
    await flushPromises();
    await boton('Guardar asignación')?.trigger('click');
    await flushPromises();

    expect(armadoHorariosService.reasignarDocente).toHaveBeenCalledTimes(1);
    expect(armadoHorariosService.cambiarEspacioClase).toHaveBeenCalledTimes(2);
  });
});
