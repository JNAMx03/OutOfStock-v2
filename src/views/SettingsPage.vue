<!-- Configuración: negocio, apariencia, cuenta y versión de la app -->
<template>
  <SubPage title="Configuración" back="/mas">
    <div class="stack">
      <section>
        <h2><ion-icon :icon="storefrontOutline" aria-hidden="true" /> Negocio</h2>
        <form v-if="isOwner" novalidate @submit.prevent="saveName">
          <ion-input v-model="name" fill="outline" label="Nombre del negocio" label-placement="stacked" :maxlength="80" :disabled="saving" />
          <FormMessage :text="nameError" />
          <FormMessage v-if="saved" kind="info" text="Nombre guardado." />
          <ion-button type="submit" expand="block" :disabled="saving || !changed">{{ saving ? 'Guardando…' : 'Guardar nombre' }}</ion-button>
        </form>
        <p v-else>{{ session.member?.businessName }}</p>
      </section>

      <section>
        <h2><ion-icon :icon="colorPaletteOutline" aria-hidden="true" /> Apariencia</h2>
        <ion-segment v-model="theme" aria-label="Apariencia">
          <ion-segment-button v-for="(label, key) in THEMES" :key="key" :value="key"><ion-label>{{ label }}</ion-label></ion-segment-button>
        </ion-segment>
        <p class="hint">Automática usa la del celular.</p>
      </section>

      <section>
        <h2><ion-icon :icon="personCircleOutline" aria-hidden="true" /> Tu cuenta</h2>
        <p>{{ session.member?.displayName }} · {{ isOwner ? 'Dueño' : 'Vendedor' }}<br><span class="hint">{{ session.user?.email }}</span></p>
        <ion-button expand="block" fill="outline" router-link="/nueva-clave">Cambiar contraseña</ion-button>
      </section>

      <section>
        <h2><ion-icon :icon="informationCircleOutline" aria-hidden="true" /> Versión</h2>
        <p>{{ APP_VERSION }}</p>
        <FormMessage :text="update.error.value" />
        <FormMessage v-if="upToDate" kind="info" text="Ya tienes la última versión." />
        <ion-button expand="block" fill="outline" :disabled="update.loading.value" @click="checkUpdate">
          {{ update.loading.value ? 'Buscando…' : 'Buscar actualización' }}
        </ion-button>
      </section>
    </div>
  </SubPage>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { IonButton, IonIcon, IonInput, IonLabel, IonSegment, IonSegmentButton } from '@ionic/vue';
import { colorPaletteOutline, informationCircleOutline, personCircleOutline, storefrontOutline } from 'ionicons/icons';
import FormMessage from '@/components/FormMessage.vue';
import SubPage from '@/components/SubPage.vue';
import { useSubmit } from '@/composables/useSubmit';
import { theme, THEMES } from '@/composables/useTheme';
import { APP_VERSION } from '@/models/version';
import { useSessionStore } from '@/stores/session';

const session = useSessionStore();
const isOwner = computed(() => session.member?.role === 'owner');

const { loading: saving, error: nameError, submit: submitName } = useSubmit();
const name = ref(session.member?.businessName ?? '');
const saved = ref(false);
const changed = computed(() => !!name.value.trim() && name.value.trim() !== session.member?.businessName);
watch(name, () => { saved.value = false; });

async function saveName() {
  if (!changed.value) return;
  saved.value = await submitName(() => session.renameBusiness(name.value.trim()));
}

const update = useSubmit();
const upToDate = ref(false);

/** La app se actualiza sola al abrirla; esto es para no esperar */
const checkUpdate = () => update.submit(async () => {
  upToDate.value = false;
  const registration = await navigator.serviceWorker?.getRegistration();
  if (!registration) {
    window.location.reload();
    return;
  }
  await registration.update();
  const worker = registration.installing ?? registration.waiting;
  if (!worker) {
    upToDate.value = true;
    return;
  }
  await new Promise<void>((resolve, reject) => {
    const check = () => {
      if (worker.state === 'activated') resolve();
      if (worker.state === 'redundant') reject(new TypeError('Failed to fetch'));
    };
    worker.addEventListener('statechange', check);
    check();
  });
  window.location.reload();
});
</script>

<style scoped>
section {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 14px;
  border: 1px solid var(--app-line);
  border-radius: var(--app-radius);
  background: var(--ion-item-background);
}

h2,
p {
  margin: 0;
}

h2 {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 1rem;
  font-weight: 600;
}

h2 ion-icon {
  color: var(--ion-color-primary);
  font-size: 1.4rem;
}

.hint {
  color: var(--app-muted);
}

ion-segment-button {
  min-width: 0;
  text-transform: none;
  letter-spacing: 0;
}
</style>
