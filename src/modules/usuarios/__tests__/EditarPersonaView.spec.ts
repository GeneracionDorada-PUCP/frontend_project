import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { usuariosService } from '../services/usuariosService';
import EditarPersonaView from '../views/EditarPersonaView.vue';

vi.mock('../services/usuariosService', () => ({
  usuariosService: {
    obtenerDocente: vi.fn<(id: string) => Promise<unknown>>(),
    actualizarDocente: vi.fn<(id: string, payload: unknown) => Promise<unknown>>(),
    actualizarEstudiante: vi.fn<(id: string, payload: unknown) => Promise<unknown>>(),
    obtenerEstudiante: vi.fn<(id: string) => Promise<unknown>>(),
    obtenerApoderado: vi.fn<(id: string) => Promise<unknown>>(),
    listarAdministrativos: vi.fn<(filtro?: unknown) => Promise<unknown>>(),
    actualizarPersona: vi.fn<(personaId: string, payload: unknown) => Promise<unknown>>(),
    generarCredencialesPersona: vi.fn<(payload: unknown) => Promise<unknown>>(),
    listarCursos: vi.fn<() => Promise<unknown>>(),
  },
}));

const parametros = vi.hoisted(() => ({ tipo: 'docente', id: 'doc-1' }));
const irA = vi.hoisted(() => vi.fn<(destino: unknown) => Promise<void>>());
vi.mock('vue-router', async (importarOriginal) => ({
  ...(await importarOriginal<typeof import('vue-router')>()),
  useRoute: () => ({ params: parametros, query: {} }),
  useRouter: () => ({ push: irA }),
}));

const PERSONA = {
  id: 'per-1',
  nombres: 'Ana',
  apellidoPaterno: 'Quispe',
  apellidoMaterno: 'Rojas',
  dni: '12345678',
  fechaNacimiento: '1990-05-12T00:00:00.000Z',
  genero: 'Femenino',
  correo: 'ana@colegio.edu.pe',
  telefono: null,
  direccion: null,
};

const DOCENTE = {
  id: 'doc-1',
  codigoDocente: 'D-001',
  fechaIngreso: '2020-03-01T00:00:00.000Z',
  activo: true,
  persona: PERSONA,
  componentesCurriculares: [],
};

async function montar(tipo: string, id: string): Promise<VueWrapper> {
  parametros.tipo = tipo;
  parametros.id = id;
  const wrapper = mount(EditarPersonaView, {
    global: { stubs: { RouterLink: { template: '<a><slot /></a>' }, SeleccionCursos: true } },
  });
  await flushPromises();
  return wrapper;
}

function campo(wrapper: VueWrapper, id: string): HTMLInputElement {
  return wrapper.get(`#${id}`).element as HTMLInputElement;
}

describe('EditarPersonaView', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.clearAllMocks();
    vi.mocked(usuariosService.obtenerDocente).mockResolvedValue(DOCENTE as never);
    vi.mocked(usuariosService.listarCursos).mockResolvedValue([] as never);
  });

  it('muestra el DNI editable y los datos actuales del docente', async () => {
    const wrapper = await montar('docente', 'doc-1');

    expect(wrapper.get('h1').text()).toBe('Editar docente');
    expect(campo(wrapper, 'edicion-dni').value).toBe('12345678');
    expect(campo(wrapper, 'edicion-dni').disabled).toBe(false);
    expect(campo(wrapper, 'edicion-nombres').value).toBe('Ana');
    expect(wrapper.text()).not.toContain('El DNI no se modifica');
  });

  it('un DNI que no tiene 8 dígitos muestra el error y no guarda', async () => {
    const wrapper = await montar('docente', 'doc-1');

    await wrapper.get('#edicion-dni').setValue('1234');
    await wrapper.get('form').trigger('submit');
    await flushPromises();

    expect(wrapper.text()).toContain('El DNI debe contener exactamente 8 dígitos.');
    expect(usuariosService.actualizarDocente).not.toHaveBeenCalled();
  });

  it('guarda el DNI nuevo y vuelve a la pestaña de docentes', async () => {
    vi.mocked(usuariosService.actualizarDocente).mockResolvedValue(DOCENTE as never);
    const wrapper = await montar('docente', 'doc-1');

    await wrapper.get('#edicion-dni').setValue('87654321');
    await wrapper.get('form').trigger('submit');
    await flushPromises();

    expect(usuariosService.actualizarDocente).toHaveBeenCalledWith(
      'doc-1',
      expect.objectContaining({ dni: '87654321' }),
    );
    expect(irA).toHaveBeenCalledWith({
      name: 'admin-personal-administrativo',
      query: { pestana: 'docente' },
    });
  });

  it('si el servidor rechaza el DNI por repetido, muestra su mensaje y se queda en la pantalla', async () => {
    vi.mocked(usuariosService.actualizarDocente).mockRejectedValue({
      isAxiosError: true,
      response: { status: 409, data: { message: 'Ya existe otra persona registrada con ese DNI' } },
    });
    const wrapper = await montar('docente', 'doc-1');

    await wrapper.get('form').trigger('submit');
    await flushPromises();

    expect(wrapper.text()).toContain('Ya existe otra persona registrada con ese DNI');
    expect(irA).not.toHaveBeenCalled();
  });

  it('en una persona sin perfil el correo de acceso no se puede cambiar', async () => {
    vi.mocked(usuariosService.listarAdministrativos).mockResolvedValue({
      items: [
        {
          personaId: 'per-9',
          cuentaId: 'c-9',
          nombres: 'Rosa',
          apellidoPaterno: 'Díaz',
          apellidoMaterno: null,
          dni: '40000009',
          correoAcceso: 'rosa@colegio.edu.pe',
          estadoCuenta: 'ACTIVA',
          roles: ['Administrador'],
          fechaNacimiento: '1985-05-12',
          genero: 'Femenino',
          telefono: null,
          direccion: null,
        },
      ],
      resumen: { directores: 1, administradores: 1 },
    } as never);

    const wrapper = await montar('administrativo', 'per-9');

    expect(wrapper.get('h1').text()).toBe('Editar persona');
    expect(campo(wrapper, 'edicion-correo').disabled).toBe(true);
    expect(campo(wrapper, 'edicion-dni').disabled).toBe(false);
  });

  it('un tipo desconocido avisa y no pide nada al servidor', async () => {
    const wrapper = await montar('director', 'x');

    expect(wrapper.text()).toContain('No se reconoce el tipo de persona');
    expect(usuariosService.obtenerDocente).not.toHaveBeenCalled();
  });

  it('cancelar vuelve a la pestaña del tipo sin guardar', async () => {
    const wrapper = await montar('docente', 'doc-1');

    const cancelar = wrapper.findAll('button').find((b) => b.text() === 'Cancelar')!;
    await cancelar.trigger('click');

    expect(usuariosService.actualizarDocente).not.toHaveBeenCalled();
    expect(irA).toHaveBeenCalledWith({
      name: 'admin-personal-administrativo',
      query: { pestana: 'docente' },
    });
  });
});
