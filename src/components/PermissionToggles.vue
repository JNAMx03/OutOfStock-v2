<!-- Un interruptor por cada permiso que el dueño puede dar o quitar -->
<template>
  <ion-list inset>
    <ion-list-header><ion-label>Qué puede hacer</ion-label></ion-list-header>
    <ion-item v-for="key in VISIBLE_PERMISSIONS" :key="key">
      <IconTile slot="start" :icon="PERMISSION_ICONS[key]" />
      <ion-toggle :checked="model.includes(key)" :disabled="disabled" @ion-change="set(key, $event.detail.checked)">
        <span class="label">{{ PERMISSIONS[key] }}</span>
      </ion-toggle>
    </ion-item>
  </ion-list>
</template>

<script setup lang="ts">
import { IonItem, IonLabel, IonList, IonListHeader, IonToggle } from '@ionic/vue';
import IconTile from './IconTile.vue';
import { PERMISSIONS, VISIBLE_PERMISSIONS, type Permission } from '@/models/Permission';
import { PERMISSION_ICONS } from '@/theme/icons';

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
