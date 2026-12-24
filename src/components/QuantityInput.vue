<!-- Cantidad escrita en pacas, sixpacks y latas. Entrega el total en unidades,
     o null mientras no se haya escrito nada. -->
<template>
  <div class="row">
    <NumberInput
      v-for="p in presentations" :key="p.id" :model-value="counts[p.id] ?? null" :disabled="disabled"
      :label="plural(p.name, 2)" @update:model-value="set(p.id, $event)"
    />
  </div>
</template>

<script setup lang="ts">
import { reactive, watch } from 'vue';
import NumberInput from './NumberInput.vue';
import { plural, type Presentation } from '@/models/Product';

const props = defineProps<{ presentations: Presentation[]; disabled?: boolean }>();
const model = defineModel<number | null>({ required: true });
const counts = reactive<Record<string, number | null>>({});

function set(id: string, value: number | null) {
  counts[id] = value;
  update();
}

function update() {
  const filled = props.presentations.filter((p) => typeof counts[p.id] === 'number');
  model.value = filled.length ? filled.reduce((sum, p) => sum + (counts[p.id] ?? 0) * p.units, 0) : null;
}

// Si cambian las unidades que trae una presentación, el total se recalcula
watch(() => props.presentations.map((p) => `${p.id}:${p.units}`).join(), update);
</script>

<style scoped>
.row {
  display: flex;
  gap: 8px;
}

.row > * {
  flex: 1;
  min-width: 0;
}
</style>
