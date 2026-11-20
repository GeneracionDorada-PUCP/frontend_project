import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useConfirmacionStore } from '@/shared/stores/useConfirmacionStore';

import ModalFichaAdministrativo from '../components/ModalFichaAdministrativo.vue';
import { usuariosService } from '../services/usuariosService';
import type { FilaAdministrativo, VistaBloqueo } from '../types/usuarios';

vi.mock('../services/usuariosService', () => ({
  usuariosService: {
    obtenerBloqueo: vi.fn<(personaId: string) => Promise<unknown>>(),
    bloquearUsuario: vi.fn<(personaId: string) => Promise<unknown>>(),
  },
}));

const VISTA_BLOQUEO: VistaBloqueo = {
  tieneCuenta: true,
  estadoCuenta: 'ACTIVA',
  accion: 'BLOQUEAR',
  permitido: true,
  motivo: null,
  avisaSinDirector: false,
};

const FILA: FilaAdministrativo = {
  personaId: 'per-3',
  cuentaId: 'cuenta-3',
  nombres: 'Lucía',
  apellidoPaterno: 'Paredes',
  apellidoMaterno: 'Vega',
  dni: '70234561',
  correoAcceso: 'lparedes@colegio.edu.pe',
  estadoCuenta: 'PENDIENTE',
  estado: 'PENDIENTE',
  roles: ['Administrador'],
  fechaNacimiento: '1988-03-14',
  genero: 'Femenino',
  telefono: '987123456',
  direccion: null,
};

function montar(
  fila: FilaAdministrativo | null = FILA,
  extra: { esUsted?: boolean } = {},
): VueWrapper {
  return mount(ModalFichaAdministrativo, {
    props: { abierto: true, fila, ...extra },
    global: { stubs: { teleport: true } },
  });
}

function boton(wrapper: VueWrapper, texto: string): ReturnType<VueWrapper['find']> {
  return wrapper.findAll('button').find((b) => b.text().includes(texto))!;
}

describe('ModalFichaAdministrativo', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.mocked(usuariosService.obtenerBloqueo).mockReset().mockResolvedValue(VISTA_BLOQUEO);
    vi.mocked(usuariosService.bloquearUsuario).mockReset();
  });

  it('CA-23: muestra el nombre, el aviso de que no tiene perfil y los datos personales y de contacto', () => {
    const wrapper = montar();

    const texto = wrapper.text();
    expect(texto).toContain('Ficha y Resumen');
    expect(texto).toContain('Lucía Paredes Vega');
    expect(texto).toContain('Sin perfil de docente, estudiante ni apoderado');
    expect(texto).toContain('Datos personales y de contacto');
    expect(texto).toContain('70234561');
    expect(texto).toContain('1988-03-14');
    expect(texto).toContain('Femenino');
    expect(texto).toContain('987123456');
    expect(texto).toContain('No registrada');
  });

  it('CA-23: una persona que también es Docente o Apoderado no lleva el aviso de «sin perfil»', () => {
    const wrapper = montar({ ...FILA, roles: ['Director', 'Docente', 'Apoderado'] });

    expect(wrapper.text()).not.toContain('Sin perfil');
    expect(wrapper.text()).toContain('Perfil de docente y de apoderado');
  });

  it('CA-23: el bloque «Roles y acceso» trae las pastillas, el correo de acceso y el estado de la cuenta', () => {
    const wrapper = montar({ ...FILA, roles: ['Director', 'Docente'] });

    const bloque = wrapper.get('[data-testid="bloque-roles"]');
    expect(bloque.text()).toContain('Roles y acceso');
    expect(bloque.findAll('.pastilla-rol').map((p) => p.text())).toEqual(['Director', 'Docente']);
    expect(bloque.text()).toContain('lparedes@colegio.edu.pe');
    expect(bloque.text()).toContain('Pendiente');
  });

  it('CA-23: la ficha de la persona de la sesión lleva la etiqueta «Usted» y las demás no', () => {
    expect(montar(FILA, { esUsted: true }).text()).toContain('Usted');
    expect(montar().text()).not.toContain('Usted');
  });

  it('CA-23: «Gestionar roles» y «Editar» piden esa gestión con la persona de la ficha', async () => {
    const wrapper = montar();

    await boton(wrapper, 'Gestionar roles').trigger('click');
    await boton(wrapper, 'Editar').trigger('click');

    expect(wrapper.emitted('gestionarRoles')).toEqual([['per-3']]);
    expect(wrapper.emitted('editar')).toEqual([[FILA]]);
    expect(wrapper.emitted('update:abierto')).toBeUndefined();
  });

  it('CA-23: «Cerrar» cierra la ficha', async () => {
    const wrapper = montar();

    await boton(wrapper, 'Cerrar').trigger('click');

    expect(wrapper.emitted('update:abierto')).toEqual([[false]]);
  });

  it('CA-64: el pie trae «Bloquear usuario» a la izquierda de «Editar» y «Cerrar»', async () => {
    const wrapper = montar();
    await flushPromises();

    expect(usuariosService.obtenerBloqueo).toHaveBeenCalledWith('per-3');
    expect(
      wrapper
        .get('footer')
        .findAll('button')
        .map((b) => b.text()),
    ).toEqual(['Bloquear usuario', 'Editar', 'Cerrar']);
  });

  it('CA-64: con la cuenta bloqueada el pie ofrece «Desbloquear usuario»', async () => {
    vi.mocked(usuariosService.obtenerBloqueo).mockResolvedValue({
      ...VISTA_BLOQUEO,
      accion: 'DESBLOQUEAR',
      estadoCuenta: 'BLOQUEADA',
    });
    const wrapper = montar({ ...FILA, estadoCuenta: 'BLOQUEADA' });
    await flushPromises();

    expect(boton(wrapper, 'Desbloquear usuario')).toBeDefined();
  });

  it('CA-68: una cuenta bloqueada se muestra en rojo en «Roles y acceso»', () => {
    const wrapper = montar({ ...FILA, estadoCuenta: 'BLOQUEADA' });

    const estado = wrapper.get('[data-testid="estado-cuenta"]');
    expect(estado.text()).toBe('Bloqueada');
    expect(estado.classes()).toContain('dato__valor--bloqueada');
    expect(montar().get('[data-testid="estado-cuenta"]').classes()).not.toContain(
      'dato__valor--bloqueada',
    );
  });

  it('CA-69: al bloquear desde la ficha avisa con bloqueoCambiado para que la lista se actualice', async () => {
    vi.spyOn(useConfirmacionStore(), 'pedir').mockResolvedValue(true);
    vi.mocked(usuariosService.bloquearUsuario).mockResolvedValue({
      estadoCuenta: 'BLOQUEADA',
      advertencias: [],
    });
    const wrapper = montar();
    await flushPromises();

    await boton(wrapper, 'Bloquear usuario').trigger('click');
    await flushPromises();

    expect(usuariosService.bloquearUsuario).toHaveBeenCalledWith('per-3');
    expect(wrapper.emitted('bloqueoCambiado')).toHaveLength(1);
  });

  it('CA-23: sin fila no pinta la ficha', () => {
    expect(montar(null).text()).not.toContain('Datos personales y de contacto');
  });
});
