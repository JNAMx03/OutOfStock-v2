<!-- Campo numérico: null mientras está vacío. Con "money" muestra el valor con puntos de miles. -->
<template>
  <ion-input
    :value="model ?? ''" type="number" :inputmode="money ? 'decimal' : 'numeric'" :min="0" :step="money ? 'any' : '1'"
    fill="outline" :label="label" label-placement="stacked" :disabled="disabled"
    :helper-text="money && model ? formatMoney(model) : helper" @ion-input="set($event.detail.value)"
  />
</template>

<script setup lang="ts">
import { IonInput } from '@ionic/vue';
import { formatMoney } from '@/models/format';

const props = defineProps<{ label: string; money?: boolean; helper?: string; disabled?: boolean }>();
const model = defineModel<number | null>({ required: true });

function set(value: string | number | null | undefined) {
  const text = String(value ?? '').trim();
  const number = Number(text);
  // Las latas no se parten; el dinero sí puede llevar decimales
  model.value = text === '' || !Number.isFinite(number) ? null : Math.max(0, props.money ? number : Math.trunc(number));
}
</script>
