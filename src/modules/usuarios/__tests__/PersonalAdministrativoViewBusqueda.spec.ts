import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { usuariosService } from '../services/usuariosService';
import type { DocenteItem, FilaAdministrativo } from '../types/usuarios';
import PersonalAdministrativoView from '../views/PersonalAdministrativoView.vue';

vi.mock('vue-router', async (importarOriginal) => ({
  ...(await importarOriginal<typeof import('vue-router')>()),
  useRouter: () => ({ push: vi.fn<(destino: unknown) => Promise<void>>() }),
  useRoute: () => ({ query: {} }),
}));

vi.mock('../services/usuariosService', () => ({
  usuariosService: {
    listarDocentes: vi.fn<() => Promise<unknown>>(),
    listarEstudiantes: vi.fn<() => Promise<unknown>>(),
    listarApoderados: vi.fn<() => Promise<unknown>>(),
    listarAniosEscolares: vi.fn<() => Promise<unknown>>(),
    listarCursosPorAnio: vi.fn<() => Promise<unknown>>(),
    listarAdministrativos: vi.fn<() => Promise<unknown>>(),
  },
}));

function administrativo(n: number, nombres: string): FilaAdministrativo {
  return {
    personaId: `per-${n}`,
    cuentaId: `cuenta-${n}`,
    nombres,
    apellidoPaterno: 'Prueba',
    apellidoMaterno: null,
    dni: `4000000${n}`,
    correoAcceso: `admin${n}@colegio.edu.pe`,
    estadoCuenta: 'ACTIVA',
    estado: 'ACTIVO',
    roles: ['Administrador'],
    fechaNacimiento: '1985-05-12',
    genero: 'Femenino',
    telefono: null,
    direccion: null,
  };
}

const DOCENTE = {
  id: 'doc-1',
  personaId: 'per-1',
  codigoDocente: 'DOC-001',
  fechaIngreso: '2024-01-01',
  activo: true,
  persona: { id: 'per-1', nombres: 'Carlos', apellidoPaterno: 'Mendoza', dni: '70000001' },
} as unknown as DocenteItem;

function montar(): VueWrapper {
  return mount(PersonalAdministrativoView, { global: { stubs: { teleport: true } } });
}

async function irA(wrapper: VueWrapper, pestana: string): Promise<void> {
  await wrapper
    .findAll('[role="tab"]')
    .find((t) => t.text().includes(pestana))!
    .trigger('click');
  await flushPromises();
}

function campoBusqueda(wrapper: VueWrapper): HTMLInputElement {
  return wrapper.get('input[type="search"]').element as HTMLInputElement;
}

describe('PersonalAdministrativoView: la búsqueda es la misma en las cuatro pestañas', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.resetAllMocks();
    vi.mocked(usuariosService.listarDocentes).mockResolvedValue([DOCENTE]);
    vi.mocked(usuariosService.listarEstudiantes).mockResolvedValue([]);
    vi.mocked(usuariosService.listarApoderados).mockResolvedValue([]);
    vi.mocked(usuariosService.listarAniosEscolares).mockResolvedValue([]);
    vi.mocked(usuariosService.listarCursosPorAnio).mockResolvedValue([]);
    vi.mocked(usuariosService.listarAdministrativos).mockResolvedValue({
      items: [administrativo(1, 'Marta'), administrativo(2, 'Luis')],
      resumen: { directores: 0, administradores: 2 },
    });
  });

  it('CA-81: el texto escrito en un perfil sigue en Administrativos y filtra su lista', async () => {
    const wrapper = montar();
    await flushPromises();
    await wrapper.get('input[type="search"]').setValue('Marta');

    await irA(wrapper, 'Administrativos');

    expect(campoBusqueda(wrapper).value).toBe('Marta');
    const filas = wrapper.findAll('tbody tr').map((fila) => fila.text());
    expect(filas).toHaveLength(1);
    expect(filas[0]).toContain('Marta');
  });

  it('CA-81: lo escrito en Administrativos sigue al volver a los perfiles', async () => {
    const wrapper = montar();
    await flushPromises();
    await irA(wrapper, 'Administrativos');
    await wrapper.get('input[type="search"]').setValue('Luis');

    await irA(wrapper, 'Docentes');

    expect(campoBusqueda(wrapper).value).toBe('Luis');
  });

  it('CA-81: borrar el texto en Administrativos lo borra también en los perfiles', async () => {
    const wrapper = montar();
    await flushPromises();
    await wrapper.get('input[type="search"]').setValue('Carlos');
    await irA(wrapper, 'Administrativos');
    await wrapper.get('input[type="search"]').setValue('');

    await irA(wrapper, 'Docentes');

    expect(campoBusqueda(wrapper).value).toBe('');
  });
});
