<script setup lang="ts">
/**
 * @author Equipo Administración
 * @date 2026-11-27
 * @description Campo de fecha en formato día / mes / año. Las tres casillas y las barras se ven
 * siempre, así la persona sabe dónde escribir antes de empezar. Avanza solo a la siguiente casilla,
 * acepta pegar una fecha completa (DD/MM/AAAA o AAAA-MM-DD) y ofrece un calendario.
 * Es el mismo campo para el registro de estudiantes y de personas.
 */
import { computed, ref, useId, watch } from 'vue';
import { Calendar } from '@lucide/vue';

import BaseCampo from '@/shared/components/forms/BaseCampo.vue';

interface Props {
  id?: string;
  etiqueta?: string;
  obligatorio?: boolean;
  ayuda?: string;
  error?: string;
  deshabilitado?: boolean;
  /** Fecha máxima permitida en formato AAAA-MM-DD. */
  maximo?: string;
  /** Fecha mínima permitida en formato AAAA-MM-DD. */
  minimo?: string;
}

defineOptions({ inheritAttrs: false });

const props = withDefaults(defineProps<Props>(), {
  id: undefined,
  etiqueta: undefined,
  obligatorio: false,
  ayuda: undefined,
  error: undefined,
  deshabilitado: false,
  maximo: undefined,
  minimo: undefined,
});

/** Fecha en formato AAAA-MM-DD (el que usan el backend y las validaciones); vacía si está incompleta. */
const valor = defineModel<string>({ default: '' });

const idGenerado = useId();
const idControl = computed(() => props.id ?? idGenerado);

const dia = ref('');
const mes = ref('');
const anio = ref('');
const refDia = ref<HTMLInputElement | null>(null);
const refMes = ref<HTMLInputElement | null>(null);
const refAnio = ref<HTMLInputElement | null>(null);
const inputNativoRef = ref<HTMLInputElement | null>(null);

const ANIO_MINIMO = 1900;

/** Fecha ISO si las tres casillas forman una fecha real; si no, cadena vacía. */
function componer(): string {
  if (!dia.value || !mes.value || anio.value.length !== 4) {
    return '';
  }
  const d = Number(dia.value);
  const m = Number(mes.value);
  const a = Number(anio.value);
  if (a < ANIO_MINIMO || m < 1 || m > 12 || d < 1) {
    return '';
  }
  const fecha = new Date(Date.UTC(a, m - 1, d));
  if (fecha.getUTCMonth() !== m - 1 || fecha.getUTCDate() !== d) {
    return '';
  }
  return `${anio.value}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

function emitir(): void {
  const iso = componer();
  if (iso !== valor.value) {
    valor.value = iso;
  }
}

/** Reparte una fecha completa en las tres casillas. Devuelve si la reconoció. */
function repartir(texto: string): boolean {
  const limpio = texto.trim();
  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(limpio);
  const dmy = /^(\d{1,2})[/.\-\s]+(\d{1,2})[/.\-\s]+(\d{4})$/.exec(limpio);
  const digitos = /^(\d{2})(\d{2})(\d{4})$/.exec(limpio);
  const coincidencia = iso ?? dmy ?? digitos;
  if (!coincidencia) {
    return false;
  }
  // El ISO viene como año-mes-día; los demás, como día-mes-año
  const [d, m, a] = iso
    ? [coincidencia[3], coincidencia[2], coincidencia[1]]
    : [coincidencia[1], coincidencia[2], coincidencia[3]];
  dia.value = (d ?? '').padStart(2, '0');
  mes.value = (m ?? '').padStart(2, '0');
  anio.value = a ?? '';
  emitir();
  return true;
}

watch(
  valor,
  (iso) => {
    if (iso === componer()) {
      return;
    }
    if (iso) {
      repartir(iso);
    } else {
      dia.value = '';
      mes.value = '';
      anio.value = '';
    }
  },
  { immediate: true },
);

function enfocar(input: HTMLInputElement | null): void {
  input?.focus();
  input?.select();
}

/**
 * Procesa lo escrito en una casilla: acepta solo dígitos, reconoce una fecha pegada completa y
 * pasa a la siguiente casilla cuando la actual ya no admite más dígitos.
 */
function alEscribir(
  evento: Event,
  casilla: typeof dia,
  largo: number,
  completa: (texto: string) => boolean,
  siguiente: HTMLInputElement | null,
): void {
  const input = evento.target as HTMLInputElement;
  const texto = input.value;
  if (texto.length > largo && repartir(texto)) {
    input.value = casilla.value;
    enfocar(refAnio.value);
    return;
  }
  const digitos = texto.replace(/\D/g, '').slice(0, largo);
  // Escribir una barra o un punto termina la casilla (por ejemplo, «5/» pasa al mes)
  const separador = digitos.length > 0 && /[/.\-\s]$/.test(texto);
  casilla.value = separador ? digitos.padStart(largo, '0') : digitos;
  input.value = casilla.value;
  emitir();
  if (siguiente && (separador || completa(casilla.value))) {
    enfocar(siguiente);
  }
}

const diaCompleto = (texto: string): boolean =>
  texto.length === 2 || (texto.length === 1 && Number(texto) > 3);
const mesCompleto = (texto: string): boolean =>
  texto.length === 2 || (texto.length === 1 && Number(texto) > 1);

function alEscribirDia(evento: Event): void {
  alEscribir(evento, dia, 2, diaCompleto, refMes.value);
}

function alEscribirMes(evento: Event): void {
  alEscribir(evento, mes, 2, mesCompleto, refAnio.value);
}

function alEscribirAnio(evento: Event): void {
  alEscribir(evento, anio, 4, () => false, null);
}

type NombreCasilla = 'dia' | 'mes' | 'anio';
const casillas = { dia, mes, anio };

/** Al salir de una casilla con un solo dígito se completa con cero (5 → 05). */
function completarConCero(nombre: NombreCasilla): void {
  const casilla = casillas[nombre];
  if (casilla.value.length === 1 && casilla.value !== '0') {
    casilla.value = casilla.value.padStart(2, '0');
    emitir();
  }
}

/** Borrar en una casilla vacía vuelve a la anterior. */
function alBorrar(
  evento: KeyboardEvent,
  nombre: NombreCasilla,
  anterior: HTMLInputElement | null,
): void {
  if (evento.key === 'Backspace' && casillas[nombre].value === '' && anterior) {
    evento.preventDefault();
    anterior.focus();
  }
}

/** Un clic en el recuadro (fuera de las casillas) lleva a la primera casilla sin completar. */
function alPulsarRecuadro(evento: MouseEvent): void {
  if (props.deshabilitado || (evento.target as HTMLElement).tagName === 'INPUT') {
    return;
  }
  const pendiente = !dia.value ? refDia.value : !mes.value ? refMes.value : refAnio.value;
  pendiente?.focus();
}

function handleCambioNativo(evento: Event): void {
  repartir((evento.target as HTMLInputElement).value);
}

function abrirCalendario(): void {
  if (props.deshabilitado || !inputNativoRef.value) {
    return;
  }
  if (typeof inputNativoRef.value.showPicker === 'function') {
    inputNativoRef.value.showPicker();
  } else {
    inputNativoRef.value.focus();
    inputNativoRef.value.click();
  }
}

const describidoPor = computed(() =>
  props.error ? `${idControl.value}-error` : props.ayuda ? `${idControl.value}-ayuda` : undefined,
);
</script>

<template>
  <BaseCampo
    :id-control="idControl"
    :etiqueta="etiqueta"
    :obligatorio="obligatorio"
    :ayuda="ayuda"
    :error="error"
  >
    <div
      class="campo-fecha"
      :class="{
        'campo-fecha--error': error,
        'campo-fecha--deshabilitado': deshabilitado,
      }"
      role="group"
      :aria-label="etiqueta ? `${etiqueta} (día, mes y año)` : 'Fecha (día, mes y año)'"
      @click="alPulsarRecuadro"
    >
      <input
        v-bind="$attrs"
        :id="idControl"
        ref="refDia"
        :value="dia"
        type="text"
        inputmode="numeric"
        autocomplete="off"
        placeholder="dd"
        aria-label="Día"
        class="campo-fecha__casilla campo-fecha__casilla--dos"
        :disabled="deshabilitado"
        :required="obligatorio"
        :aria-invalid="error ? 'true' : undefined"
        :aria-describedby="describidoPor"
        @input="alEscribirDia"
        @blur="completarConCero('dia')"
      />
      <span class="campo-fecha__barra" aria-hidden="true">/</span>
      <input
        ref="refMes"
        :value="mes"
        type="text"
        inputmode="numeric"
        autocomplete="off"
        placeholder="mm"
        aria-label="Mes"
        class="campo-fecha__casilla campo-fecha__casilla--dos"
        :disabled="deshabilitado"
        :aria-invalid="error ? 'true' : undefined"
        @input="alEscribirMes"
        @keydown="alBorrar($event, 'mes', refDia)"
        @blur="completarConCero('mes')"
      />
      <span class="campo-fecha__barra" aria-hidden="true">/</span>
      <input
        ref="refAnio"
        :value="anio"
        type="text"
        inputmode="numeric"
        autocomplete="off"
        placeholder="aaaa"
        aria-label="Año"
        class="campo-fecha__casilla campo-fecha__casilla--cuatro"
        :disabled="deshabilitado"
        :aria-invalid="error ? 'true' : undefined"
        @input="alEscribirAnio"
        @keydown="alBorrar($event, 'anio', refMes)"
      />
      <button
        type="button"
        class="campo-fecha__boton"
        :disabled="deshabilitado"
        aria-label="Abrir calendario"
        tabindex="-1"
        @click.stop="abrirCalendario"
      >
        <Calendar class="campo-fecha__icono" aria-hidden="true" />
      </button>
      <input
        ref="inputNativoRef"
        type="date"
        class="campo-fecha__nativo-oculto"
        :value="valor"
        :min="minimo"
        :max="maximo"
        :disabled="deshabilitado"
        tabindex="-1"
        aria-hidden="true"
        @change="handleCambioNativo"
      />
    </div>
  </BaseCampo>
</template>

<style scoped>
.campo-fecha {
  position: relative;
  display: flex;
  align-items: center;
  width: 100%;
  height: var(--alto-control);
  padding: 0 calc(var(--alto-control) + var(--espaciado-xs)) 0 var(--espaciado-md);
  cursor: text;
  background-color: var(--color-superficie);
  border: 1px solid var(--color-borde-campo);
  border-radius: var(--radio-sm);
  transition:
    border-color var(--transicion-foco) ease-out,
    box-shadow var(--transicion-foco) ease-out;
}

.campo-fecha:focus-within {
  border-color: var(--color-primario);
  box-shadow: var(--anillo-foco);
}

.campo-fecha--error,
.campo-fecha--error:focus-within {
  border-color: var(--color-error);
}

.campo-fecha--error:focus-within {
  box-shadow: 0 0 0 3px var(--color-error-15);
}

.campo-fecha--deshabilitado {
  cursor: not-allowed;
  background-color: var(--color-superficie-neutra);
}

.campo-fecha__casilla {
  padding: 0;
  font-family: var(--fuente-base);
  font-size: var(--fuente-cuerpo);
  font-variant-numeric: tabular-nums;
  color: var(--color-texto);
  text-align: center;
  background: transparent;
  border: none;
  outline: none;
}

.campo-fecha__casilla--dos {
  width: 3.2ch;
}

.campo-fecha__casilla--cuatro {
  width: 4.6ch;
}

.campo-fecha__casilla::placeholder {
  color: var(--color-placeholder);
}

.campo-fecha__casilla:focus {
  background-color: var(--color-primario-suave, transparent);
  border-radius: 2px;
}

.campo-fecha__casilla:disabled {
  color: var(--color-deshabilitado-texto);
  cursor: not-allowed;
}

.campo-fecha__barra {
  padding: 0 0.15rem;
  color: var(--color-texto-secundario);
  user-select: none;
}

.campo-fecha__boton {
  position: absolute;
  top: 0;
  right: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  width: var(--alto-control);
  height: 100%;
  padding: 0;
  color: var(--color-texto-secundario);
  cursor: pointer;
  background: none;
  border: none;
  border-radius: var(--radio-sm);
}

.campo-fecha__boton:hover:not(:disabled) {
  color: var(--color-primario);
}

.campo-fecha__boton:disabled {
  color: var(--color-deshabilitado-texto);
  cursor: not-allowed;
}

.campo-fecha__icono {
  width: var(--icono-md);
  height: var(--icono-md);
}

.campo-fecha__nativo-oculto {
  position: absolute;
  right: 0;
  bottom: 0;
  width: 1px;
  height: 1px;
  pointer-events: none;
  opacity: 0;
}
</style>
