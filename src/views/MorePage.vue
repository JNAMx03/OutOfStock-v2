<!-- Más: lo que no se usa a cada rato, por grupos, y salir -->
<template>
  <SubPage title="Más">
    <ion-list v-for="g in more" :key="g.title" inset>
      <ion-list-header><ion-label>{{ g.title }}</ion-label></ion-list-header>
      <ion-item v-for="(l, i) in g.links" :key="l.path" :router-link="l.path" :lines="i === g.links.length - 1 ? 'none' : 'inset'" detail>
        <IconTile slot="start" :icon="l.icon" />
        <ion-label class="ion-text-wrap">
          <h2>{{ l.label }}</h2>
          <p>{{ l.hint }}</p>
        </ion-label>
      </ion-item>
    </ion-list>
    <ion-button expand="block" fill="clear" color="danger" @click="signOut">
      <ion-icon slot="start" :icon="logOutOutline" aria-hidden="true" />
      Salir de la cuenta
    </ion-button>
    <p>OutOfStock {{ APP_VERSION }}</p>
  </SubPage>
</template>

<script setup lang="ts">
import { IonButton, IonIcon, IonItem, IonLabel, IonList, IonListHeader } from '@ionic/vue';
import { logOutOutline } from 'ionicons/icons';
import IconTile from '@/components/IconTile.vue';
import SubPage from '@/components/SubPage.vue';
import { confirmAction } from '@/composables/useConfirm';
import { useMenu } from '@/composables/useMenu';
import { describePending } from '@/models/Pending';
import { APP_VERSION } from '@/models/version';
import { useOutboxStore } from '@/stores/outbox';
import { useSessionStore } from '@/stores/session';

const session = useSessionStore();
const outbox = useOutboxStore();
const { more } = useMenu();

async function signOut() {
  const accepted = outbox.items.length
    ? await confirmAction(`Falta subir ${describePending(outbox.items)}`,
      'Queda guardado en este celular, pero solo se sube cuando vuelvas a entrar aquí con tu cuenta.', 'Salir')
    : await confirmAction('¿Salir de la cuenta?', 'Para volver a entrar necesitas tu correo y tu contraseña.', 'Salir');
  if (accepted) await session.signOut();
}
</script>

<style scoped>
ion-list.list-inset.list-inset {
  margin-top: 0;
}

h2 {
  font-weight: 600;
}

p {
  color: var(--app-muted);
}

ion-button + p {
  font-size: 0.85rem;
  text-align: center;
}
</style>
