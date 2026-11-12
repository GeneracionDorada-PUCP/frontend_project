import { computed, onScopeDispose, ref, watch, type Ref } from 'vue';
import { useRouter } from 'vue-router';

import { useAuthStore } from '@/modules/auth/stores/authStore';
import { crearAlSesionInvalida } from '@/modules/auth/utils/crearAlSesionInvalida';
import {
  MAX_EXTENSIONES_SESION,
  leerSesionDeToken,
  segundosDeAviso,
} from '@/modules/auth/utils/sesionDeToken';

/** `extender`: se puede alargar la sesión; `limite`: ya se alargó y hay que iniciar sesión de nuevo. */
export type ModoSesionPorVencer = 'ninguno' | 'extender' | 'limite';

/** Hora actual en milisegundos, actualizada cada segundo hasta que termina el ámbito del componente. */
function useAhoraEnMs(): Ref<number> {
  // Se mira el reloj una vez por segundo: basta para una cuenta regresiva en minutos y segundos.
  const ahoraMs = ref(Date.now());
  const temporizador = setInterval(() => {
    ahoraMs.value = Date.now();
  }, 1000);
  onScopeDispose(() => clearInterval(temporizador));
  return ahoraMs;
}

/**
 * Vigila cuánto le queda al token de la sesión. Cuando entra en el tiempo de aviso (proporcional a la
 * duración del token) indica si se puede extender la sesión o si ya llegó al límite, y al vencer cierra
 * la sesión y vuelve al login con el aviso de sesión vencida.
 */
export function useSesionPorVencer() {
  const authStore = useAuthStore();
  const router = useRouter();

  const ahoraMs = useAhoraEnMs();

  const sesion = computed(() => leerSesionDeToken(authStore.token));

  /** Segundos que le quedan al token; null sin sesión. */
  const segundosRestantes = computed(() =>
    sesion.value ? Math.max(0, Math.ceil(sesion.value.expiraEn - ahoraMs.value / 1000)) : null,
  );

  const modo = computed<ModoSesionPorVencer>(() => {
    const datos = sesion.value;
    const restante = segundosRestantes.value;
    if (!datos || restante === null) {
      return 'ninguno';
    }
    if (restante > segundosDeAviso(datos.expiraEn - datos.emitidoEn)) {
      return 'ninguno';
    }
    return datos.extensiones >= MAX_EXTENSIONES_SESION ? 'limite' : 'extender';
  });

  // Si nadie respondió al aviso, el token vence: se cierra la sesión sin esperar a que el servidor dé 401.
  const alVencer = crearAlSesionInvalida(authStore, router);
  watch(segundosRestantes, (restante) => {
    if (restante === 0) {
      alVencer(authStore.token);
    }
  });

  return { modo, segundosRestantes };
}
