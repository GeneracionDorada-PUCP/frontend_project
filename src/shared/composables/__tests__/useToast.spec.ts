import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';

import { useNotificacionesStore } from '../../stores/useNotificacionesStore';
import { useToast } from '../useToast';

describe('useToast', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  it.each(['exito', 'info', 'advertencia', 'error'] as const)(
    'toast.%s agrega un aviso del tipo correspondiente',
    (tipo) => {
      const toast = useToast();

      toast[tipo]('Mensaje de prueba');

      const { cola } = useNotificacionesStore();
      expect(cola).toHaveLength(1);
      expect(cola[0]).toMatchObject({ tipo, mensaje: 'Mensaje de prueba' });
    },
  );

  it('permite cerrar un aviso por su id', () => {
    const toast = useToast();
    const id = toast.exito('Guardado');

    toast.cerrar(id);

    expect(useNotificacionesStore().cola).toHaveLength(0);
  });
});
