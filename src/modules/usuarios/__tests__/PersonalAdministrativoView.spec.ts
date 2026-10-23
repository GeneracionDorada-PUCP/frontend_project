import { mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import PersonalAdministrativoView from '../views/PersonalAdministrativoView.vue';
import { usuariosService } from '../services/usuariosService';
import type { ApoderadoItem, DocenteItem, EstudianteItem } from '../types/usuarios';

vi.mock('../services/usuariosService', () => ({
  usuariosService: {
    listarDocentes: vi.fn<() => Promise<unknown>>(),
    listarEstudiantes: vi.fn<() => Promise<unknown>>(),
    listarApoderados: vi.fn<() => Promise<unknown>>(),
    listarCursos: vi.fn<() => Promise<unknown>>(),
    listarAniosEscolares: vi.fn<() => Promise<unknown>>(),
    listarSeccionesDisponiblesTutoria: vi.fn<() => Promise<unknown>>(),
    crearDocente: vi.fn<() => Promise<unknown>>(),
    actualizarDocente: vi.fn<() => Promise<unknown>>(),
    asignarTutorSeccion: vi.fn<() => Promise<unknown>>(),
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
    vi.clearAllMocks();
    vi.mocked(usuariosService.listarDocentes).mockResolvedValue(docentesMock as unknown as DocenteItem[]);
    vi.mocked(usuariosService.listarEstudiantes).mockResolvedValue(estudiantesMock as unknown as EstudianteItem[]);
    vi.mocked(usuariosService.listarApoderados).mockResolvedValue(apoderadosMock as unknown as ApoderadoItem[]);
    vi.mocked(usuariosService.listarCursos).mockResolvedValue([]);
    vi.mocked(usuariosService.listarAniosEscolares).mockResolvedValue([]);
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
    expect(wrapper.text()).toContain('Registrar Persona');
  });

  it('lista los docentes con sus cursos y botones de acciones', async () => {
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
    expect(wrapper.text()).toContain('Cursos');
    expect(wrapper.text()).toContain('Tutoría');
  });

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
});
