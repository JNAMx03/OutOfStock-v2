<!-- Más: lo que no se usa a cada rato, y salir -->
<template>
  <SubPage title="Más">
    <div class="stack">
      <HomeCard v-for="l in more" :key="l.path" :to="l.path" :icon="l.icon" :title="l.label" :text="l.hint" />
      <ion-button expand="block" fill="clear" color="danger" @click="signOut">
        <ion-icon slot="start" :icon="logOutOutline" aria-hidden="true" />
        Salir de la cuenta
      </ion-button>
    </div>
  </SubPage>
</template>

<script setup lang="ts">
import { IonButton, IonIcon } from '@ionic/vue';
import { logOutOutline } from 'ionicons/icons';
import HomeCard from '@/components/HomeCard.vue';
import SubPage from '@/components/SubPage.vue';
import { confirmAction } from '@/composables/useConfirm';
import { useMenu } from '@/composables/useMenu';
import { useOutboxStore } from '@/stores/outbox';
import { useSessionStore } from '@/stores/session';

const session = useSessionStore();
const outbox = useOutboxStore();
const { more } = useMenu();

async function signOut() {
  const count = outbox.sales.length;
  const accepted = count
    ? await confirmAction(count === 1 ? 'Hay 1 venta sin subir' : `Hay ${count} ventas sin subir`,
      'Quedan guardadas en este celular, pero solo se suben cuando vuelvas a entrar aquí con tu cuenta.', 'Salir')
    : await confirmAction('¿Salir de la cuenta?', 'Para volver a entrar necesitas tu correo y tu contraseña.', 'Salir');
  if (accepted) await session.signOut();
}
</script>
