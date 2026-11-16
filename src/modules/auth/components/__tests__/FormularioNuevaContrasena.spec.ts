import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

import FormularioNuevaContrasena from '../FormularioNuevaContrasena.vue';

function montar(
  props: { textoBoton?: string; cargando?: boolean; deshabilitado?: boolean } = {},
  slots: Record<string, string> = {},
) {
  return mount(FormularioNuevaContrasena, {
    props: { textoBoton: 'Cambiar contraseña', ...props },
    slots,
  });
}

async function escribir(vista: ReturnType<typeof montar>, nueva: string, confirmacion: string) {
  const campos = vista.findAll('input[type="password"]');
  await campos[0]!.setValue(nueva);
  await campos[1]!.setValue(confirmacion);
}

describe('FormularioNuevaContrasena', () => {
  it('muestra los dos campos, la lista de requisitos y el botón con el texto indicado', () => {
    const vista = montar({ textoBoton: 'Activar Cuenta y Continuar' });

    expect(vista.findAll('input[type="password"]')).toHaveLength(2);
    expect(vista.text()).toContain('Nueva contraseña');
    expect(vista.text()).toContain('Confirmar nueva contraseña');
    expect(vista.text()).toContain('Requisitos de seguridad:');
    expect(vista.find('button[type="submit"]').text()).toBe('Activar Cuenta y Continuar');
  });

  it('mantiene el botón desactivado hasta que se cumplen los requisitos y la confirmación coincide', async () => {
    const vista = montar();
    const boton = vista.find('button[type="submit"]');

    expect(boton.attributes('disabled')).toBeDefined();
    await escribir(vista, 'Clave2026!', 'Otra2026!');
    expect(boton.attributes('disabled')).toBeDefined();
    await escribir(vista, 'Clave2026!', 'Clave2026!');
    expect(boton.attributes('disabled')).toBeUndefined();
  });

  it('marca como cumplidos los requisitos que ya se cumplen, en vivo', async () => {
    const vista = montar();

    await vista.findAll('input[type="password"]')[0]!.setValue('abc');
    expect(vista.findAll('.requisitos__item--cumplido')).toHaveLength(1);

    await vista.findAll('input[type="password"]')[0]!.setValue('Clave2026!');
    expect(vista.findAll('.requisitos__item--cumplido')).toHaveLength(5);
  });

  it('muestra «Las contraseñas coinciden» solo cuando ya se escribió la confirmación', async () => {
    const vista = montar();

    expect(vista.text()).not.toContain('Las contraseñas coinciden');
    await vista.findAll('input[type="password"]')[1]!.setValue('x');
    expect(vista.text()).toContain('Las contraseñas coinciden');
  });

  it('al enviar un formulario válido emite «enviar» con la contraseña tal como se escribió', async () => {
    const vista = montar();
    await escribir(vista, 'Clave2026! ', 'Clave2026! ');

    await vista.find('form').trigger('submit.prevent');

    expect(vista.emitted('enviar')).toEqual([['Clave2026! ']]);
  });

  it('no emite «enviar» mientras el formulario no sea válido', async () => {
    const vista = montar();
    await escribir(vista, 'corta', 'corta');

    await vista.find('form').trigger('submit.prevent');

    expect(vista.emitted('enviar')).toBeUndefined();
  });

  it('con «deshabilitado» bloquea los campos y el botón', async () => {
    const vista = montar({ deshabilitado: true });

    for (const campo of vista.findAll('input[type="password"]')) {
      expect(campo.attributes('disabled')).toBeDefined();
    }
    expect(vista.find('button[type="submit"]').attributes('disabled')).toBeDefined();
  });

  it('con «cargando» bloquea los campos', () => {
    const vista = montar({ cargando: true });

    for (const campo of vista.findAll('input[type="password"]')) {
      expect(campo.attributes('disabled')).toBeDefined();
    }
  });

  it('muestra el contenido de los espacios: avisos entre los requisitos y el botón, y acciones bajo el botón', () => {
    const vista = montar(
      {},
      { default: '<p class="aviso">Aviso de prueba</p>', acciones: '<a class="accion">Volver</a>' },
    );

    expect(vista.find('.aviso').exists()).toBe(true);
    expect(vista.find('.accion').exists()).toBe(true);
    const html = vista.html();
    expect(html.indexOf('Requisitos de seguridad:')).toBeLessThan(html.indexOf('Aviso de prueba'));
    expect(html.indexOf('Aviso de prueba')).toBeLessThan(html.indexOf('type="submit"'));
    expect(html.indexOf('type="submit"')).toBeLessThan(html.indexOf('Volver'));
  });
});
