import { onBeforeUnmount, onMounted, type Ref } from 'vue';
import { onBeforeRouteLeave } from 'vue-router';

import { useConfirmar } from '@/shared/composables/useConfirmar';

/**
 * Pide confirmación antes de abandonar una pantalla con datos sin guardar: al salir por cualquier
 * ruta (enlace, botón o menú) muestra «¿Salir sin guardar?», y al cerrar la pestaña deja que el
 * navegador pregunte por su cuenta. Sin datos ingresados no pregunta nada.
 */
export function useConfirmarSalida(hayCambios: Readonly<Ref<boolean>>): void {
  const confirmar = useConfirmar();

  onBeforeRouteLeave(() => {
    if (!hayCambios.value) {
      return true;
    }
    return confirmar({
      titulo: '¿Salir sin guardar?',
      mensaje:
        'Ha ingresado datos que todavía no se guardaron. Si sale ahora, se perderán y tendrá que ingresarlos de nuevo.',
      textoConfirmar: 'Salir sin guardar',
      textoCancelar: 'Seguir editando',
      peligro: true,
    });
  });

  function avisarAlCerrarPestana(evento: BeforeUnloadEvent): void {
    if (hayCambios.value) {
      evento.preventDefault();
    }
  }

  onMounted(() => window.addEventListener('beforeunload', avisarAlCerrarPestana));
  onBeforeUnmount(() => window.removeEventListener('beforeunload', avisarAlCerrarPestana));
}
