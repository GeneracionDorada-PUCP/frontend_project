import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import PersonalAdministrativoView from '../views/PersonalAdministrativoView.vue';
import ModalAsignarCursos from '../components/ModalAsignarCursos.vue';
import ModalAsignarTutoria from '../components/ModalAsignarTutoria.vue';
import ModalDetallePersona from '../components/ModalDetallePersona.vue';
import { usuariosService } from '../services/usuariosService';
import type { ApoderadoItem, DocenteItem, EstudianteItem } from '../types/usuarios';

// La vista lee la pestaña de la ruta y navega con el router: se simulan sin instalar uno.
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
    listarCursos: vi.fn<() => Promise<unknown>>(),
    listarAniosEscolares: vi.fn<() => Promise<unknown>>(),
    listarCursosPorAnio: vi.fn<() => Promise<unknown>>(),
    listarSeccionesDisponiblesTutoria: vi.fn<() => Promise<unknown>>(),
    crearDocente: vi.fn<() => Promise<unknown>>(),
    actualizarDocente: vi.fn<() => Promise<unknown>>(),
    asignarTutorSeccion: vi.fn<() => Promise<unknown>>(),
    listarAdministrativos: vi.fn<() => Promise<unknown>>(),
  },
}));

describe('PersonalAdministrativoView', () => {
  const docentesMock = [
    {
      id: 'doc-1',
      personaId: 'per-1',
      codigoDocente: 'DOC-001',
      fechaIngreso: '2024-01-01',
      activo: true,
      persona: {
        id: 'per-1',
        nombres: 'Carlos',
        apellidoPaterno: 'Mendoza',
        apellidoMaterno: 'Vargas',
        dni: '44556677',
        correo: 'carlos.mendoza@colegio.edu.pe',
      },
      componentesCurriculares: [
        {
          id: 'cur-1',
          nombre: 'Química',
          codigo: 'QUI-01',
        },
      ],
      docente_componente: [
        {
          componente_curricular_id: 'cur-1',
          componente_curricular: {
            id: 'cur-1',
            nombre: 'Química',
            codigo: 'QUI-01',
          },
        },
      ],
    },
  ];

  const estudiantesMock = [
    {
      id: 'est-1',
      personaId: 'per-2',
      codigoEstudiante: 'EST-2027-01',
      persona: {
        id: 'per-2',
        nombres: 'Lucía',
        apellidoPaterno: 'Ramos',
        dni: '77889900',
      },
      estudiante_apoderado: [],
    },
  ];

  const apoderadosMock = [
    {
      id: 'apo-1',
      personaId: 'per-3',
      persona: {
        id: 'per-3',
        nombres: 'Roberto',
        apellidoPaterno: 'Ramos',
        dni: '11223344',
        telefono: '999888777',
      },
      estudiante_apoderado: [],
    },
  ];

  beforeEach(() => {
    setActivePinia(createPinia());
    vi.clearAllMocks();
    vi.mocked(usuariosService.listarDocentes).mockResolvedValue(
      docentesMock as unknown as DocenteItem[],
    );
    vi.mocked(usuariosService.listarEstudiantes).mockResolvedValue(
      estudiantesMock as unknown as EstudianteItem[],
    );
    vi.mocked(usuariosService.listarApoderados).mockResolvedValue(
      apoderadosMock as unknown as ApoderadoItem[],
    );
    vi.mocked(usuariosService.listarCursos).mockResolvedValue([]);
    vi.mocked(usuariosService.listarAniosEscolares).mockResolvedValue([]);
    vi.mocked(usuariosService.listarAdministrativos).mockResolvedValue({
      items: [],
      resumen: { directores: 0, administradores: 0 },
    });
  });

  it('renderiza el título y las pestañas de tipos de personas', async () => {
    const wrapper = mount(PersonalAdministrativoView, {
      global: {
        stubs: {
          BaseModal: true,
        },
      },
    });

    await vi.dynamicImportSettled();

    expect(wrapper.text()).toContain('Personal Administrativo y Comunidad');
    expect(wrapper.text()).toContain('Docentes');
    expect(wrapper.text()).toContain('Estudiantes');
    expect(wrapper.text()).toContain('Apoderados');
    expect(wrapper.text()).toContain('Registrar persona');
  });

  it('lista los docentes con sus cursos, «Ver Ficha» y el menú de más acciones', async () => {
    const wrapper = mount(PersonalAdministrativoView, {
      global: {
        stubs: {
          BaseModal: true,
        },
      },
    });

    await vi.dynamicImportSettled();

    expect(wrapper.text()).toContain('Carlos Mendoza');
    expect(wrapper.text()).toContain('44556677');
    expect(wrapper.text()).toContain('DOC-001');
    expect(wrapper.text()).toContain('Química');
    expect(wrapper.text()).toContain('Ver Ficha');
    expect(wrapper.text()).toContain('Cursos que puede enseñar');
    expect(wrapper.find('button[aria-haspopup="menu"]').exists()).toBe(true);
  });

  it.each([
    ['gestionarCursos', ModalAsignarCursos],
    ['gestionarTutoria', ModalAsignarTutoria],
  ] as const)(
    'al pedir «%s» desde la ficha cierra la ficha y abre el modal del docente',
    async (evento, modal) => {
      const wrapper = mount(PersonalAdministrativoView, { global: { stubs: { BaseModal: true } } });
      await vi.dynamicImportSettled();
      await flushPromises();

      const ficha = wrapper.findComponent(ModalDetallePersona);
      ficha.vm.$emit(evento, docentesMock[0]);
      await flushPromises();

      expect(wrapper.findComponent(modal).props('abierto')).toBe(true);
      expect(wrapper.findComponent(modal).props('docente')).toMatchObject({ id: 'doc-1' });
      expect(ficha.props('abierto')).toBe(false);
    },
  );

  it('cambia a la pestaña de Estudiantes al hacer click', async () => {
    const wrapper = mount(PersonalAdministrativoView, {
      global: {
        stubs: {
          BaseModal: true,
        },
      },
    });

    await vi.dynamicImportSettled();

    const tabs = wrapper.findAll('.tab-btn');
    const estudianteTab = tabs[1];
    expect(estudianteTab).toBeDefined();
    await estudianteTab!.trigger('click');

    expect(wrapper.text()).toContain('Lucía Ramos');
    expect(wrapper.text()).toContain('EST-2027-01');
  });

  it('cambia a la pestaña de Apoderados al hacer click', async () => {
    const wrapper = mount(PersonalAdministrativoView, {
      global: {
        stubs: {
          BaseModal: true,
        },
      },
    });

    await vi.dynamicImportSettled();

    const tabs = wrapper.findAll('.tab-btn');
    const apoderadoTab = tabs[2];
    expect(apoderadoTab).toBeDefined();
    await apoderadoTab!.trigger('click');

    expect(wrapper.text()).toContain('Roberto Ramos');
    expect(wrapper.text()).toContain('999888777');
  });

  function listasLargas() {
    const persona = (indice: number) => ({
      nombres: `Persona ${String(indice + 1).padStart(2, '0')}`,
      apellidoPaterno: 'Prueba',
      dni: String(70000000 + indice),
    });
    const docs = Array.from({ length: 23 }, (_, i) => ({
      ...docentesMock[0]!,
      id: `doc-${i}`,
      codigoDocente: `DOC-${i}`,
      activo: i % 2 === 0,
      estado: i % 2 === 0 ? ('ACTIVO' as const) : ('INACTIVO' as const),
      persona: { ...docentesMock[0]!.persona, ...persona(i) },
    }));
    const ests = Array.from({ length: 23 }, (_, i) => ({
      ...estudiantesMock[0]!,
      id: `est-${i}`,
      persona: { ...estudiantesMock[0]!.persona, ...persona(i) },
    }));
    const apods = Array.from({ length: 23 }, (_, i) => ({
      ...apoderadosMock[0]!,
      id: `apo-${i}`,
      persona: { ...apoderadosMock[0]!.persona, ...persona(i) },
    }));
    vi.mocked(usuariosService.listarDocentes).mockResolvedValue(docs);
    vi.mocked(usuariosService.listarEstudiantes).mockResolvedValue(ests);
    vi.mocked(usuariosService.listarApoderados).mockResolvedValue(apods);
  }

  it.each([0, 1, 2])(
    'pagina diez resultados filtrados en la pestaña %s y presenta el contador debajo',
    async (tab) => {
      listasLargas();
      const wrapper = mount(PersonalAdministrativoView, { global: { stubs: { BaseModal: true } } });
      try {
        await flushPromises();
        await wrapper.findAll('[role="tab"]')[tab]!.trigger('click');
        expect(wrapper.findAll('tbody tr')).toHaveLength(10);
        expect(wrapper.get('.base-paginacion').text()).toContain('Mostrando 1–10 de 23 registros');
        expect(wrapper.get('.filtros-panel').text()).not.toContain('Mostrando');
        const siguiente = () => wrapper.findAll('button').find((b) => b.text() === 'Siguiente')!;
        await siguiente().trigger('click');
        expect(wrapper.get('tbody tr').text()).toContain('Persona 11');
        await siguiente().trigger('click');
        expect(wrapper.findAll('tbody tr')).toHaveLength(3);
        expect(wrapper.get('.base-paginacion').text()).toContain('Mostrando 21–23 de 23 registros');
        expect(siguiente().attributes('disabled')).toBeDefined();
        await wrapper.get('input[type="search"]').setValue('Persona 2');
        expect(wrapper.findAll('tbody tr')).toHaveLength(4);
        expect(wrapper.get('.base-paginacion').text()).toContain('Mostrando 1–4 de 4 registros');
        expect(wrapper.get('[aria-current="page"]').text()).toBe('1');
        await wrapper.get('input[type="search"]').setValue('Sin coincidencias');
        expect(wrapper.findAll('tbody tr')).toHaveLength(0);
        expect(wrapper.get('.base-paginacion').text()).toContain('Mostrando 0–0 de 0 registros');
        expect(wrapper.find('[aria-current="page"]').exists()).toBe(false);
        expect(siguiente().attributes('disabled')).toBeDefined();
      } finally {
        wrapper.unmount();
      }
    },
  );

  it('reinicia la página al cambiar estado o pestaña y la ajusta si Actualizar reduce los resultados', async () => {
    listasLargas();
    const wrapper = mount(PersonalAdministrativoView, { global: { stubs: { BaseModal: true } } });
    try {
      await flushPromises();
      await wrapper.get('[aria-label="Página 3"]').trigger('click');
      await wrapper.get('[role="combobox"]').trigger('click');
      await wrapper
        .findAll('[role="option"]')
        .find((opcion) => opcion.text() === 'Activos')!
        .trigger('click');
      expect(wrapper.get('.base-paginacion').text()).toContain('Mostrando 1–10 de 12 registros');
      await wrapper.get('[aria-label="Página 2"]').trigger('click');
      expect(wrapper.findAll('tbody tr')).toHaveLength(2);
      await wrapper.findAll('[role="tab"]')[1]!.trigger('click');
      expect(wrapper.get('.base-paginacion').text()).toContain('Mostrando 1–10 de 23 registros');
      await wrapper.get('[aria-label="Página 3"]').trigger('click');
      vi.mocked(usuariosService.listarEstudiantes).mockResolvedValue(estudiantesMock);
      await wrapper
        .findAll('button')
        .find((b) => b.text() === 'Actualizar')!
        .trigger('click');
      await flushPromises();
      expect(wrapper.findAll('tbody tr')).toHaveLength(1);
      expect(wrapper.get('.base-paginacion').text()).toContain('Mostrando 1–1 de 1 registros');
      expect(usuariosService.listarEstudiantes).toHaveBeenCalledTimes(2);
    } finally {
      wrapper.unmount();
    }
  });

  it('presenta el error de actualización con la alerta compartida y permite cerrarlo', async () => {
    const wrapper = mount(PersonalAdministrativoView, { global: { stubs: { BaseModal: true } } });
    try {
      await flushPromises();
      vi.mocked(usuariosService.listarDocentes).mockRejectedValueOnce(new Error('Error de carga'));
      await wrapper
        .findAll('button')
        .find((b) => b.text() === 'Actualizar')!
        .trigger('click');
      await flushPromises();
      expect(wrapper.get('[role="alert"]').text()).not.toBe('');
      await wrapper.get('[aria-label="Cerrar mensaje"]').trigger('click');
      expect(wrapper.find('[role="alert"]').exists()).toBe(false);
    } finally {
      wrapper.unmount();
    }
  });
});
