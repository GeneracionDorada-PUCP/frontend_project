<script setup lang="ts">
import { computed } from 'vue';
import { HeartPulse, House, Scale, Users } from '@lucide/vue';

import BaseInput from '@/shared/components/forms/BaseInput.vue';
import CampoArchivoPdf from '@/modules/matricula/components/CampoArchivoPdf.vue';
import CampoSeleccion, {
  type OpcionSeleccion,
} from '@/modules/matricula/components/CampoSeleccion.vue';
import TarjetaSeccion from '@/modules/matricula/components/TarjetaSeccion.vue';
import type { Parentesco } from '@/modules/matricula/types/Matricula';
import { ETIQUETA_PARENTESCO } from '@/modules/matricula/utils/formato';
import type { ErroresFicha, ValoresFicha } from '@/modules/matricula/utils/validacionesMatricula';
import { OPCIONES_GRUPO_SANGUINEO } from '@/modules/matricula/utils/validacionesMatricula';

interface Props {
  errores?: ErroresFicha;
  /** Bloquea todos los campos en modo solo lectura (continuidad antes de pulsar "Modificar"). */
  deshabilitado?: boolean;
  /** El colegio ya verificó el grupo sanguíneo: la familia no lo cambia. */
  grupoSanguineoVerificado?: boolean;
  /** Nombre del certificado médico enviado antes (ficha observada). */
  certificadoPrevio?: string | null;
  /** El estudiante ya tiene aprobada la exoneración de Educación Física. */
  exoneracionFisicaVigente?: boolean;
  /** Número de la sección en la pantalla. */
  paso?: number;
}

const props = withDefaults(defineProps<Props>(), {
  errores: () => ({}),
  deshabilitado: false,
  grupoSanguineoVerificado: false,
  certificadoPrevio: null,
  exoneracionFisicaVigente: false,
  paso: 2,
});

const valores = defineModel<ValoresFicha>({ required: true });
const certificado = defineModel<File | null>('certificado', { default: null });

const OPCIONES_PARENTESCO: OpcionSeleccion[] = (
  Object.entries(ETIQUETA_PARENTESCO) as [Parentesco, string][]
).map(([valor, texto]) => ({ valor, texto }));

const pideCertificado = computed(
  () => valores.value.exoneracionEducacionFisica && !props.exoneracionFisicaVigente,
);
</script>

<template>
  <TarjetaSeccion
    :paso="paso"
    titulo="Datos complementarios"
    :descripcion="
      deshabilitado
        ? 'Revisa la información registrada. Pulsa «Quiero modificar algún dato» si necesitas actualizar algo.'
        : 'Campos marcados con * son obligatorios'
    "
  >
    <fieldset :disabled="deshabilitado" class="formulario-ficha__fieldset">
      <div class="formulario-ficha__grilla formulario-ficha__grilla--2">
        <BaseInput
          v-model="valores.domicilioFamiliar"
          etiqueta="Domicilio familiar"
          obligatorio
          maxlength="200"
          autocomplete="street-address"
          ayuda="Dirección de residencia habitual del estudiante"
          :error="errores.domicilioFamiliar"
        />
        <BaseInput
          v-model="valores.telefonoContacto"
          tipo="tel"
          etiqueta="Teléfono principal de contacto"
          obligatorio
          maxlength="9"
          inputmode="numeric"
          pattern="^\d{9}$"
          ayuda="Ingrese exactamente 9 dígitos numéricos"
          :error="errores.telefonoContacto"
        />
      </div>

      <section class="formulario-ficha__bloque" aria-labelledby="titulo-emergencia">
        <h3 id="titulo-emergencia" class="formulario-ficha__subtitulo">
          <Users aria-hidden="true" /> Contacto de emergencia
        </h3>
        <div class="formulario-ficha__grilla formulario-ficha__grilla--4">
          <BaseInput
            v-model="valores.emergenciaNombre"
            etiqueta="Nombre completo"
            obligatorio
            maxlength="150"
            :error="errores.emergenciaNombre"
          />
          <CampoSeleccion
            v-model="valores.emergenciaParentesco"
            etiqueta="Parentesco"
            obligatorio
            placeholder="Seleccione"
            :opciones="OPCIONES_PARENTESCO"
            :deshabilitado="deshabilitado"
            :error="errores.emergenciaParentesco"
          />
          <BaseInput
            v-model="valores.emergenciaDni"
            etiqueta="DNI"
            obligatorio
            maxlength="8"
            inputmode="numeric"
            :error="errores.emergenciaDni"
          />
          <BaseInput
            v-model="valores.emergenciaTelefono"
            tipo="tel"
            etiqueta="Teléfono de emergencia"
            obligatorio
            maxlength="9"
            inputmode="numeric"
            pattern="^\d{9}$"
            ayuda="Ingrese exactamente 9 dígitos numéricos"
            :error="errores.emergenciaTelefono"
          />
        </div>
      </section>

      <section class="formulario-ficha__bloque" aria-labelledby="titulo-salud">
        <h3 id="titulo-salud" class="formulario-ficha__subtitulo">
          <HeartPulse aria-hidden="true" /> Salud
        </h3>
        <div class="formulario-ficha__grilla formulario-ficha__grilla--3">
          <BaseInput
            v-model="valores.tallaCm"
            etiqueta="Talla (cm)"
            inputmode="decimal"
            ayuda="Estatura actual aproximada"
            :error="errores.tallaCm"
          />
          <BaseInput
            v-model="valores.pesoKg"
            etiqueta="Peso (kg)"
            inputmode="decimal"
            ayuda="Peso corporal registrado"
            :error="errores.pesoKg"
          />
          <CampoSeleccion
            v-model="valores.grupoSanguineo"
            etiqueta="Grupo sanguíneo"
            placeholder="Seleccione grupo sanguíneo"
            :opciones="OPCIONES_GRUPO_SANGUINEO"
            :deshabilitado="deshabilitado || grupoSanguineoVerificado"
            :error="errores.grupoSanguineo"
          />
          <BaseInput
            v-model="valores.alergias"
            etiqueta="Alergias a fármacos o alimentos"
            placeholder="Ninguna reportada"
            maxlength="500"
            ayuda="Indicar medicamentos o alimentos"
            :error="errores.alergias"
          />
          <BaseInput
            v-model="valores.condicionesMedicas"
            etiqueta="Condiciones médicas preexistentes"
            placeholder="Ninguna reportada"
            maxlength="500"
            ayuda="Diagnósticos clínicos relevantes"
            :error="errores.condicionesMedicas"
          />
          <BaseInput
            v-model="valores.seguroMedico"
            etiqueta="Seguro médico / Entidad aseguradora"
            placeholder="EsSalud, SIS, EPS..."
            maxlength="100"
            ayuda="Entidad o póliza vigente"
            :error="errores.seguroMedico"
          />
        </div>
      </section>

      <section class="formulario-ficha__bloque" aria-labelledby="titulo-exoneraciones">
        <h3 id="titulo-exoneraciones" class="formulario-ficha__subtitulo">
          <Scale aria-hidden="true" /> Exoneraciones
        </h3>
        <div class="formulario-ficha__grilla formulario-ficha__grilla--2">
          <label class="formulario-ficha__opcion">
            <input v-model="valores.exoneracionReligion" type="checkbox" />
            <span>
              <strong>Exoneración de Educación Religiosa</strong>
              <span class="formulario-ficha__nota">Basta con la solicitud de la familia</span>
            </span>
          </label>
          <div class="formulario-ficha__opcion formulario-ficha__opcion--bloque">
            <label class="formulario-ficha__opcion-fila">
              <input v-model="valores.exoneracionEducacionFisica" type="checkbox" />
              <span>
                <strong>Exoneración de Educación Física</strong>
                <span class="formulario-ficha__nota">
                  {{
                    exoneracionFisicaVigente
                      ? 'Exoneración vigente, aprobada por el colegio'
                      : 'Requiere certificado médico emitido por especialista'
                  }}
                </span>
              </span>
            </label>
            <CampoArchivoPdf
              v-if="pideCertificado"
              v-model="certificado"
              titulo="Certificado médico (.pdf)"
              :archivo-previo="certificadoPrevio"
              :error="errores.certificado"
            />
          </div>
        </div>
      </section>

      <p class="formulario-ficha__aviso">
        <House aria-hidden="true" />
        Los cambios se aplican a la ficha del estudiante cuando el colegio aprueba la solicitud.
      </p>
    </fieldset>
  </TarjetaSeccion>
</template>

<style scoped>
.formulario-ficha__fieldset {
  display: contents;
  padding: 0;
  margin: 0;
  border: none;
}

.formulario-ficha__fieldset:disabled {
  opacity: 0.85;
}

.formulario-ficha__grilla {
  display: grid;
  gap: var(--espaciado-lg);
  align-items: start;
}

.formulario-ficha__grilla--2 {
  grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
}

.formulario-ficha__grilla--3 {
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
}

.formulario-ficha__grilla--4 {
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
}

.formulario-ficha__bloque {
  display: flex;
  flex-direction: column;
  gap: var(--espaciado-md);
  padding-top: var(--espaciado-lg);
  border-top: 1px solid var(--color-borde);
}

.formulario-ficha__subtitulo {
  display: flex;
  gap: var(--espaciado-sm);
  align-items: center;
  font-size: var(--fuente-cuerpo);
  font-weight: var(--peso-enfasis);
  color: var(--color-texto);
}

.formulario-ficha__subtitulo svg {
  width: var(--icono-md);
  height: var(--icono-md);
  color: var(--color-primario);
}

.formulario-ficha__opcion,
.formulario-ficha__opcion-fila {
  display: flex;
  gap: var(--espaciado-sm);
  align-items: flex-start;
  cursor: pointer;
}

.formulario-ficha__opcion {
  padding: var(--espaciado-md);
  background-color: var(--color-fondo);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio-sm);
}

.formulario-ficha__opcion--bloque {
  flex-direction: column;
  gap: var(--espaciado-md);
  align-items: stretch;
  cursor: default;
}

.formulario-ficha__opcion input {
  width: var(--icono-md);
  height: var(--icono-md);
  margin-top: 2px;
  accent-color: var(--color-primario);
}

.formulario-ficha__opcion strong {
  display: block;
  font-size: var(--fuente-secundario);
  font-weight: var(--peso-medio);
  color: var(--color-texto);
}

.formulario-ficha__nota {
  font-size: var(--fuente-pequeno);
  color: var(--color-texto-secundario);
}

.formulario-ficha__aviso {
  display: flex;
  gap: var(--espaciado-sm);
  align-items: center;
  font-size: var(--fuente-pequeno);
  color: var(--color-texto-secundario);
}

.formulario-ficha__aviso svg {
  width: var(--icono-sm);
  height: var(--icono-sm);
}
</style>
