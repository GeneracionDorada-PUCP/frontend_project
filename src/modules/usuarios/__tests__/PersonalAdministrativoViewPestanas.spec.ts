import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import ListaAdministrativos from '../components/ListaAdministrativos.vue';
import { usuariosService } from '../services/usuariosService';
import type { EstudianteItem, FilaAdministrativo } from '../types/usuarios';
import PersonalAdministrativoView from '../views/PersonalAdministrativoView.vue';

const push = vi.hoisted(() => vi.fn<(destino: unknown) => Promise<void>>());
const ruta = vi.hoisted(() => ({ query: {} as Record<string, unknown> }));

vi.mock('vue-router', async (importarOriginal) => ({
  ...(await importarOriginal<typeof import('vue-router')>()),
  useRouter: () => ({ push }),
  useRoute: () => ruta,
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

const SIN_PERFIL: FilaAdministrativo = {
  personaId: 'per-3',
  cuentaId: 'cuenta-3',
  nombres: 'Lucía',
  apellidoPaterno: 'Paredes',
  apellidoMaterno: 'Vega',
  dni: '70234561',
  correoAcceso: 'lparedes@colegio.edu.pe',
  estadoCuenta: 'PENDIENTE',
  roles: ['Administrador'],
  fechaNacimiento: '1988-03-14',
  genero: 'Femenino',
  telefono: '987123456',
  direccion: null,
};

const ESTUDIANTE = {
  id: 'est-1',
  personaId: 'per-9',
  codigoEstudiante: 'EST-0412',
  persona: { id: 'per-9', nombres: 'Camila', apellidoPaterno: 'Paredes', dni: '70000009' },
} as EstudianteItem;

const PESTANAS = ['Docentes', 'Estudiantes', 'Apoderados', 'Administrativos'];

function montar(): VueWrapper {
  return mount(PersonalAdministrativoView, { global: { stubs: { teleport: true } } });
}

function boton(wrapper: VueWrapper, texto: string): ReturnType<VueWrapper['find']> {
  return wrapper.findAll('button').find((b) => b.text().includes(texto))!;
}

function pestanaActiva(wrapper: VueWrapper): string {
  return wrapper.get('[role="tab"][aria-selected="true"]').text();
}

describe('PersonalAdministrativoView: pestañas y registro', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.resetAllMocks();
    ruta.query = {};
    vi.mocked(usuariosService.listarDocentes).mockResolvedValue([]);
    vi.mocked(usuariosService.listarEstudiantes).mockResolvedValue([ESTUDIANTE]);
    vi.mocked(usuariosService.listarApoderados).mockResolvedValue([]);
    vi.mocked(usuariosService.listarAniosEscolares).mockResolvedValue([]);
    vi.mocked(usuariosService.listarCursosPorAnio).mockResolvedValue([]);
    vi.mocked(usuariosService.listarAdministrativos).mockResolvedValue({
      items: [SIN_PERFIL],
      resumen: { directores: 0, administradores: 1 },
    });
  });

  it.each(PESTANAS)(
    'CA-21: el botón «Registrar persona» de la cabecera lleva a la pantalla de registro desde la pestaña %s',
    async (pestana) => {
      const wrapper = montar();
      await flushPromises();
      await wrapper
        .findAll('[role="tab"]')
        .find((t) => t.text().includes(pestana))!
        .trigger('click');

      await boton(wrapper, 'Registrar persona').trigger('click');

      expect(push).toHaveBeenCalledWith({ name: 'admin-personal-administrativo-nuevo' });
    },
  );

  it('CA-21: solo la pestaña Estudiantes suma «Registrar estudiante» al botón general de registrar', async () => {
    const wrapper = montar();
    await flushPromises();

    for (const pestana of PESTANAS) {
      await wrapper
        .findAll('[role="tab"]')
        .find((t) => t.text().includes(pestana))!
        .trigger('click');
      const registrar = wrapper.findAll('button').filter((b) => /Registrar/i.test(b.text()));
      expect(registrar.map((b) => b.text())).toEqual(
        pestana === 'Estudiantes'
          ? ['Registrar persona', 'Registrar estudiante']
          : ['Registrar persona'],
      );
    }
  });

  it('CA-22: sin docentes, apoderados ni estudiantes el estado vacío no ofrece registrar', async () => {
    vi.mocked(usuariosService.listarEstudiantes).mockResolvedValue([]);
    const wrapper = montar();
    await flushPromises();

    for (const pestana of PESTANAS.slice(0, 3)) {
      await wrapper
        .findAll('[role="tab"]')
        .find((t) => t.text().includes(pestana))!
        .trigger('click');
      expect(wrapper.find('.base-estado-vacio').exists()).toBe(true);
      expect(wrapper.text()).not.toContain('Registrar Primer');
    }
  });

  it.each([
    ['docente', 'Docentes'],
    ['estudiante', 'Estudiantes'],
    ['apoderado', 'Apoderados'],
    ['administrativo', 'Administrativos'],
  ])('CA-21: con «?pestana=%s» abre la pestaña %s', async (valor, etiqueta) => {
    ruta.query = { pestana: valor };
    const wrapper = montar();
    await flushPromises();

    expect(pestanaActiva(wrapper)).toContain(etiqueta);
  });

  it.each([[undefined], ['inexistente'], [['docente', 'apoderado']]])(
    'CA-21: sin «?pestana» válido (%s) abre Docentes',
    async (valor) => {
      ruta.query = valor === undefined ? {} : { pestana: valor };
      const wrapper = montar();
      await flushPromises();

      expect(pestanaActiva(wrapper)).toContain('Docentes');
    },
  );

  it('CA-30: la pestaña Estudiantes ofrece «Registrar estudiante», que abre la pantalla con ese rol marcado', async () => {
    const wrapper = montar();
    await flushPromises();
    await wrapper.findAll('[role="tab"]')[1]!.trigger('click');

    const aviso = wrapper.get('[data-testid="aviso-estudiantes"]');
    expect(aviso.text()).toContain('Un estudiante se registra con sus apoderados');
    expect(wrapper.text()).not.toContain('Ir a Matrícula');
    await boton(wrapper, 'Registrar estudiante').trigger('click');

    expect(push).toHaveBeenCalledWith({
      name: 'admin-personal-administrativo-nuevo',
      query: { rol: 'Estudiante' },
    });
    expect(wrapper.find('.filtros-panel').exists()).toBe(true);
    expect(wrapper.text()).toContain('Camila Paredes');
  });

  it('CA-30: el aviso de estudiantes solo aparece en la pestaña Estudiantes', async () => {
    const wrapper = montar();
    await flushPromises();

    expect(wrapper.find('[data-testid="aviso-estudiantes"]').exists()).toBe(false);
    await wrapper.findAll('[role="tab"]')[3]!.trigger('click');
    expect(wrapper.find('[data-testid="aviso-estudiantes"]').exists()).toBe(false);
  });

  it('CA-23: Administrativos muestra «Filtros comunes» y la ficha de una persona sin perfil con sus datos y roles', async () => {
    const wrapper = montar();
    await flushPromises();
    await wrapper.findAll('[role="tab"]')[3]!.trigger('click');

    const lista = wrapper.getComponent(ListaAdministrativos);
    expect(lista.text()).toContain('Filtros comunes');
    expect(boton(wrapper, 'Asignar rol administrativo')).toBeUndefined();

    await lista.get('tbody button').trigger('click');

    const ficha = wrapper.get('[data-testid="bloque-roles"]').element.closest('.ficha')!;
    expect(ficha.textContent).toContain('Sin perfil de docente, estudiante ni apoderado');
    expect(ficha.textContent).toContain('70234561');
    expect(ficha.textContent).toContain('1988-03-14');
    expect(ficha.textContent).toContain('Administrador');
    expect(boton(wrapper, 'Gestionar roles')).toBeDefined();
    expect(boton(wrapper, 'Editar')).toBeDefined();
  });
});
