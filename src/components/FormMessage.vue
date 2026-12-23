<!-- Mensaje de error o aviso de un formulario; los lectores de pantalla lo anuncian -->
<template>
  <p v-if="text" :class="kind" :role="kind === 'error' ? 'alert' : 'status'">{{ text }}</p>
</template>

<script setup lang="ts">
withDefaults(defineProps<{ text: string; kind?: 'error' | 'info' }>(), { kind: 'error' });
</script>

<style scoped>
p {
  margin: 0;
  padding: 12px;
  border-radius: 8px;
  line-height: 1.4;
  background: rgba(var(--ion-color-primary-rgb), 0.15);
}

.error {
  background: rgba(var(--ion-color-danger-rgb), 0.15);
}
</style>
