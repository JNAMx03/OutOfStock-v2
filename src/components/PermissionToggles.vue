<!-- Un interruptor por cada permiso que el dueño puede dar o quitar -->
<template>
  <ion-list inset>
    <ion-list-header><ion-label>Qué puede hacer</ion-label></ion-list-header>
    <ion-item v-for="(label, key) in PERMISSIONS" :key="key">
      <ion-toggle :checked="model.includes(key)" :disabled="disabled" @ion-change="set(key, $event.detail.checked)">
        <span class="label">{{ label }}</span>
      </ion-toggle>
    </ion-item>
  </ion-list>
</template>

<script setup lang="ts">
import { IonItem, IonLabel, IonList, IonListHeader, IonToggle } from '@ionic/vue';
import { PERMISSIONS, type Permission } from '@/models/Permission';

defineProps<{ disabled?: boolean }>();
const model = defineModel<string[]>({ required: true });

function set(permission: Permission, on: boolean) {
  const others = model.value.filter((p) => p !== permission);
  model.value = on ? [...others, permission] : others;
}
</script>

<style scoped>
.label {
  white-space: normal;
}
</style>
