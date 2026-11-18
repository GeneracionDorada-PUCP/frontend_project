import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useAuthStore } from '@/modules/auth/stores/authStore';
import BaseLoader from '@/shared/components/feedback/BaseLoader.vue';
import BaseSelect from '@/shared/components/forms/BaseSelect.vue';
import BasePaginacion from '@/shared/components/data/BasePaginacion.vue';

import ListaAdministrativos from '../components/ListaAdministrativos.vue';
import { useRolesStore } from '../stores/rolesStore';
import ModalFichaAdministrativo from '../components/ModalFichaAdministrativo.vue';
import ModalGestionarRoles from '../components/ModalGestionarRoles.vue';
import { useConfirmacionStore } from '@/shared/stores/useConfirmacionStore';

import { usuariosService } from '../services/usuariosService';
import type {
  FilaAdministrativo,
  ListaAdministrativos as Lista,
  RolNombre,
} from '../types/usuarios';

vi.mock('../services/usuariosService', () => ({
  usuariosService: {
    listarAdministrativos: vi.fn<(filtro?: unknown) => Promise<unknown>>(),
    obtenerBloqueo: vi.fn<(personaId: string) => Promise<unknown>>(),
    bloquearUsuario: vi.fn<(personaId: string) => Promise<unknown>>(),
  },
}));

// «Editar» navega a la pantalla de edición: se observa el destino sin instalar un router.
const irA = vi.hoisted(() => vi.fn<(destino: unknown) => Promise<void>>());
vi.mock('vue-router', async (importarOriginal) => ({
  ...(await importarOriginal<typeof import('vue-router')>()),
  useRouter: () => ({ push: irA }),
}));

const CUENTA_SESION = 'cuenta-2';

function fila(n: number, roles: RolNombre[], sobrescribir: Partial<FilaAdministrativo> = {}) {
  return {
    personaId: `per-${n}`,
    cuentaId: `cuenta-${n}`,
    nombres: `Nombre${n}`,
    apellidoPaterno: 'Prueba',
    apellidoMaterno: null,
    dni: `4000000${n}`,
    correoAcceso: `usuario${n}@colegio.edu.pe`,
    estadoCuenta: 'ACTIVA',
    estado: 'ACTIVO',
    roles,
    fechaNacimiento: '1985-05-12',
    genero: 'Femenino',
    telefono: null,
    direccion: null,
    ...sobrescribir,
  } satisfies FilaAdministrativo;
}

function lista(items: FilaAdministrativo[], directores = 1, administradores = 2): Lista {
  return { items, resumen: { directores, administradores } };
}

const TRES_FILAS = [
  fila(1, ['Director', 'Docente']),
  fila(2, ['Administrador']),
  fila(3, ['Administrador'], { estadoCuenta: 'PENDIENTE', estado: 'PENDIENTE' }),
];

/** La lista la carga la pantalla que contiene este componente: aquí se deja ya en el almacén, como ella. */
async function montar(datos: Lista = lista(TRES_FILAS)): Promise<VueWrapper> {
  vi.mocked(usuariosService.listarAdministrativos).mockResolvedValue(datos);
  await useRolesStore().cargarAdministrativos();
  vi.mocked(usuariosService.listarAdministrativos).mockClear();
  const wrapper = mount(ListaAdministrativos, {
    global: {
      stubs: {
        teleport: true,
        ModalGestionarRoles: true,
      },
    },
  });
  await flushPromises();
  return wrapper;
}

function filasDeTabla(wrapper: VueWrapper): ReturnType<VueWrapper['findAll']> {
  return wrapper.findAll('tbody tr');
}

function boton(wrapper: VueWrapper, texto: string): ReturnType<VueWrapper['find']> {
  return wrapper.findAll('button').find((b) => b.text().includes(texto))!;
}

async function abrirFicha(wrapper: VueWrapper, indiceFila: number): Promise<void> {
  await filasDeTabla(wrapper)[indiceFila]!.findAll('button')[0]!.trigger('click');
}

describe('ListaAdministrativos', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.mocked(usuariosService.listarAdministrativos).mockReset();
    irA.mockReset();
    useAuthStore().usuario = {
      id: CUENTA_SESION,
      nombres: 'Otro',
      apellidoPaterno: 'Nombre',
      apellidoMaterno: null,
      correo: 'otro@colegio.edu.pe',
      roles: ['Administrador'],
    };
  });

  it('CA-12: muestra el cargador mientras la pantalla carga la lista y no la pide por su cuenta', async () => {
    const wrapper = mount(ListaAdministrativos, {
      props: { cargando: true },
      global: { stubs: { teleport: true } },
    });
    await flushPromises();
    expect(wrapper.findComponent(BaseLoader).exists()).toBe(true);
    expect(usuariosService.listarAdministrativos).not.toHaveBeenCalled();

    vi.mocked(usuariosService.listarAdministrativos).mockResolvedValue(lista(TRES_FILAS));
    await useRolesStore().cargarAdministrativos();
    await wrapper.setProps({ cargando: false });

    expect(wrapper.findComponent(BaseLoader).exists()).toBe(false);
    expect(filasDeTabla(wrapper)).toHaveLength(3);
  });

  it('CA-72: si la lista ya está en memoria, abrir la pestaña no la vuelve a pedir ni muestra el cargador', async () => {
    const pinia = createPinia();
    setActivePinia(pinia);
    vi.mocked(usuariosService.listarAdministrativos).mockResolvedValue(lista(TRES_FILAS));
    await useRolesStore().cargarAdministrativos();
    vi.mocked(usuariosService.listarAdministrativos).mockClear();

    const wrapper = mount(ListaAdministrativos, {
      global: { plugins: [pinia], stubs: { teleport: true } },
    });
    await flushPromises();

    expect(usuariosService.listarAdministrativos).not.toHaveBeenCalled();
    expect(wrapper.findComponent(BaseLoader).exists()).toBe(false);
    expect(filasDeTabla(wrapper)).toHaveLength(3);
  });

  it('CA-16: un docente que es Director aparece con las dos pastillas, su DNI, su correo y su cuenta', async () => {
    const wrapper = await montar();

    const primera = filasDeTabla(wrapper)[0]!;
    expect(primera.text()).toContain('Nombre1 Prueba');
    expect(primera.text()).toContain('DNI 40000001');
    expect(primera.text()).toContain('usuario1@colegio.edu.pe');
    expect(primera.findAll('.pastilla-rol').map((p) => p.text())).toEqual(['Director', 'Docente']);
    expect(primera.text()).toContain('Activo');
    expect(filasDeTabla(wrapper)[2]!.text()).toContain('Pendiente');
  });

  it('CA-12: la búsqueda filtra por nombre, DNI o correo', async () => {
    const wrapper = await montar();
    const buscador = wrapper.find('input[type="search"]');

    await buscador.setValue('nombre2');
    expect(filasDeTabla(wrapper)).toHaveLength(1);

    await buscador.setValue('40000003');
    expect(filasDeTabla(wrapper)[0]!.text()).toContain('Nombre3');

    await buscador.setValue('usuario1@');
    expect(filasDeTabla(wrapper)[0]!.text()).toContain('Nombre1');

    await buscador.setValue('no existe');
    expect(wrapper.text()).toContain('No se encontró personal administrativo');
  });

  it('CA-23: la tarjeta «Filtros comunes» trae la búsqueda, el estado de la cuenta y «Actualizar», sin filtro de rol', async () => {
    const wrapper = await montar();

    const tarjeta = wrapper.get('[aria-labelledby="filtros-comunes-titulo"]');
    expect(tarjeta.text()).toContain('Filtros comunes');
    expect(tarjeta.text()).toContain('Buscar por nombre, apellido o DNI');
    expect(tarjeta.text()).toContain('Estado');
    expect(tarjeta.text()).toContain('Actualizar');
    expect(wrapper.findAllComponents(BaseSelect)).toHaveLength(1);
    expect(tarjeta.text()).not.toContain('Rol');
  });

  it('CA-68: la columna se llama «Estado», como en las demás tablas de personas', async () => {
    const wrapper = await montar();

    expect(wrapper.findAll('thead th').map((th) => th.text())).toContain('Estado');
    expect(wrapper.findAll('thead th').map((th) => th.text())).not.toContain('Cuenta');
  });

  it('CA-68: el filtro «Estado» ofrece las mismas opciones que Docentes y Apoderados y suma Inactivos', async () => {
    const wrapper = await montar();

    const opciones = wrapper.getComponent(BaseSelect).props('opciones') as { etiqueta: string }[];

    expect(opciones.map((o) => o.etiqueta)).toEqual([
      'Todos',
      'Activos',
      'Pendientes',
      'Bloqueados',
      'Inactivos',
    ]);
  });

  it('CA-23: el filtro «Estado» deja solo las cuentas en ese estado', async () => {
    const wrapper = await montar(
      lista([
        ...TRES_FILAS,
        fila(4, ['Administrador'], { estadoCuenta: 'BLOQUEADA', estado: 'BLOQUEADO' }),
      ]),
    );

    await wrapper.getComponent(BaseSelect).setValue('pendientes');
    expect(filasDeTabla(wrapper)).toHaveLength(1);
    expect(filasDeTabla(wrapper)[0]!.text()).toContain('Nombre3');

    await wrapper.getComponent(BaseSelect).setValue('bloqueados');
    expect(filasDeTabla(wrapper)[0]!.text()).toContain('Nombre4');

    await wrapper.getComponent(BaseSelect).setValue('inactivos');
    expect(wrapper.text()).toContain('No se encontró personal administrativo');

    await wrapper.getComponent(BaseSelect).setValue('todos');
    expect(filasDeTabla(wrapper)).toHaveLength(4);
  });

  it('CA-23: «Actualizar» pide a la pantalla que vuelva a cargar, sin pedir la lista por su cuenta', async () => {
    const wrapper = await montar();

    await boton(wrapper, 'Actualizar').trigger('click');
    await flushPromises();

    expect(wrapper.emitted('actualizar')).toHaveLength(1);
    expect(usuariosService.listarAdministrativos).not.toHaveBeenCalled();
  });

  it('CA-12: pagina de a 10 filas y el total que informa es el de todas las filas', async () => {
    const muchas = Array.from({ length: 12 }, (_, i) => fila(i + 1, ['Administrador']));
    const wrapper = await montar(lista(muchas, 1, 12));

    expect(filasDeTabla(wrapper)).toHaveLength(10);
    expect(wrapper.getComponent(BasePaginacion).props('total')).toBe(12);

    wrapper.getComponent(BasePaginacion).vm.$emit('update:pagina', 2);
    await flushPromises();
    expect(filasDeTabla(wrapper)).toHaveLength(2);
  });

  it('CA-12: la fila de la cuenta de la sesión lleva «Usted», aunque otra persona se llame igual', async () => {
    const wrapper = await montar(
      lista([
        fila(1, ['Administrador'], { nombres: 'Carlos', apellidoPaterno: 'Medina' }),
        fila(2, ['Administrador'], { nombres: 'Carlos', apellidoPaterno: 'Medina' }),
      ]),
    );

    expect(filasDeTabla(wrapper)[0]!.text()).not.toContain('Usted');
    expect(filasDeTabla(wrapper)[1]!.text()).toContain('Usted');
  });

  it('CA-12: el aviso informa cuántos Directores y Administradores hay y es informativo si hay un Director', async () => {
    const wrapper = await montar(lista(TRES_FILAS, 1, 2));

    const aviso = wrapper.find('[data-testid="aviso-director"]');
    expect(aviso.text()).toContain(
      'Debe haber siempre un Director activo y solo uno. Hoy hay 1 Director y 2 Administradores.',
    );
    expect(aviso.classes()).toContain('base-alerta--info');
  });

  it('CA-12: el aviso pasa a advertencia si no hay Director o si hay más de uno', async () => {
    const sinDirector = await montar(lista([fila(2, ['Administrador'])], 0, 1));
    const aviso = sinDirector.find('[data-testid="aviso-director"]');
    expect(aviso.classes()).toContain('base-alerta--advertencia');
    expect(aviso.text()).toContain('Hoy hay 0 Directores y 1 Administrador.');

    const varios = await montar(lista(TRES_FILAS, 2, 2));
    expect(varios.find('[data-testid="aviso-director"]').classes()).toContain(
      'base-alerta--advertencia',
    );
  });

  it('CA-12: si la lista falla muestra el mensaje de error', async () => {
    vi.mocked(usuariosService.listarAdministrativos).mockRejectedValue(new Error('sin conexión'));
    await useRolesStore().cargarAdministrativos();
    const wrapper = mount(ListaAdministrativos, { global: { stubs: { teleport: true } } });
    await flushPromises();

    expect(wrapper.find('[data-testid="error-lista"]').exists()).toBe(true);
  });

  it('CA-12: si la carga falla no muestra el estado vacío y «Reintentar» pide cargar de nuevo', async () => {
    vi.mocked(usuariosService.listarAdministrativos).mockRejectedValueOnce(new Error('sin conexión'));
    await useRolesStore().cargarAdministrativos();
    const wrapper = mount(ListaAdministrativos, { global: { stubs: { teleport: true } } });
    await flushPromises();

    expect(wrapper.text()).not.toContain('Aún no hay personal administrativo registrado.');
    expect(wrapper.find('.base-estado-vacio').exists()).toBe(false);

    await wrapper.find('[data-testid="error-lista"]').find('button').trigger('click');

    expect(wrapper.emitted('actualizar')).toHaveLength(1);
  });

  it('CA-61: la fila trae «Ver Ficha» y el menú de más acciones, y «Ver Ficha» abre la ficha de esa persona', async () => {
    const wrapper = await montar();

    const botones = filasDeTabla(wrapper)[1]!.findAll('button');
    expect(botones.map((b) => b.text() || b.attributes('aria-label'))).toEqual([
      'Ver Ficha',
      'Más acciones de Nombre2 Prueba',
    ]);
    expect(wrapper.getComponent(ModalFichaAdministrativo).props('abierto')).toBe(false);

    await botones[0]!.trigger('click');

    const ficha = wrapper.getComponent(ModalFichaAdministrativo);
    expect(ficha.props('abierto')).toBe(true);
    expect(ficha.text()).toContain('Nombre2 Prueba');
    expect(ficha.text()).toContain('1985-05-12');
    expect(ficha.text()).toContain('usuario2@colegio.edu.pe');
    expect(ficha.props('esUsted')).toBe(true);
  });

  it('CA-23: la ficha de otra persona no lleva «Usted»', async () => {
    const wrapper = await montar();

    await abrirFicha(wrapper, 0);

    expect(wrapper.getComponent(ModalFichaAdministrativo).props('esUsted')).toBe(false);
  });

  it('CA-23: «Gestionar roles» de la ficha cierra la ficha y abre la ventana de esa persona, y al guardar recarga la lista', async () => {
    const wrapper = await montar();
    await abrirFicha(wrapper, 1);

    await boton(wrapper, 'Gestionar roles').trigger('click');
    const ventana = wrapper.getComponent(ModalGestionarRoles);
    expect(ventana.props('abierto')).toBe(true);
    expect(ventana.props('personaId')).toBe('per-2');
    expect(wrapper.getComponent(ModalFichaAdministrativo).props('abierto')).toBe(false);

    vi.mocked(usuariosService.listarAdministrativos).mockResolvedValue(
      lista([fila(1, ['Director']), fila(2, ['Administrador', 'Docente'])]),
    );
    ventana.vm.$emit('guardado', []);
    await flushPromises();

    expect(usuariosService.listarAdministrativos).toHaveBeenCalledTimes(1);
    expect(filasDeTabla(wrapper)).toHaveLength(2);
    expect(filasDeTabla(wrapper)[1]!.text()).toContain('Docente');
    expect(wrapper.getComponent(ModalFichaAdministrativo).props('abierto')).toBe(false);
  });

  it('CA-19b: al guardar roles avisa a la pantalla para que actualice las otras listas', async () => {
    const wrapper = await montar();
    await abrirFicha(wrapper, 1);
    await boton(wrapper, 'Gestionar roles').trigger('click');
    expect(wrapper.emitted('rolesGuardados')).toBeUndefined();

    wrapper.getComponent(ModalGestionarRoles).vm.$emit('guardado', []);
    await flushPromises();

    expect(wrapper.emitted('rolesGuardados')).toHaveLength(1);
  });

  it('CA-12: tras editar roles avisa del Director solo si ese cambio tocó el rol de Director', async () => {
    const wrapper = await montar();

    // Marta (Director) pierde el rol de Director: la operación involucró al Director.
    await abrirFicha(wrapper, 0);
    await boton(wrapper, 'Gestionar roles').trigger('click');
    vi.mocked(usuariosService.listarAdministrativos).mockResolvedValue(
      lista([fila(1, ['Docente', 'Administrador']), fila(2, ['Administrador'])], 0, 2),
    );
    wrapper.getComponent(ModalGestionarRoles).vm.$emit('guardado', ['SIN_DIRECTOR']);
    await flushPromises();
    expect(wrapper.find('[data-testid="advertencias-roles"]').text()).toContain(
      'El colegio no tiene un Director activo.',
    );

    // Otra persona cambia solo su rol de Administrador: el aviso del servidor no se muestra.
    await abrirFicha(wrapper, 1);
    await boton(wrapper, 'Gestionar roles').trigger('click');
    wrapper.getComponent(ModalGestionarRoles).vm.$emit('guardado', ['SIN_DIRECTOR']);
    await flushPromises();
    expect(wrapper.find('[data-testid="advertencias-roles"]').exists()).toBe(false);
  });

  it('CA-23: si una recarga ya no trae a la persona de la ficha, cierra la ficha', async () => {
    const wrapper = await montar();
    await abrirFicha(wrapper, 1);

    vi.mocked(usuariosService.listarAdministrativos).mockResolvedValue(
      lista([fila(1, ['Director'])]),
    );
    await useRolesStore().cargarAdministrativos();
    await flushPromises();

    expect(wrapper.getComponent(ModalFichaAdministrativo).props('abierto')).toBe(false);
  });

  it('CA-23: ya no ofrece «Asignar rol administrativo» ni «Registrar personal administrativo»', async () => {
    const wrapper = await montar();

    expect(wrapper.text()).not.toContain('Asignar rol administrativo');
    expect(wrapper.text()).not.toContain('Registrar personal administrativo');
  });

  it('CA-23: «Editar» de la ficha lleva a la pantalla de edición de esa persona', async () => {
    const wrapper = await montar();
    await abrirFicha(wrapper, 1);

    await boton(wrapper, 'Editar').trigger('click');

    expect(irA).toHaveBeenCalledWith({
      name: 'admin-personal-administrativo-editar',
      params: { tipo: 'administrativo', id: 'per-2' },
    });
  });

  describe('menú de más acciones (TR-H18)', () => {
    async function abrirMenu(wrapper: VueWrapper, indiceFila: number): Promise<void> {
      await filasDeTabla(wrapper)[indiceFila]!.get('button[aria-haspopup="menu"]').trigger('click');
      await flushPromises();
    }

    function opcion(wrapper: VueWrapper, texto: string): ReturnType<VueWrapper['find']> {
      return wrapper.findAll('[role="menuitem"]').find((o) => o.text().includes(texto))!;
    }

    beforeEach(() => {
      vi.mocked(usuariosService.obtenerBloqueo).mockReset().mockResolvedValue({
        tieneCuenta: true,
        estadoCuenta: 'ACTIVA',
        accion: 'BLOQUEAR',
        permitido: true,
        motivo: null,
        avisaSinDirector: false,
      });
    });

    it('CA-61: el menú de una fila ofrece Editar datos, Gestionar roles y Bloquear usuario', async () => {
      const wrapper = await montar();

      await abrirMenu(wrapper, 0);

      expect(wrapper.findAll('[role="menuitem"]').map((o) => o.text())).toEqual([
        'Editar datos',
        'Gestionar roles',
        'Bloquear usuario',
      ]);
      expect(usuariosService.obtenerBloqueo).toHaveBeenCalledWith('per-1');
    });

    it('«Editar datos» del menú lleva a la edición de la persona de esa fila sin abrir la ficha', async () => {
      const wrapper = await montar();
      await abrirMenu(wrapper, 2);

      await opcion(wrapper, 'Editar datos').trigger('click');

      expect(irA).toHaveBeenCalledWith({
        name: 'admin-personal-administrativo-editar',
        params: { tipo: 'administrativo', id: 'per-3' },
      });
      expect(wrapper.getComponent(ModalFichaAdministrativo).props('abierto')).toBe(false);
    });

    it('«Gestionar roles» del menú abre la ventana de roles de la persona de esa fila', async () => {
      const wrapper = await montar();
      await abrirMenu(wrapper, 1);

      await opcion(wrapper, 'Gestionar roles').trigger('click');

      const ventana = wrapper.getComponent(ModalGestionarRoles);
      expect(ventana.props('abierto')).toBe(true);
      expect(ventana.props('personaId')).toBe('per-2');
    });

    it('CA-69: tras bloquear desde el menú la lista se vuelve a pedir', async () => {
      vi.mocked(usuariosService.bloquearUsuario).mockResolvedValue({
        estadoCuenta: 'BLOQUEADA',
        advertencias: [],
      });
      const wrapper = await montar();
      vi.spyOn(useConfirmacionStore(), 'pedir').mockResolvedValue(true);
      await abrirMenu(wrapper, 0);

      await opcion(wrapper, 'Bloquear usuario').trigger('click');
      await flushPromises();

      expect(usuariosService.bloquearUsuario).toHaveBeenCalledWith('per-1');
      expect(usuariosService.listarAdministrativos).toHaveBeenCalledTimes(1);
    });

    it('CA-68: una cuenta bloqueada se muestra con la pastilla «Bloqueado»', async () => {
      const wrapper = await montar(
        lista([fila(1, ['Administrador'], { estadoCuenta: 'BLOQUEADA', estado: 'BLOQUEADO' })]),
      );

      expect(filasDeTabla(wrapper)[0]!.text()).toContain('Bloqueado');
    });
  });
});
