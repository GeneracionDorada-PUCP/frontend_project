import { flushPromises, mount, RouterLinkStub } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import RevisionFichaView from '../RevisionFichaView.vue';
import { matriculaService } from '@/modules/matricula/services/matriculaService';
import type { RevisionSolicitud } from '@/modules/matricula/types/Matricula';

vi.mock('vue-router', () => ({
  useRoute: () => ({ params: { id: 'mat-1' }, query: {} }),
  useRouter: () => ({ push: vi.fn<() => void>(), replace: vi.fn<() => void>() }),
}));

vi.mock('@/modules/matricula/services/matriculaService', () => ({
  matriculaService: {
    obtenerRevision: vi.fn<() => Promise<unknown>>(),
    aprobar: vi.fn<() => Promise<unknown>>(),
    obtener: vi.fn<() => Promise<unknown>>().mockResolvedValue({ obligaciones: [] }),
    observar: vi.fn<() => Promise<unknown>>(),
  },
}));

const REVISION: RevisionSolicitud = {
  matriculaId: 'mat-1',
  codigoSolicitud: 'SOL-2027-MAT1',
  tipo: 'ADMISION',
  estado: 'PENDIENTE_VALIDACION',
  anioEscolarId: 'a27',
  anio: 2027,
  fechaEnvio: '2026-11-20T10:00:00.000Z',
  estudiante: {
    id: 'est-1',
    codigoEstudiante: 'EST-1',
    nombres: 'Ana',
    apellidoPaterno: 'Quispe',
    apellidoMaterno: null,
    dni: '12345678',
    fechaNacimiento: '2013-05-20',
    genero: null,
  },
  apoderadoPrincipal: 'Carmen Torres',
  enviadoPor: 'Carmen Torres',
  gradoDestino: { id: 'g1', nombre: '1.º de secundaria' },
  gradoActual: null,
  seccionActual: null,
  campos: [],
  certificadoEducacionFisica: null,
  documentos: [],
  observacionAnterior: null,
  porcentajeDescuento: 10,
  motivoDescuento: 'Hermanos en el colegio',
  tarifas: {
    montoMatricula: 300,
    montoPension: 420,
    numeroPensiones: 10,
    fechaLimitePago: '2027-03-01',
  },
  seccionesDisponibles: [
    {
      id: 's-a',
      nombre: 'A',
      gradoId: 'g1',
      gradoNombre: '1.º de secundaria',
      aforo: 30,
      matriculados: 28,
      vacantes: 2,
    },
    {
      id: 's-b',
      nombre: 'B',
      gradoId: 'g1',
      gradoNombre: '1.º de secundaria',
      aforo: 30,
      matriculados: 30,
      vacantes: 0,
    },
  ],
  seccionAsignada: null,
  impedimentos: [],
  advertencias: [],
  ordenPago: null,
} as RevisionSolicitud;

async function montar() {
  const wrapper = mount(RevisionFichaView, {
    global: { stubs: { RouterLink: RouterLinkStub, Teleport: true } },
  });
  await flushPromises();
  return wrapper;
}

const botonAprobar = (w: Awaited<ReturnType<typeof montar>>) =>
  w.findAll('button').find((b) => b.text().includes('Aprobar y Emitir'))!;

describe('RevisionFichaView · sección elegida por el encargado', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.mocked(matriculaService.obtenerRevision).mockResolvedValue(structuredClone(REVISION));
  });

  it('muestra la ocupación de cada sección y no ofrece una sección llena', async () => {
    const wrapper = await montar();

    expect(wrapper.text()).not.toContain('Asignación automática');
    expect(wrapper.text()).toContain('28 de 30 ocupados');
    expect(wrapper.text()).toContain('Sin vacantes');
    const radios = wrapper.findAll('input[type="radio"]');
    expect(radios).toHaveLength(2);
    expect((radios[1]!.element as HTMLInputElement).disabled).toBe(true);
  });

  it('no deja emitir la orden de pago hasta elegir la sección', async () => {
    const wrapper = await montar();

    expect(botonAprobar(wrapper).attributes('disabled')).toBeDefined();
    await wrapper.findAll('input[type="radio"]')[0]!.setValue(true);
    expect(botonAprobar(wrapper).attributes('disabled')).toBeUndefined();
  });

  it('el derecho de matrícula no lleva descuento: el descuento es de la pensión', async () => {
    const wrapper = await montar();

    expect(wrapper.text()).toContain('Derecho de matrícula:');
    expect(wrapper.text()).toContain('Descuento en pensiones:');
    expect(wrapper.text()).toMatch(/Pensión mensual: S\/\s?378\.00/);
  });
});
