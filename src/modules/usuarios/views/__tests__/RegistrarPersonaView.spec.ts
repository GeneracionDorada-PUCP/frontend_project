import { flushPromises, mount, RouterLinkStub, type VueWrapper } from '@vue/test-utils';
import { AxiosError, type AxiosResponse, type InternalAxiosRequestConfig } from 'axios';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { usuariosService } from '../../services/usuariosService';
import VinculosPersona from '../../components/VinculosPersona.vue';
import { useConfirmacionStore } from '@/shared/stores/useConfirmacionStore';
import type {
  ComponenteCurricularItem,
  PayloadRegistrarPersona,
  PersonaRegistrada,
} from '../../types/usuarios';
import { vinculoVacio, type Vinculo } from '../../utils/vinculos';
import RegistrarPersonaView from '../RegistrarPersonaView.vue';

const push = vi.hoisted(() => vi.fn<(destino: unknown) => Promise<void>>());

const consulta = vi.hoisted(() => ({ rol: undefined as string | undefined }));
const guardas = vi.hoisted(() => [] as (() => boolean | Promise<boolean>)[]);

vi.mock('vue-router', async (importarOriginal) => ({
  ...(await importarOriginal<typeof import('vue-router')>()),
  useRouter: () => ({ push }),
  useRoute: () => ({ query: consulta }),
  onBeforeRouteLeave: (guarda: () => boolean | Promise<boolean>) => {
    guardas.push(guarda);
  },
}));

vi.mock('../../services/usuariosService', () => ({
  usuariosService: {
    registrarPersona: vi.fn<(payload: unknown) => Promise<unknown>>(),
    registrarEstudiante: vi.fn<(payload: unknown) => Promise<unknown>>(),
    buscarApoderados: vi.fn<(q: string) => Promise<unknown>>(),
    buscarEstudiantes: vi.fn<(q: string) => Promise<unknown>>(),
    listarCursos: vi.fn<() => Promise<unknown>>(),
  },
}));

const DATOS_VALIDOS: Record<string, string> = {
  nombres: 'Ana María',
  'apellido-paterno': 'Quispe',
  'apellido-materno': 'Rojas',
  dni: '12345678',
  'fecha-nacimiento': '1985-05-12',
  correo: 'ana@colegio.edu.pe',
  telefono: '987654321',
  direccion: 'Av. Los Pinos 123',
};

const CURSOS: ComponenteCurricularItem[] = [
  { id: 'c1', nombre: 'Matemática', codigo: 'MAT' },
  { id: 'c2', nombre: 'Álgebra', codigo: 'ALG' },
];

const REGISTRADA: PersonaRegistrada = {
  personaId: 'per-1',
  cuentaId: 'cuenta-1',
  correoAcceso: 'ana@colegio.edu.pe',
  advertencias: [],
  perfilesActivados: [],
};

function errorHttp(status: number, data: unknown): AxiosError {
  const config = { headers: {} } as InternalAxiosRequestConfig;
  const respuesta = { status, data, statusText: '', headers: {}, config } as AxiosResponse;
  return new AxiosError('fallo', AxiosError.ERR_BAD_REQUEST, config, null, respuesta);
}

function montar(): VueWrapper {
  return mount(RegistrarPersonaView, {
    global: { stubs: { RouterLink: RouterLinkStub } },
  });
}

function boton(wrapper: VueWrapper, texto: string): ReturnType<VueWrapper['find']> {
  return wrapper.findAll('button').find((b) => b.text().includes(texto))!;
}

function campo(wrapper: VueWrapper, nombre: string): ReturnType<VueWrapper['find']> {
  return wrapper.find(`#registro-${nombre}`);
}

function casilla(wrapper: VueWrapper, rol: string): ReturnType<VueWrapper['find']> {
  return wrapper.find(`[data-rol="${rol}"] input[type="checkbox"]`);
}

/** Llena el formulario con datos válidos, salvo lo que se sobrescriba, y envía el formulario. */
async function registrar(
  wrapper: VueWrapper,
  sobrescribir: Record<string, string> = {},
): Promise<void> {
  const datos = { ...DATOS_VALIDOS, ...sobrescribir };
  for (const [nombre, valor] of Object.entries(datos)) {
    await campo(wrapper, nombre).setValue(valor);
  }
  await wrapper.find('form').trigger('submit');
  await flushPromises();
}

describe('RegistrarPersonaView', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    push.mockReset();
    guardas.length = 0;
    consulta.rol = undefined;
    vi.mocked(usuariosService.registrarPersona).mockReset();
    vi.mocked(usuariosService.registrarPersona).mockResolvedValue(REGISTRADA);
    vi.mocked(usuariosService.registrarEstudiante).mockReset();
    vi.mocked(usuariosService.listarCursos).mockReset();
    vi.mocked(usuariosService.listarCursos).mockResolvedValue(CURSOS);
  });

  it('CA-21: ofrece los datos personales, el acceso y los cinco roles, sin cursos de inicio', () => {
    const wrapper = montar();

    expect(wrapper.find('h1').text()).toBe('Registrar persona');
    for (const nombre of Object.keys(DATOS_VALIDOS)) {
      expect(campo(wrapper, nombre).exists()).toBe(true);
    }
    expect(wrapper.text()).toContain(
      'La contraseña temporal se enviará a este correo. Deberá cambiarla en su primer acceso.',
    );
    expect(wrapper.findAll('[data-rol]').map((f) => f.attributes('data-rol'))).toEqual([
      'Director',
      'Administrador',
      'Docente',
      'Apoderado',
      'Estudiante',
    ]);
    expect(wrapper.text()).not.toContain('Cursos que puede enseñar');
  });

  it('CA-17: la sección de cursos muestra su título una sola vez y la ayuda del botón «Cursos»', async () => {
    const wrapper = montar();
    await casilla(wrapper, 'Docente').setValue(true);
    await flushPromises();

    expect(wrapper.text().match(/Cursos que puede enseñar/g)).toHaveLength(1);
    expect(wrapper.text()).toContain('Puede ajustarlos después con el botón «Cursos».');
  });

  it('CA-21: el enlace de volver y «Cancelar» llevan a la lista de personal administrativo', async () => {
    const wrapper = montar();

    const enlace = wrapper
      .findAllComponents(RouterLinkStub)
      .find((e) => e.text().includes('Volver a Personal administrativo'))!;
    expect(enlace.props('to')).toEqual({ name: 'admin-personal-administrativo' });

    await boton(wrapper, 'Cancelar').trigger('click');
    expect(push).toHaveBeenCalledWith({ name: 'admin-personal-administrativo' });
    expect(usuariosService.registrarPersona).not.toHaveBeenCalled();
  });

  it('CA-22: no existe la opción Tutor y ya no manda a Matrícula para crear estudiantes', () => {
    const wrapper = montar();

    expect(wrapper.find('[data-rol="Tutor"]').exists()).toBe(false);
    expect(wrapper.text()).not.toContain('Ir a Matrícula');
  });

  it.each([
    ['nombres', { nombres: '  ' }, 'Debe ingresar los nombres.'],
    ['apellido paterno', { 'apellido-paterno': '' }, 'Debe ingresar el apellido paterno.'],
    ['DNI corto', { dni: '1234567' }, 'El DNI debe contener exactamente 8 dígitos.'],
    ['DNI con letras', { dni: '1234567a' }, 'El DNI debe contener exactamente 8 dígitos.'],
    [
      'fecha con otro formato',
      { 'fecha-nacimiento': '12/05/1985' },
      'La fecha de nacimiento debe tener el formato AAAA-MM-DD.',
    ],
    [
      'fecha inexistente',
      { 'fecha-nacimiento': '1985-13-45' },
      'La fecha de nacimiento debe tener el formato AAAA-MM-DD.',
    ],
    ['correo vacío', { correo: '' }, 'Debe ingresar el correo electrónico.'],
    ['correo inválido', { correo: 'ana@colegio' }, 'El correo electrónico no es válido.'],
  ])('CA-21: valida %s y no envía nada', async (_caso, cambio, mensaje) => {
    const wrapper = montar();
    await casilla(wrapper, 'Administrador').setValue(true);

    await registrar(wrapper, cambio);

    expect(wrapper.text()).toContain(mensaje);
    expect(usuariosService.registrarPersona).not.toHaveBeenCalled();
  });

  it('CA-21: sin ningún rol marcado no deja registrar', async () => {
    const wrapper = montar();

    await registrar(wrapper);

    expect(wrapper.text()).toContain('Debe elegir al menos un rol.');
    expect(usuariosService.registrarPersona).not.toHaveBeenCalled();
  });

  it('CA-21: el grupo de roles queda descrito por su error cuando falta elegir un rol', async () => {
    const wrapper = montar();
    const grupoRoles = (): ReturnType<VueWrapper['find']> =>
      wrapper.findAll('fieldset').find((f) => f.find('legend').text() === '2. Roles')!;
    expect(grupoRoles().attributes('aria-describedby')).toBeUndefined();

    await registrar(wrapper);

    const idError = grupoRoles().attributes('aria-describedby');
    expect(idError).toBeTruthy();
    const error = wrapper.find(`#${idError}`);
    expect(error.attributes('role')).toBe('alert');
    expect(error.text()).toBe('Debe elegir al menos un rol.');
  });

  it('CA-21: registra con el payload exacto, sin espacios sobrantes ni opcionales vacíos', async () => {
    const wrapper = montar();
    // Se marca Administrador antes que Director: el orden de `roles` no depende del orden de marcado.
    await casilla(wrapper, 'Administrador').setValue(true);
    await casilla(wrapper, 'Director').setValue(true);

    await registrar(wrapper, {
      nombres: ' Ana María ',
      'apellido-materno': '',
      telefono: '',
      direccion: '',
    });

    expect(usuariosService.registrarPersona).toHaveBeenCalledWith({
      nombres: 'Ana María',
      apellidoPaterno: 'Quispe',
      apellidoMaterno: undefined,
      dni: '12345678',
      fechaNacimiento: '1985-05-12',
      genero: 'Femenino',
      telefono: undefined,
      direccion: undefined,
      correoAcceso: 'ana@colegio.edu.pe',
      roles: ['Director', 'Administrador'],
      cursosIds: undefined,
    });
  });

  it('CA-17: al marcar Docente aparecen los cursos y los elegidos viajan en el payload', async () => {
    const wrapper = montar();

    await casilla(wrapper, 'Docente').setValue(true);
    await flushPromises();

    expect(wrapper.text()).toContain('Matemática');
    const fichas = wrapper.findAll('.ficha-curso');
    await fichas[0]!.trigger('click');
    await registrar(wrapper);

    expect(usuariosService.registrarPersona).toHaveBeenCalledWith(
      expect.objectContaining({ roles: ['Docente'], cursosIds: ['c1'] }),
    );
  });

  it('CA-17: al desmarcar Docente los cursos desaparecen y no se envían', async () => {
    const wrapper = montar();
    await casilla(wrapper, 'Docente').setValue(true);
    await flushPromises();
    await wrapper.findAll('.ficha-curso')[0]!.trigger('click');

    await casilla(wrapper, 'Docente').setValue(false);
    await casilla(wrapper, 'Apoderado').setValue(true);
    await registrar(wrapper);

    expect(wrapper.text()).not.toContain('Matemática');
    expect(usuariosService.registrarPersona).toHaveBeenCalledWith(
      expect.objectContaining({ roles: ['Apoderado'], cursosIds: undefined }),
    );
  });

  it('CA-21: al registrar muestra el correo y que la contraseña temporal llega por correo', async () => {
    const wrapper = montar();
    await casilla(wrapper, 'Administrador').setValue(true);

    await registrar(wrapper);

    expect(wrapper.text()).toContain('ana@colegio.edu.pe');
    expect(wrapper.text()).toContain(
      'La contraseña temporal se enviará a ese correo. Deberá cambiarla en su primer acceso.',
    );
    expect(campo(wrapper, 'nombres').exists()).toBe(false);
    expect(push).not.toHaveBeenCalled();
  });

  it('CA-21: «Volver a Personal administrativo» de la confirmación regresa a la lista', async () => {
    const wrapper = montar();
    await casilla(wrapper, 'Administrador').setValue(true);
    await registrar(wrapper);

    await boton(wrapper, 'Volver a Personal administrativo').trigger('click');

    expect(push).toHaveBeenCalledWith({
      name: 'admin-personal-administrativo',
      query: { pestana: 'administrativo' },
    });
  });

  it.each([
    ['Docente entre los roles', ['Director', 'Docente', 'Apoderado'], 'docente'],
    ['Apoderado sin Docente', ['Administrador', 'Apoderado'], 'apoderado'],
    ['solo roles administrativos', ['Director', 'Administrador'], 'administrativo'],
  ])(
    'CA-21: la confirmación vuelve a la lista en la pestaña que muestra a la persona (%s)',
    async (_caso, roles, pestana) => {
      const wrapper = montar();
      for (const rol of roles) {
        await casilla(wrapper, rol).setValue(true);
      }
      await registrar(wrapper);

      await boton(wrapper, 'Volver a Personal administrativo').trigger('click');

      expect(push).toHaveBeenCalledWith({
        name: 'admin-personal-administrativo',
        query: { pestana },
      });
    },
  );

  it('CA-21: avisa del Director solo si se registró con ese rol', async () => {
    vi.mocked(usuariosService.registrarPersona).mockResolvedValue({
      ...REGISTRADA,
      advertencias: ['SIN_DIRECTOR', 'VARIOS_DIRECTORES'],
    });
    const conDirector = montar();
    await casilla(conDirector, 'Director').setValue(true);
    await registrar(conDirector);
    expect(conDirector.text()).toContain('El colegio no tiene un Director activo.');
    expect(conDirector.text()).toContain('Hay más de un Director activo. Debe quedar uno solo.');

    const sinDirector = montar();
    await casilla(sinDirector, 'Administrador').setValue(true);
    await registrar(sinDirector);
    expect(sinDirector.text()).not.toContain('Director activo');
  });

  it('CA-21: un 409 se muestra con el mensaje del servidor y conserva los datos', async () => {
    vi.mocked(usuariosService.registrarPersona).mockRejectedValue(
      errorHttp(409, { message: 'Ya existe una persona con ese DNI.' }),
    );
    const wrapper = montar();
    await casilla(wrapper, 'Administrador').setValue(true);

    await registrar(wrapper);

    expect(wrapper.text()).toContain('Ya existe una persona con ese DNI.');
    expect((campo(wrapper, 'nombres').element as HTMLInputElement).value).toBe('Ana María');
    expect((casilla(wrapper, 'Administrador').element as HTMLInputElement).checked).toBe(true);
    expect(push).not.toHaveBeenCalled();
  });

  it('CA-21: mientras registra las casillas quedan deshabilitadas', async () => {
    vi.mocked(usuariosService.registrarPersona).mockReturnValue(new Promise(() => {}));
    const wrapper = montar();
    await casilla(wrapper, 'Administrador').setValue(true);

    await registrar(wrapper);

    expect((casilla(wrapper, 'Director').element as HTMLInputElement).disabled).toBe(true);
    expect(boton(wrapper, 'Registrar persona').attributes('disabled')).toBeDefined();
  });
});

/** Vínculo con un apoderado o estudiante existente ya elegido. */
function elegido(id: string, sobrescribir: Partial<Vinculo> = {}): Vinculo {
  return {
    ...vinculoVacio('EXISTENTE'),
    existenteId: id,
    resumen: { nombre: 'Marta Quispe Rojas', detalle: 'DNI 40123456' },
    parentesco: 'MADRE',
    principal: true,
    ...sobrescribir,
  };
}

const ESTUDIANTE_REGISTRADO = {
  estudianteId: 'est-1',
  personaId: 'per-9',
  apoderadosNuevos: [],
  cuentasPendientes: [],
};

describe('RegistrarPersonaView · rol Estudiante y vínculos', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    push.mockReset();
    guardas.length = 0;
    consulta.rol = undefined;
    vi.mocked(usuariosService.registrarPersona).mockReset();
    vi.mocked(usuariosService.registrarPersona).mockResolvedValue(REGISTRADA);
    vi.mocked(usuariosService.registrarEstudiante).mockReset();
    vi.mocked(usuariosService.registrarEstudiante).mockResolvedValue(ESTUDIANTE_REGISTRADO);
    vi.mocked(usuariosService.listarCursos).mockReset();
    vi.mocked(usuariosService.listarCursos).mockResolvedValue(CURSOS);
  });

  const deshabilitada = (wrapper: VueWrapper, rol: string): boolean =>
    (casilla(wrapper, rol).element as HTMLInputElement).disabled;

  it('CA-30: al marcar Estudiante se deshabilitan los otros cuatro roles y al desmarcarlo se liberan', async () => {
    const wrapper = montar();

    await casilla(wrapper, 'Estudiante').setValue(true);

    for (const rol of ['Director', 'Administrador', 'Docente', 'Apoderado']) {
      expect(deshabilitada(wrapper, rol)).toBe(true);
    }
    expect(deshabilitada(wrapper, 'Estudiante')).toBe(false);

    await casilla(wrapper, 'Estudiante').setValue(false);
    expect(deshabilitada(wrapper, 'Director')).toBe(false);
  });

  it('CA-30: al marcar cualquier otro rol se deshabilita Estudiante', async () => {
    const wrapper = montar();

    await casilla(wrapper, 'Docente').setValue(true);

    expect(deshabilitada(wrapper, 'Estudiante')).toBe(true);
    expect(deshabilitada(wrapper, 'Director')).toBe(false);
  });

  it('CA-30: con Estudiante la sección de acceso pasa a Contacto, sin cuenta ni correo obligatorio', async () => {
    const wrapper = montar();
    await casilla(wrapper, 'Estudiante').setValue(true);

    expect(wrapper.text()).toContain('3. Contacto');
    expect(wrapper.text()).not.toContain('3. Acceso al sistema');
    expect(wrapper.text()).toContain('Un estudiante no tiene cuenta de acceso');
    expect(wrapper.text()).toContain('Correo de contacto (opcional)');
    expect(wrapper.text()).toContain('4. Apoderados del estudiante');
    expect(boton(wrapper, 'Registrar estudiante')).toBeDefined();
    expect(wrapper.text()).not.toContain('4. Cursos que puede enseñar');
  });

  it('CA-30: los roles se eligen antes del acceso, porque de ellos depende qué correo se pide', async () => {
    const wrapper = montar();
    const titulos = (): string[] => wrapper.findAll('legend').map((l) => l.text());

    expect(titulos()).toEqual(['1. Datos personales', '2. Roles', '3. Acceso al sistema']);

    await casilla(wrapper, 'Estudiante').setValue(true);
    expect(titulos().slice(0, 3)).toEqual(['1. Datos personales', '2. Roles', '3. Contacto']);
  });

  it('CA-30: abrir con ?rol=Estudiante deja el rol marcado desde el inicio', () => {
    consulta.rol = 'Estudiante';

    const wrapper = montar();

    expect((casilla(wrapper, 'Estudiante').element as HTMLInputElement).checked).toBe(true);
    expect(wrapper.text()).toContain('4. Apoderados del estudiante');
  });

  it('CA-25: registrar un estudiante sin apoderados no llama al servidor y avisa', async () => {
    const wrapper = montar();
    await casilla(wrapper, 'Estudiante').setValue(true);

    await registrar(wrapper, { correo: '' });

    expect(usuariosService.registrarEstudiante).not.toHaveBeenCalled();
    expect(wrapper.text()).toContain('Debe asociar al menos un apoderado.');
  });

  it('CA-25: registra al estudiante con sus apoderados, sin correo de acceso, y confirma', async () => {
    const wrapper = montar();
    await casilla(wrapper, 'Estudiante').setValue(true);
    wrapper.findComponent(VinculosPersona).vm.$emit('update:vinculos', [elegido('apo-1')]);
    await flushPromises();

    await registrar(wrapper, { correo: '' });

    expect(usuariosService.registrarPersona).not.toHaveBeenCalled();
    expect(usuariosService.registrarEstudiante).toHaveBeenCalledWith({
      estudiante: {
        nombres: 'Ana María',
        apellidoPaterno: 'Quispe',
        apellidoMaterno: 'Rojas',
        dni: '12345678',
        fechaNacimiento: '1985-05-12',
        genero: 'Femenino',
        telefono: '987654321',
        correo: undefined,
      },
      apoderados: [{ apoderadoId: 'apo-1', parentesco: 'MADRE', esPrincipal: true }],
    });
    expect(wrapper.text()).toContain('El estudiante quedó registrado');
    await boton(wrapper, 'Volver a Personal administrativo').trigger('click');
    expect(push).toHaveBeenCalledWith({
      name: 'admin-personal-administrativo',
      query: { pestana: 'estudiante' },
    });
  });

  it('CA-26: avisa de los apoderados nuevos cuya cuenta no se pudo generar', async () => {
    vi.mocked(usuariosService.registrarEstudiante).mockResolvedValue({
      ...ESTUDIANTE_REGISTRADO,
      apoderadosNuevos: [{ apoderadoId: 'apo-n', correoAcceso: 'luis@familia.pe' }],
      cuentasPendientes: ['luis@familia.pe'],
    });
    const wrapper = montar();
    await casilla(wrapper, 'Estudiante').setValue(true);
    wrapper.findComponent(VinculosPersona).vm.$emit('update:vinculos', [elegido('apo-1')]);
    await flushPromises();

    await registrar(wrapper, { correo: '' });

    expect(wrapper.text()).toContain('luis@familia.pe');
    expect(wrapper.text()).toContain('No se pudo generar la cuenta de');
  });

  it('CA-26: un 409 al registrar al estudiante se muestra y conserva los datos', async () => {
    vi.mocked(usuariosService.registrarEstudiante).mockRejectedValue(
      errorHttp(409, { message: 'Ya existe una persona registrada con el DNI 12345678' }),
    );
    const wrapper = montar();
    await casilla(wrapper, 'Estudiante').setValue(true);
    wrapper.findComponent(VinculosPersona).vm.$emit('update:vinculos', [elegido('apo-1')]);
    await flushPromises();

    await registrar(wrapper, { correo: '' });

    expect(wrapper.text()).toContain('Ya existe una persona registrada con el DNI 12345678');
    expect((campo(wrapper, 'dni').element as HTMLInputElement).value).toBe('12345678');
  });

  it('CA-28: con Apoderado aparece «Estudiantes a cargo» y sus estudiantes viajan en el alta', async () => {
    const wrapper = montar();
    await casilla(wrapper, 'Apoderado').setValue(true);
    expect(wrapper.text()).toContain('4. Estudiantes a cargo');

    wrapper
      .findComponent(VinculosPersona)
      .vm.$emit('update:vinculos', [elegido('est-7', { parentesco: 'PADRE', principal: false })]);
    await flushPromises();
    await registrar(wrapper);

    expect(usuariosService.registrarPersona).toHaveBeenCalledWith(
      expect.objectContaining({
        roles: ['Apoderado'],
        estudiantesACargo: [{ estudianteId: 'est-7', parentesco: 'PADRE', esPrincipal: false }],
      }),
    );
  });

  it('CA-28: sin estudiantes a cargo el alta no los envía', async () => {
    const wrapper = montar();
    await casilla(wrapper, 'Apoderado').setValue(true);

    await registrar(wrapper);

    const enviado = vi.mocked(usuariosService.registrarPersona).mock
      .calls[0]![0] as PayloadRegistrarPersona;
    expect(enviado.estudiantesACargo).toBeUndefined();
  });

  it('CA-28: un estudiante a cargo incompleto bloquea el alta y muestra su problema', async () => {
    const wrapper = montar();
    await casilla(wrapper, 'Apoderado').setValue(true);
    wrapper.findComponent(VinculosPersona).vm.$emit('update:vinculos', [vinculoVacio('EXISTENTE')]);
    await flushPromises();

    await registrar(wrapper);

    expect(usuariosService.registrarPersona).not.toHaveBeenCalled();
    expect(wrapper.text()).toContain('Busque y elija al estudiante.');
  });

  it('CA-30: al desmarcar Apoderado se descartan los estudiantes a cargo ya cargados', async () => {
    const wrapper = montar();
    await casilla(wrapper, 'Apoderado').setValue(true);
    wrapper.findComponent(VinculosPersona).vm.$emit('update:vinculos', [elegido('est-7')]);
    await flushPromises();

    await casilla(wrapper, 'Apoderado').setValue(false);
    await casilla(wrapper, 'Apoderado').setValue(true);

    expect(wrapper.findComponent(VinculosPersona).props('vinculos')).toEqual([]);
  });
});

describe('RegistrarPersonaView · confirmación al salir', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    push.mockReset();
    guardas.length = 0;
    consulta.rol = undefined;
    vi.mocked(usuariosService.registrarPersona).mockReset();
    vi.mocked(usuariosService.registrarPersona).mockResolvedValue(REGISTRADA);
  });

  it('S1: con el formulario intacto deja salir sin preguntar', () => {
    montar();

    expect(guardas[0]!()).toBe(true);
  });

  it('S1: tras escribir un dato, salir pide confirmar', async () => {
    const wrapper = montar();
    await campo(wrapper, 'nombres').setValue('Ana');

    const salida = guardas[0]!() as Promise<boolean>;

    expect(useConfirmacionStore().solicitud?.opciones.titulo).toBe('¿Salir sin guardar?');
    useConfirmacionStore().responder(false);
    expect(await salida).toBe(false);
  });

  it('S1: marcar un rol también cuenta como datos ingresados', async () => {
    const wrapper = montar();
    await casilla(wrapper, 'Director').setValue(true);

    const salida = guardas[0]!() as Promise<boolean>;

    expect(useConfirmacionStore().solicitud).not.toBeNull();
    useConfirmacionStore().responder(true);
    expect(await salida).toBe(true);
  });

  it('S1: después de registrar ya no pregunta', async () => {
    const wrapper = montar();
    await casilla(wrapper, 'Administrador').setValue(true);

    await registrar(wrapper);

    expect(guardas[0]!()).toBe(true);
  });
});
