import { flushPromises, mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { MatriculaFamilia, RepresentadoMatricula } from '@/modules/matricula/types/Matricula';

const push = vi.fn<(destino: unknown) => void>();
const replace = vi.fn<(destino: unknown) => void>();

vi.mock('vue-router', () => ({
  useRoute: () => ({ query: {}, params: {} }),
  useRouter: () => ({ push, replace }),
}));

const obtenerMatricula = vi.fn<() => Promise<MatriculaFamilia>>();
vi.mock('@/modules/matricula/services/portalApoderadoService', () => ({
  portalApoderadoService: { obtenerMatricula: () => obtenerMatricula() },
}));

import MatriculaFamiliaView from '../MatriculaFamiliaView.vue';

function hijo(parcial: Partial<RepresentadoMatricula>): RepresentadoMatricula {
  return {
    estudianteId: 'est-1',
    codigoEstudiante: 'EST-2026-0001',
    nombres: 'Valeria',
    apellidoPaterno: 'Fernández',
    apellidoMaterno: 'López',
    dni: '74839201',
    tipo: 'CONTINUIDAD',
    estado: 'SIN_INICIAR',
    matriculaId: null,
    fechaEnvio: null,
    gradoDestino: { id: 'g4', nombre: '4.º de secundaria' },
    seccion: null,
    gradoActual: { id: 'g3', nombre: '3.º de secundaria' },
    seccionActual: 'A',
    porcentajeDescuento: 0,
    ordenPago: null,
    resultadoPromocion: null,
    bloqueoAcademico: null,
    fechaRetiro: null,
    motivoRetiro: null,
    parentesco: 'MADRE',
    puedeIniciar: true,
    motivoNoDisponible: null,
    impedimentos: [],
    observacion: null,
    ...parcial,
  } as RepresentadoMatricula;
}

function familia(representado: RepresentadoMatricula): MatriculaFamilia {
  return {
    anioEscolarId: 'a27',
    anio: 2027,
    admisionHabilitada: true,
    periodoMatricula: null,
    motivoPeriodo: null,
    representados: [representado],
  };
}

async function montar(representado: RepresentadoMatricula) {
  obtenerMatricula.mockResolvedValue(familia(representado));
  const wrapper = mount(MatriculaFamiliaView);
  await flushPromises();
  return wrapper;
}

describe('MatriculaFamiliaView', () => {
  beforeEach(() => {
    push.mockReset();
    obtenerMatricula.mockReset();
  });

  it('permite iniciar la matrícula por continuidad y lleva a la ficha', async () => {
    const wrapper = await montar(hijo({}));
    expect(wrapper.text()).toContain('MATRÍCULA 2027');
    expect(wrapper.text()).toContain('4.º de secundaria');
    const boton = wrapper.findAll('button').find((b) => b.text() === 'INICIAR MATRÍCULA');
    await boton!.trigger('click');
    expect(push).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'apoderado-matricula-ficha',
        params: { estudianteId: expect.any(String) },
      }),
    );
  });

  it('muestra los impedimentos y no deja iniciar', async () => {
    const wrapper = await montar(
      hijo({
        puedeIniciar: false,
        motivoNoDisponible: 'Tiene pagos pendientes que impiden la matrícula',
        impedimentos: ['Tiene 1 pago(s) vencido(s) por S/ 420.00 en total'],
      }),
    );
    expect(wrapper.text()).toContain('S/ 420.00');
    expect(wrapper.text()).not.toContain('INICIAR MATRÍCULA');
  });

  it('con la ficha enviada, espera la revisión del colegio', async () => {
    const wrapper = await montar(
      hijo({ estado: 'PENDIENTE_VALIDACION', fechaEnvio: '2027-02-24T16:45:00Z' }),
    );
    expect(wrapper.text()).toContain('Ficha de datos enviada con éxito');
    expect(wrapper.text()).toContain('en proceso de revisión');
  });

  it('con la ficha aprobada, muestra el pago pendiente y lleva al detalle de la boleta', async () => {
    const wrapper = await montar(
      hijo({
        estado: 'PENDIENTE_PAGO',
        porcentajeDescuento: 20,
        ordenPago: {
          obligacionId: 'obl-1',
          concepto: 'Derecho de matrícula 2027',
          montoBase: 950,
          descuento: 190,
          montoTotal: 760,
          fechaLimitePago: '2027-02-28T00:00:00.000Z',
          estado: 'PENDIENTE',
          comprobanteId: null,
        },
      }),
    );
    expect(wrapper.text()).toContain('La actualización de datos procedió con éxito');
    expect(wrapper.text()).toContain('Pago pendiente');
    expect(wrapper.text()).toMatch(/760\.00/);
    const boton = wrapper.findAll('button').find((b) => b.text().includes('Ir a pagos'));
    await boton!.trigger('click');
    expect(push).toHaveBeenCalledWith({
      name: 'apoderado-pago-detalle',
      params: { obligacionId: 'obl-1' },
    });
  });
});
