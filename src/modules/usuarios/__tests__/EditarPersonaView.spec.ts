import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useConfirmacionStore } from '@/shared/stores/useConfirmacionStore';
import { useNotificacionesStore } from '@/shared/stores/useNotificacionesStore';

import { usuariosService } from '../services/usuariosService';
import VinculosPersona from '../components/VinculosPersona.vue';
import type { Vinculo } from '../utils/vinculos';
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
    actualizarApoderado: vi.fn<(id: string, payload: unknown) => Promise<unknown>>(),
    obtenerApoderadosDeEstudiante: vi.fn<(id: string) => Promise<unknown>>(),
    obtenerEstudiantesDeApoderado: vi.fn<(id: string) => Promise<unknown>>(),
    reemplazarApoderadosDeEstudiante:
      vi.fn<(id: string, apoderados: unknown) => Promise<unknown>>(),
    reemplazarEstudiantesDeApoderado:
      vi.fn<(id: string, estudiantes: unknown) => Promise<unknown>>(),
  },
}));

const parametros = vi.hoisted(() => ({ tipo: 'docente', id: 'doc-1' }));
const irA = vi.hoisted(() => vi.fn<(destino: unknown) => Promise<void>>());
const guardas = vi.hoisted(() => [] as (() => boolean | Promise<boolean>)[]);
vi.mock('vue-router', async (importarOriginal) => ({
  ...(await importarOriginal<typeof import('vue-router')>()),
  useRoute: () => ({ params: parametros, query: {} }),
  useRouter: () => ({ push: irA }),
  onBeforeRouteLeave: (guarda: () => boolean | Promise<boolean>) => {
    guardas.push(guarda);
  },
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
    guardas.length = 0;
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

  it('CA-76: al terminar de guardar muestra un aviso de éxito con el nombre de la persona', async () => {
    vi.mocked(usuariosService.actualizarDocente).mockResolvedValue(DOCENTE as never);
    const wrapper = await montar('docente', 'doc-1');

    await wrapper.get('#edicion-dni').setValue('87654321');
    await wrapper.get('form').trigger('submit');
    await flushPromises();

    const avisos = useNotificacionesStore().cola;
    expect(avisos).toHaveLength(1);
    expect(avisos[0]).toMatchObject({ tipo: 'exito' });
    expect(avisos[0]!.mensaje).toMatch(/^Se guardaron los datos de .+\.$/);
  });

  it('CA-76: si el guardado falla no muestra el aviso de éxito', async () => {
    vi.mocked(usuariosService.actualizarDocente).mockRejectedValue({
      isAxiosError: true,
      response: { status: 409, data: { message: 'Ya existe otra persona registrada con ese DNI' } },
    });
    const wrapper = await montar('docente', 'doc-1');

    await wrapper.get('#edicion-dni').setValue('87654321');
    await wrapper.get('form').trigger('submit');
    await flushPromises();

    expect(useNotificacionesStore().cola.filter((n) => n.tipo === 'exito')).toEqual([]);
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

  it('CA-38: en una persona sin perfil el correo de acceso se puede editar y dice que es su usuario', async () => {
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
    expect(campo(wrapper, 'edicion-correo').disabled).toBe(false);
    expect(wrapper.text()).toContain('Correo de acceso (también es su usuario)');
    expect(wrapper.text()).not.toContain('no se cambia desde aquí');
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

  describe('vínculos', () => {
    const APODERADO_GUARDADO = {
      apoderadoId: 'apo-1',
      personaId: 'per-a',
      nombreCompleto: 'Marta Quispe Rojas',
      dni: '40123456',
      parentesco: 'MADRE' as const,
      esPrincipal: true,
      cantidadEstudiantes: 2,
    };
    const ESTUDIANTE = { id: 'est-1', codigoEstudiante: 'EST-71234567', persona: PERSONA };
    const ESTUDIANTE_GUARDADO = {
      estudianteId: 'est-1',
      nombreCompleto: 'Luis Pérez Quispe',
      dni: '71234567',
      gradoActual: '2.º de secundaria',
      parentesco: 'MADRE' as const,
      esPrincipal: true,
      otrosApoderados: 1,
      apoderadoPrincipal: 'Marta Quispe',
    };

    it('V1: un docente no tiene sección de vínculos', async () => {
      const wrapper = await montar('docente', 'doc-1');

      expect(wrapper.text()).not.toContain('Apoderados');
      expect(wrapper.text()).not.toContain('Estudiantes a cargo');
      expect(usuariosService.obtenerApoderadosDeEstudiante).not.toHaveBeenCalled();
    });

    it('V1: al editar un estudiante muestra «4. Apoderados» y bloquea quitar al único apoderado', async () => {
      vi.mocked(usuariosService.obtenerEstudiante).mockResolvedValue(ESTUDIANTE as never);
      vi.mocked(usuariosService.obtenerApoderadosDeEstudiante).mockResolvedValue([
        APODERADO_GUARDADO,
      ]);

      const wrapper = await montar('estudiante', 'est-1');

      expect(wrapper.text()).toContain('4. Apoderados');
      expect(wrapper.text()).toContain('Marta Quispe Rojas');
      const quitar = wrapper.findAll('button').find((b) => b.text() === 'Quitar')!;
      expect(quitar.attributes('disabled')).toBeDefined();
      expect(wrapper.text()).toContain(
        'Es el único apoderado de este estudiante: agregue otro antes de quitarlo.',
      );
    });

    it('V6: cambiar el parentesco guarda los datos y reemplaza los apoderados, y vuelve a la lista', async () => {
      vi.mocked(usuariosService.obtenerEstudiante).mockResolvedValue(ESTUDIANTE as never);
      vi.mocked(usuariosService.obtenerApoderadosDeEstudiante).mockResolvedValue([
        APODERADO_GUARDADO,
      ]);
      vi.mocked(usuariosService.actualizarEstudiante).mockResolvedValue({} as never);
      vi.mocked(usuariosService.reemplazarApoderadosDeEstudiante).mockResolvedValue({
        apoderadosNuevos: [],
        cuentasPendientes: [],
      });
      const wrapper = await montar('estudiante', 'est-1');
      const lista = wrapper.findComponent(VinculosPersona);
      const vinculos = lista.props('vinculos') as Vinculo[];

      lista.vm.$emit('update:vinculos', [{ ...vinculos[0]!, parentesco: 'TUTOR_LEGAL' }]);
      await flushPromises();
      await wrapper.get('form').trigger('submit');
      await flushPromises();

      expect(usuariosService.actualizarEstudiante).toHaveBeenCalled();
      expect(usuariosService.reemplazarApoderadosDeEstudiante).toHaveBeenCalledWith('est-1', [
        { apoderadoId: 'apo-1', parentesco: 'TUTOR_LEGAL', esPrincipal: true },
      ]);
      expect(irA).toHaveBeenCalledWith({
        name: 'admin-personal-administrativo',
        query: { pestana: 'estudiante' },
      });
    });

    it('V6: sin cambiar los vínculos no los envía', async () => {
      vi.mocked(usuariosService.obtenerEstudiante).mockResolvedValue(ESTUDIANTE as never);
      vi.mocked(usuariosService.obtenerApoderadosDeEstudiante).mockResolvedValue([
        APODERADO_GUARDADO,
      ]);
      vi.mocked(usuariosService.actualizarEstudiante).mockResolvedValue({} as never);
      const wrapper = await montar('estudiante', 'est-1');

      await wrapper.get('form').trigger('submit');
      await flushPromises();

      expect(usuariosService.reemplazarApoderadosDeEstudiante).not.toHaveBeenCalled();
    });

    it('V3: si el servidor rechaza el cambio de vínculos muestra su mensaje y no sale de la pantalla', async () => {
      vi.mocked(usuariosService.obtenerEstudiante).mockResolvedValue(ESTUDIANTE as never);
      vi.mocked(usuariosService.obtenerApoderadosDeEstudiante).mockResolvedValue([
        APODERADO_GUARDADO,
      ]);
      vi.mocked(usuariosService.actualizarEstudiante).mockResolvedValue({} as never);
      vi.mocked(usuariosService.reemplazarApoderadosDeEstudiante).mockRejectedValue({
        isAxiosError: true,
        response: {
          status: 422,
          data: { message: 'Quitar a Marta lo dejaría sin estudiantes a cargo' },
        },
      });
      const wrapper = await montar('estudiante', 'est-1');
      const lista = wrapper.findComponent(VinculosPersona);
      const vinculos = lista.props('vinculos') as Vinculo[];
      lista.vm.$emit('update:vinculos', [{ ...vinculos[0]!, parentesco: 'PADRE' }]);
      await flushPromises();

      await wrapper.get('form').trigger('submit');
      await flushPromises();

      expect(wrapper.text()).toContain('Quitar a Marta lo dejaría sin estudiantes a cargo');
      expect(irA).not.toHaveBeenCalled();
    });

    it('V6: avisa de los apoderados nuevos cuya cuenta no se pudo generar', async () => {
      vi.mocked(usuariosService.obtenerEstudiante).mockResolvedValue(ESTUDIANTE as never);
      vi.mocked(usuariosService.obtenerApoderadosDeEstudiante).mockResolvedValue([
        APODERADO_GUARDADO,
      ]);
      vi.mocked(usuariosService.actualizarEstudiante).mockResolvedValue({} as never);
      vi.mocked(usuariosService.reemplazarApoderadosDeEstudiante).mockResolvedValue({
        apoderadosNuevos: [{ apoderadoId: 'apo-n', correoAcceso: 'luis@familia.pe' }],
        cuentasPendientes: ['luis@familia.pe'],
      });
      const wrapper = await montar('estudiante', 'est-1');
      const lista = wrapper.findComponent(VinculosPersona);
      const vinculos = lista.props('vinculos') as Vinculo[];
      lista.vm.$emit('update:vinculos', [{ ...vinculos[0]!, parentesco: 'PADRE' }]);
      await flushPromises();

      await wrapper.get('form').trigger('submit');
      await flushPromises();

      expect(wrapper.text()).toContain('No se pudo generar la cuenta de: luis@familia.pe');
      expect(irA).not.toHaveBeenCalled();
    });

    it('V2: al editar un apoderado muestra «3. Estudiantes a cargo» y fija al estudiante donde es el principal', async () => {
      vi.mocked(usuariosService.obtenerApoderado).mockResolvedValue({
        id: 'apo-1',
        persona: PERSONA,
      } as never);
      vi.mocked(usuariosService.obtenerEstudiantesDeApoderado).mockResolvedValue([
        ESTUDIANTE_GUARDADO,
        {
          ...ESTUDIANTE_GUARDADO,
          estudianteId: 'est-2',
          nombreCompleto: 'Ana Pérez',
          esPrincipal: false,
        },
      ]);

      const wrapper = await montar('apoderado', 'apo-1');

      expect(wrapper.text()).toContain('3. Estudiantes a cargo');
      const quitar = wrapper.findAll('button').filter((b) => b.text() === 'Quitar');
      expect(quitar[0]!.attributes('disabled')).toBeDefined();
      expect(quitar[1]!.attributes('disabled')).toBeUndefined();
      expect(wrapper.text()).toContain(
        'cambie el principal desde la ficha del estudiante antes de quitarlo',
      );
    });

    it('V2: quitar a un estudiante y guardar reemplaza el conjunto de estudiantes', async () => {
      vi.mocked(usuariosService.obtenerApoderado).mockResolvedValue({
        id: 'apo-1',
        persona: PERSONA,
      } as never);
      vi.mocked(usuariosService.obtenerEstudiantesDeApoderado).mockResolvedValue([
        ESTUDIANTE_GUARDADO,
        {
          ...ESTUDIANTE_GUARDADO,
          estudianteId: 'est-2',
          nombreCompleto: 'Ana Pérez',
          esPrincipal: false,
        },
      ]);
      vi.mocked(usuariosService.actualizarApoderado).mockResolvedValue({} as never);
      vi.mocked(usuariosService.reemplazarEstudiantesDeApoderado).mockResolvedValue({
        estudiantesCreados: 0,
        estudiantesVinculados: 0,
        estudiantesQuitados: 1,
      });
      const wrapper = await montar('apoderado', 'apo-1');

      await wrapper
        .findAll('button')
        .filter((b) => b.text() === 'Quitar')[1]!
        .trigger('click');
      await wrapper.get('form').trigger('submit');
      await flushPromises();

      expect(usuariosService.reemplazarEstudiantesDeApoderado).toHaveBeenCalledWith('apo-1', [
        { estudianteId: 'est-1', parentesco: 'MADRE', esPrincipal: true },
      ]);
    });

    it('V5: un apoderado sin estudiantes puede guardarse sin ellos', async () => {
      vi.mocked(usuariosService.obtenerApoderado).mockResolvedValue({
        id: 'apo-1',
        persona: PERSONA,
      } as never);
      vi.mocked(usuariosService.obtenerEstudiantesDeApoderado).mockResolvedValue([]);
      vi.mocked(usuariosService.actualizarApoderado).mockResolvedValue({} as never);
      const wrapper = await montar('apoderado', 'apo-1');

      await wrapper.get('form').trigger('submit');
      await flushPromises();

      expect(usuariosService.actualizarApoderado).toHaveBeenCalled();
      expect(usuariosService.reemplazarEstudiantesDeApoderado).not.toHaveBeenCalled();
    });
  });

  describe('confirmación al salir', () => {
    it('S1: sin cambios deja salir sin preguntar', async () => {
      await montar('docente', 'doc-1');

      expect(guardas[0]!()).toBe(true);
      expect(useConfirmacionStore().solicitud).toBeNull();
    });

    it('S1: tras cambiar un dato, salir pide confirmar «¿Salir sin guardar?»', async () => {
      const wrapper = await montar('docente', 'doc-1');
      await wrapper.get('#edicion-nombres').setValue('Lucía');

      const salida = guardas[0]!() as Promise<boolean>;

      expect(useConfirmacionStore().solicitud?.opciones.titulo).toBe('¿Salir sin guardar?');
      useConfirmacionStore().responder(false);
      expect(await salida).toBe(false);
    });

    it('S1: volver a dejar el dato como estaba ya no cuenta como cambio', async () => {
      const wrapper = await montar('docente', 'doc-1');
      await wrapper.get('#edicion-nombres').setValue('Lucía');
      await wrapper.get('#edicion-nombres').setValue('Ana');

      expect(guardas[0]!()).toBe(true);
    });

    it('S1: cambiar la lista de vínculos también cuenta como cambio', async () => {
      vi.mocked(usuariosService.obtenerEstudiante).mockResolvedValue({
        id: 'est-1',
        codigoEstudiante: 'EST-1',
        persona: PERSONA,
      } as never);
      vi.mocked(usuariosService.obtenerApoderadosDeEstudiante).mockResolvedValue([
        {
          apoderadoId: 'apo-1',
          personaId: 'per-a',
          nombreCompleto: 'Marta Quispe Rojas',
          dni: '40123456',
          parentesco: 'MADRE',
          esPrincipal: true,
          cantidadEstudiantes: 2,
        },
      ]);
      const wrapper = await montar('estudiante', 'est-1');
      expect(guardas[0]!()).toBe(true);
      const lista = wrapper.findComponent(VinculosPersona);
      const vinculos = lista.props('vinculos') as Vinculo[];

      lista.vm.$emit('update:vinculos', [{ ...vinculos[0]!, parentesco: 'PADRE' }]);
      await flushPromises();
      const salida = guardas[0]!() as Promise<boolean>;

      expect(useConfirmacionStore().solicitud).not.toBeNull();
      useConfirmacionStore().responder(true);
      expect(await salida).toBe(true);
    });

    it('S1: después de guardar ya no pregunta al volver a la lista', async () => {
      vi.mocked(usuariosService.actualizarDocente).mockResolvedValue(DOCENTE as never);
      const wrapper = await montar('docente', 'doc-1');
      await wrapper.get('#edicion-dni').setValue('87654321');

      await wrapper.get('form').trigger('submit');
      await flushPromises();

      expect(irA).toHaveBeenCalled();
      expect(guardas[0]!()).toBe(true);
    });
  });

  describe('correo de acceso', () => {
    const ADMIN = {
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
    };
    const preparar = (): void => {
      vi.mocked(usuariosService.listarAdministrativos).mockResolvedValue({
        items: [ADMIN],
        resumen: { directores: 1, administradores: 1 },
      } as never);
      vi.mocked(usuariosService.actualizarPersona).mockResolvedValue({} as never);
    };
    const enviar = async (wrapper: VueWrapper): Promise<void> => {
      await wrapper.get('form').trigger('submit');
      await flushPromises();
    };

    it('CA-38: cambiar el correo de un administrativo pide confirmar, y al confirmar lo guarda', async () => {
      preparar();
      const wrapper = await montar('administrativo', 'per-9');
      await wrapper.get('#edicion-correo').setValue('nuevo@colegio.edu.pe');

      const guardado = enviar(wrapper);
      await flushPromises();
      const solicitud = useConfirmacionStore().solicitud!;

      expect(solicitud.opciones.titulo).toBe('¿Cambiar el correo de acceso?');
      expect(solicitud.opciones.mensaje).toContain('nuevo@colegio.edu.pe');
      expect(usuariosService.actualizarPersona).not.toHaveBeenCalled();
      useConfirmacionStore().responder(true);
      await guardado;
      await flushPromises();

      expect(usuariosService.actualizarPersona).toHaveBeenCalledWith('per-9', {
        correoAcceso: 'nuevo@colegio.edu.pe',
      });
    });

    it('CA-38: si cancela la confirmación no guarda nada y sigue en la pantalla', async () => {
      preparar();
      const wrapper = await montar('administrativo', 'per-9');
      await wrapper.get('#edicion-correo').setValue('nuevo@colegio.edu.pe');

      const guardado = enviar(wrapper);
      await flushPromises();
      useConfirmacionStore().responder(false);
      await guardado;
      await flushPromises();

      expect(usuariosService.actualizarPersona).not.toHaveBeenCalled();
      expect(irA).not.toHaveBeenCalled();
    });

    it('CA-38: sin cambiar el correo no pide confirmar', async () => {
      preparar();
      const wrapper = await montar('administrativo', 'per-9');
      await wrapper.get('#edicion-telefono').setValue('987654321');

      await enviar(wrapper);

      expect(useConfirmacionStore().solicitud).toBeNull();
      expect(usuariosService.actualizarPersona).toHaveBeenCalledWith('per-9', {
        telefono: '987654321',
      });
    });

    it('CA-38: el correo de acceso de un administrativo es obligatorio y debe ser válido', async () => {
      preparar();
      const wrapper = await montar('administrativo', 'per-9');

      await wrapper.get('#edicion-correo').setValue('');
      await enviar(wrapper);
      expect(wrapper.text()).toContain('Debe ingresar el correo de acceso.');

      await wrapper.get('#edicion-correo').setValue('rosa');
      await enviar(wrapper);
      expect(wrapper.text()).toContain('El correo electrónico no es válido.');
      expect(usuariosService.actualizarPersona).not.toHaveBeenCalled();
    });

    it('CA-38: cambiar el correo de un docente también pide confirmar', async () => {
      vi.mocked(usuariosService.actualizarDocente).mockResolvedValue(DOCENTE as never);
      const wrapper = await montar('docente', 'doc-1');
      await wrapper.get('#edicion-correo').setValue('otro@colegio.edu.pe');

      const guardado = enviar(wrapper);
      await flushPromises();

      expect(useConfirmacionStore().solicitud?.opciones.titulo).toBe(
        '¿Cambiar el correo de acceso?',
      );
      useConfirmacionStore().responder(true);
      await guardado;
      expect(usuariosService.actualizarDocente).toHaveBeenCalled();
    });

    it('CA-38: poner el primer correo de un docente sin correo no pide confirmar (crea su cuenta)', async () => {
      vi.mocked(usuariosService.obtenerDocente).mockResolvedValue({
        ...DOCENTE,
        persona: { ...PERSONA, correo: null },
      } as never);
      vi.mocked(usuariosService.actualizarDocente).mockResolvedValue(DOCENTE as never);
      vi.mocked(usuariosService.generarCredencialesPersona).mockResolvedValue({
        correoAcceso: 'nuevo@colegio.edu.pe',
        contrasenaTemporal: 'x',
        cuentaUsuarioId: 'c-1',
      });
      const wrapper = await montar('docente', 'doc-1');
      await wrapper.get('#edicion-correo').setValue('nuevo@colegio.edu.pe');

      await enviar(wrapper);

      expect(useConfirmacionStore().solicitud).toBeNull();
      expect(usuariosService.generarCredencialesPersona).toHaveBeenCalled();
    });

    it('CA-38: el correo de un docente aclara que también es su usuario si tiene cuenta', async () => {
      const wrapper = await montar('docente', 'doc-1');

      expect(wrapper.text()).toContain(
        'Si la persona tiene cuenta, al cambiar este correo también cambia su usuario.',
      );
    });
  });
});
