import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import PanelClase from '@/modules/horarios/components/PanelClase.vue';
import type { SeleccionCelda } from '@/modules/horarios/components/GrillaHorario.vue';
import { armadoHorariosService } from '@/modules/horarios/services/armadoHorariosService';
import { useArmadoHorarioStore } from '@/modules/horarios/stores/armadoHorarioStore';
import type { VistaDisponibilidad, VistaDocentesCurso } from '@/modules/horarios/types/Horario';
import { useNotificacionesStore } from '@/shared/stores/useNotificacionesStore';

import { vistaDePrueba } from './horarioDePrueba';

vi.mock('@/modules/horarios/services/armadoHorariosService');

const confirmarMock = vi.hoisted(() => vi.fn<() => Promise<boolean>>());
vi.mock('@/shared/composables/useConfirmar', () => ({ useConfirmar: () => confirmarMock }));

const docentes = [
  { id: 'd1', nombre: 'Rosa Quispe' },
  { id: 'd2', nombre: 'Luis Rojas' },
];

function disponibilidad(parcial: Partial<VistaDisponibilidad> = {}): VistaDisponibilidad {
  return {
    docenteFijoId: null,
    crucesSeccion: [],
    docentes: docentes.map((docente) => ({ docente, cruces: [] })),
    ...parcial,
  };
}

const montados: VueWrapper[] = [];

async function montar(seleccion: SeleccionCelda, soloLectura = false) {
  const pinia = createPinia();
  setActivePinia(pinia);
  vi.mocked(armadoHorariosService.obtener).mockResolvedValue(vistaDePrueba());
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

/** Abre la lista desplegable número `posicion` del panel y elige la opción que empieza con `texto`. */
async function elegir(wrapper: VueWrapper, posicion: number, texto: string): Promise<void> {
  await wrapper.findAll('[role="combobox"]')[posicion]?.trigger('click');
  const opcion = wrapper.findAll('[role="option"]').find((o) => o.text().startsWith(texto));
  await opcion?.trigger('click');
  await flushPromises();
}

function textosDeOpciones(opciones: { text: () => string }[]): string[] {
  return opciones.map((o) => o.text());
}

beforeEach(() => {
  vi.resetAllMocks();
  // Respuestas por omisión: cada prueba reemplaza la que necesite.
  vi.mocked(armadoHorariosService.consultarDisponibilidad).mockResolvedValue(disponibilidad());
  vi.mocked(armadoHorariosService.consultarDocentesDeCurso).mockResolvedValue({
    docenteActualId: 'd1',
    docentes: docentes.map((docente) => ({ docente, cruces: [] })),
  });
});

afterEach(() => {
  montados.splice(0).forEach((w) => w.unmount());
  document.body.innerHTML = '';
});

// En la matriz de prueba, el martes a las 08:00 hay tres franjas libres seguidas (índice 0).
const MARTES_PRIMERA: SeleccionCelda = { dia: 'MARTES', indiceFranja: 0 };
// El lunes a las 09:50 hay una sola franja libre, después de la clase de Matemática.
const LUNES_ULTIMA: SeleccionCelda = { dia: 'LUNES', indiceFranja: 2 };
const LUNES_CLASE: SeleccionCelda = { dia: 'LUNES', indiceFranja: 0 };

describe('PanelClase: clase nueva', () => {
  it('muestra el día y la franja y pide curso, horas y docente', async () => {
    const { wrapper } = await montar(MARTES_PRIMERA);

    expect(wrapper.find('h2').text()).toBe('Agregar clase');
    expect(wrapper.text()).toContain('Martes · 08:00 – 08:45');
    expect(wrapper.findAll('[role="combobox"]')).toHaveLength(3);
  });

  it('ofrece los cursos con su avance y bloquea los completos o sin horas definidas', async () => {
    const { wrapper } = await montar(MARTES_PRIMERA);

    await wrapper.findAll('[role="combobox"]')[0]?.trigger('click');
    const opciones = wrapper.findAll('[role="option"]');

    expect(textosDeOpciones(opciones)).toEqual([
      'Matemática · 2/4 h',
      'Comunicación · 0/2 h',
      'Arte · sin horas definidas',
    ]);
    expect(opciones[2]?.attributes('aria-disabled')).toBe('true');
  });

  it('al elegir un curso propone 1 hora y limita las horas a las que quedan y a las libres', async () => {
    const { wrapper } = await montar(MARTES_PRIMERA);

    await elegir(wrapper, 0, 'Matemática');
    await wrapper.findAll('[role="combobox"]')[1]?.trigger('click');

    // A Matemática le quedan 2 h y hay 3 franjas libres: máximo 2.
    expect(textosDeOpciones(wrapper.findAll('[role="option"]'))).toEqual(['1 hora', '2 horas']);
    expect(wrapper.findAll('[role="combobox"]')[1]?.text()).toBe('1 hora');
  });

  it('con una sola franja libre solo se puede elegir 1 hora', async () => {
    const { wrapper } = await montar(LUNES_ULTIMA);

    await elegir(wrapper, 0, 'Matemática');
    await wrapper.findAll('[role="combobox"]')[1]?.trigger('click');

    expect(textosDeOpciones(wrapper.findAll('[role="option"]'))).toEqual(['1 hora']);
  });

  it('consulta los docentes disponibles con las franjas de la clase', async () => {
    vi.mocked(armadoHorariosService.consultarDisponibilidad).mockResolvedValue(disponibilidad());
    const { wrapper } = await montar(MARTES_PRIMERA);

    await elegir(wrapper, 0, 'Comunicación');
    await elegir(wrapper, 1, '2 horas');

    expect(armadoHorariosService.consultarDisponibilidad).toHaveBeenLastCalledWith('sec1', {
      componenteId: 'com',
      dia: 'MARTES',
      franjaIds: ['f1', 'f2'],
    });
    expect(wrapper.text()).toContain('Martes · 08:00 – 09:30');
  });

  it('bloquea a los docentes que ya están ocupados en esas franjas', async () => {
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
    const { wrapper } = await montar(MARTES_PRIMERA);

    await elegir(wrapper, 0, 'Comunicación');
    await wrapper.findAll('[role="combobox"]')[2]?.trigger('click');
    const opciones = wrapper.findAll('[role="option"]');

    expect(textosDeOpciones(opciones)).toEqual([
      'Rosa Quispe',
      'Luis Rojas · ocupado en ese horario',
    ]);
    expect(opciones[1]?.attributes('aria-disabled')).toBe('true');
  });

  it('si el curso ya tiene docente en la sección lo deja elegido y lo avisa', async () => {
    vi.mocked(armadoHorariosService.consultarDisponibilidad).mockResolvedValue(
      disponibilidad({
        docenteFijoId: 'd1',
        docentes: [{ docente: docentes[0]!, cruces: [] }],
      }),
    );
    const { wrapper } = await montar(MARTES_PRIMERA);

    await elegir(wrapper, 0, 'Matemática');

    expect(wrapper.findAll('[role="combobox"]')[2]?.text()).toBe('Rosa Quispe');
    expect(wrapper.text()).toContain('Rosa Quispe ya dicta este curso en esta sección.');
  });

  it('avisa cuando el curso no tiene docentes habilitados', async () => {
    vi.mocked(armadoHorariosService.consultarDisponibilidad).mockResolvedValue(
      disponibilidad({ docentes: [] }),
    );
    const { wrapper } = await montar(MARTES_PRIMERA);

    await elegir(wrapper, 0, 'Comunicación');

    expect(wrapper.text()).toContain('Este curso no tiene docentes habilitados.');
  });

  it('no deja guardar hasta elegir curso, horas y docente', async () => {
    vi.mocked(armadoHorariosService.consultarDisponibilidad).mockResolvedValue(disponibilidad());
    const { wrapper } = await montar(MARTES_PRIMERA);
    const guardar = () => wrapper.find('button[type="submit"]');

    expect(guardar().attributes('disabled')).toBeDefined();

    await elegir(wrapper, 0, 'Comunicación');
    expect(guardar().attributes('disabled')).toBeDefined();

    await elegir(wrapper, 2, 'Rosa Quispe');
    expect(guardar().attributes('disabled')).toBeUndefined();
  });

  it('guarda la clase, avisa con un toast y se cierra', async () => {
    vi.mocked(armadoHorariosService.consultarDisponibilidad).mockResolvedValue(disponibilidad());
    vi.mocked(armadoHorariosService.colocarClase).mockResolvedValue(vistaDePrueba());
    const { wrapper } = await montar(MARTES_PRIMERA);
    await elegir(wrapper, 0, 'Comunicación');
    await elegir(wrapper, 1, '2 horas');
    await elegir(wrapper, 2, 'Luis Rojas');

    await wrapper.find('form').trigger('submit');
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

  it('si el servidor rechaza la clase muestra el motivo y no se cierra', async () => {
    vi.mocked(armadoHorariosService.consultarDisponibilidad).mockResolvedValue(disponibilidad());
    vi.mocked(armadoHorariosService.colocarClase).mockRejectedValue(new Error('x'));
    const { wrapper } = await montar(MARTES_PRIMERA);
    await elegir(wrapper, 0, 'Comunicación');
    await elegir(wrapper, 2, 'Rosa Quispe');

    await wrapper.find('form').trigger('submit');
    await flushPromises();

    expect(wrapper.find('[role="alert"]').exists()).toBe(true);
    expect(wrapper.emitted('cerrar')).toBeUndefined();
  });

  it('en solo lectura no ofrece el formulario', async () => {
    const { wrapper } = await montar(MARTES_PRIMERA, true);

    expect(wrapper.find('form').exists()).toBe(false);
    expect(wrapper.text()).toContain('Esta franja está libre.');
  });

  it('Escape cierra el panel', async () => {
    const { wrapper } = await montar(MARTES_PRIMERA);

    await wrapper.find('aside').trigger('keydown', { key: 'Escape' });

    expect(wrapper.emitted('cerrar')).toHaveLength(1);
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

  it('muestra el curso, el rango, la duración y el docente', async () => {
    vi.mocked(armadoHorariosService.consultarDocentesDeCurso).mockResolvedValue(docentesCurso);
    const { wrapper } = await montar(LUNES_CLASE);

    expect(wrapper.find('h2').text()).toBe('Matemática');
    expect(wrapper.text()).toContain('Lunes · 08:00 – 09:30');
    expect(wrapper.text()).toContain('2 horas');
    expect(wrapper.text()).toContain('Rosa Quispe');
  });

  it('avisa que cambiar el docente afecta todas las clases del curso', async () => {
    vi.mocked(armadoHorariosService.consultarDocentesDeCurso).mockResolvedValue(docentesCurso);
    const { wrapper } = await montar(LUNES_CLASE);

    expect(wrapper.text()).toContain('afecta todas las clases de Matemática');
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
    const { wrapper } = await montar(LUNES_CLASE);

    await wrapper.findAll('[role="combobox"]')[0]?.trigger('click');
    const opciones = wrapper.findAll('[role="option"]');

    expect(textosDeOpciones(opciones)).toEqual([
      'Rosa Quispe · docente actual',
      'Luis Rojas · con cruce en 2 clases',
    ]);
    expect(opciones[1]?.attributes('aria-disabled')).toBe('true');
  });

  it('solo permite guardar el docente cuando es distinto del actual', async () => {
    vi.mocked(armadoHorariosService.consultarDocentesDeCurso).mockResolvedValue(docentesCurso);
    const { wrapper } = await montar(LUNES_CLASE);
    const guardar = () => wrapper.findAll('button').find((b) => b.text() === 'Guardar docente');

    expect(guardar()?.attributes('disabled')).toBeDefined();

    await elegir(wrapper, 0, 'Luis Rojas');
    expect(guardar()?.attributes('disabled')).toBeUndefined();
  });

  it('cambia el docente del curso y se cierra', async () => {
    vi.mocked(armadoHorariosService.consultarDocentesDeCurso).mockResolvedValue(docentesCurso);
    vi.mocked(armadoHorariosService.reasignarDocente).mockResolvedValue(vistaDePrueba());
    const { wrapper } = await montar(LUNES_CLASE);
    await elegir(wrapper, 0, 'Luis Rojas');

    await wrapper
      .findAll('button')
      .find((b) => b.text() === 'Guardar docente')
      ?.trigger('click');
    await flushPromises();

    expect(armadoHorariosService.reasignarDocente).toHaveBeenCalledWith('sec1', 'mate', 'd2');
    expect(wrapper.emitted('cerrar')).toHaveLength(1);
  });

  it('libera la clase tras confirmar', async () => {
    vi.mocked(armadoHorariosService.consultarDocentesDeCurso).mockResolvedValue(docentesCurso);
    vi.mocked(armadoHorariosService.liberarClase).mockResolvedValue(vistaDePrueba());
    confirmarMock.mockResolvedValue(true);
    const { wrapper } = await montar(LUNES_CLASE);

    await wrapper
      .findAll('button')
      .find((b) => b.text() === 'Liberar clase')
      ?.trigger('click');
    await flushPromises();

    expect(confirmarMock).toHaveBeenCalledWith(expect.objectContaining({ peligro: true }));
    expect(armadoHorariosService.liberarClase).toHaveBeenCalledWith('sec1', {
      dia: 'LUNES',
      franjaIds: ['f1', 'f2'],
    });
    expect(wrapper.emitted('cerrar')).toHaveLength(1);
  });

  it('no libera la clase si se cancela la confirmación', async () => {
    vi.mocked(armadoHorariosService.consultarDocentesDeCurso).mockResolvedValue(docentesCurso);
    confirmarMock.mockResolvedValue(false);
    const { wrapper } = await montar(LUNES_CLASE);

    await wrapper
      .findAll('button')
      .find((b) => b.text() === 'Liberar clase')
      ?.trigger('click');
    await flushPromises();

    expect(armadoHorariosService.liberarClase).not.toHaveBeenCalled();
    expect(wrapper.emitted('cerrar')).toBeUndefined();
  });

  it('en solo lectura muestra la clase sin acciones ni consultas', async () => {
    const { wrapper } = await montar(LUNES_CLASE, true);

    expect(wrapper.text()).toContain('Matemática');
    expect(wrapper.find('[role="combobox"]').exists()).toBe(false);
    expect(wrapper.findAll('button').map((b) => b.text())).not.toContain('Liberar clase');
    expect(armadoHorariosService.consultarDocentesDeCurso).not.toHaveBeenCalled();
  });
});
