import { mount, type VueWrapper } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

import ModalFichaAdministrativo from '../components/ModalFichaAdministrativo.vue';
import type { FilaAdministrativo } from '../types/usuarios';

const FILA: FilaAdministrativo = {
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

  it('CA-23: sin fila no pinta la ficha', () => {
    expect(montar(null).text()).not.toContain('Datos personales y de contacto');
  });
});
