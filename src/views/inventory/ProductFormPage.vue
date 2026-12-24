<!-- Crear o editar un producto. Lo normal es nombre, precio y cuántos hay;
     lo demás está en "Más opciones". -->
<template>
  <SubPage :title="isNew ? 'Nuevo producto' : 'Editar producto'" :back="back">
    <ion-spinner v-if="!draft && loading" aria-label="Cargando" />
    <form v-if="draft" novalidate @submit.prevent="save">
      <ion-input v-model="draft.name" fill="outline" label="Nombre" label-placement="stacked" placeholder="Poker"
        autocapitalize="words" autocomplete="off" :maxlength="60" />
      <NumberInput v-for="p in forSale" :key="p.id" v-model="p.price" :label="`Precio: ${p.name.toLowerCase()}`" money />
      <div v-if="isNew && session.can('stock.adjust')">
        <p>¿Cuántos tienes ahora?</p>
        <QuantityInput v-model="units" :presentations="stockPresentations(draft)" />
      </div>

      <ion-button expand="block" fill="clear" :aria-expanded="more" @click="more = !more">
        {{ more ? 'Menos opciones' : 'Más opciones' }}
      </ion-button>
      <template v-if="more">
        <div>
          <p>Avisarme cuando queden:</p>
          <NumberInput :label="plural(minimum.name, 2)" :model-value="draft.minUnits / minimum.units || null"
            helper="Déjalo vacío para no recibir aviso." @update:model-value="draft.minUnits = ($event ?? 0) * minimum.units" />
        </div>
        <fieldset v-for="p in draft.presentations" :key="p.id">
          <legend>{{ p.name || 'Presentación' }}</legend>
          <div class="row">
            <ion-input v-model="p.name" fill="outline" label="Nombre" label-placement="stacked" autocomplete="off" :maxlength="30" />
            <NumberInput label="Unidades que trae" :model-value="p.units || null" @update:model-value="p.units = $event ?? 0" />
          </div>
          <ion-toggle v-model="p.forSale">Se vende así</ion-toggle>
          <ion-toggle v-model="p.forPurchase">Se compra así</ion-toggle>
          <ion-button v-if="p.units !== 1" fill="clear" size="small" color="danger" @click="remove(p.id)">Quitar</ion-button>
        </fieldset>
        <ion-button expand="block" fill="outline" @click="add">Agregar otra presentación</ion-button>
        <ion-toggle v-if="!isNew" v-model="draft.active">Producto activo</ion-toggle>
      </template>

      <FormMessage :text="problem || error" />
      <ion-button type="submit" expand="block" :disabled="loading">{{ loading ? 'Guardando…' : 'Guardar' }}</ion-button>
    </form>
    <template v-else-if="!loading">
      <FormMessage :text="error || 'Ese producto no existe.'" />
      <ion-button expand="block" fill="outline" @click="load">Reintentar</ion-button>
    </template>
  </SubPage>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { useRoute } from 'vue-router';
import { IonButton, IonInput, IonSpinner, IonToggle, onIonViewWillEnter, useIonRouter } from '@ionic/vue';
import FormMessage from '@/components/FormMessage.vue';
import NumberInput from '@/components/NumberInput.vue';
import QuantityInput from '@/components/QuantityInput.vue';
import SubPage from '@/components/SubPage.vue';
import { useSubmit } from '@/composables/useSubmit';
import { defaultPresentations, plural, stockPresentations, validateProduct, type Product } from '@/models/Product';
import { listProducts, registerCount, saveProduct } from '@/services/inventory';
import { useSessionStore } from '@/stores/session';

const session = useSessionStore();
const router = useIonRouter();
const { loading, error, submit } = useSubmit();
const id = useRoute().params.id;
const isNew = typeof id !== 'string';
const back = isNew ? '/inventario' : `/inventario/${id}`;

const draft = ref<Product | null>(isNew
  ? { id: crypto.randomUUID(), name: '', minUnits: 0, active: true, presentations: defaultPresentations() }
  : null);
const forSale = computed(() => draft.value?.presentations.filter((p) => p.forSale) ?? []);
const more = ref(false);
/** Lo que ya hay al crear el producto: se guarda como su primer conteo */
const units = ref<number | null>(null);
const countId = crypto.randomUUID();
const problem = ref('');
/** El mínimo se escribe en sixpacks si hay; si no, en unidades. Se fija al abrir. */
const minimum = ref({ name: 'Sixpack', units: 6 });

const load = () => submit(async () => {
  const businessId = session.member?.businessId;
  if (!businessId || draft.value) return;
  const found = (await listProducts(businessId)).find((p) => p.id === id);
  if (!found) return;
  const { name, minUnits, active, presentations } = found;
  draft.value = { id: found.id, name, minUnits, active, presentations };
  const fits = presentations.filter((p) => minUnits % p.units === 0);
  minimum.value = fits.filter((p) => p.forSale).at(-1) ?? fits.at(-1) ?? { name: 'Unidad', units: 1 };
});

function add() {
  draft.value?.presentations.push({ id: crypto.randomUUID(), name: '', units: 0, price: null, forSale: false, forPurchase: false });
}

function remove(presentationId: string) {
  if (draft.value) draft.value.presentations = draft.value.presentations.filter((p) => p.id !== presentationId);
}

async function save() {
  const businessId = session.member?.businessId;
  const product = draft.value;
  if (!businessId || !product) return;
  problem.value = validateProduct(product);
  if (problem.value) return;
  const saved = await submit(async () => {
    // Si falla el segundo paso, Guardar repite los dos sin duplicar nada
    await saveProduct(businessId, product);
    if (units.value) await registerCount(countId, product.id, units.value, 'Existencias iniciales');
  });
  if (saved) router.navigate(back, 'back', 'pop');
}

onIonViewWillEnter(load);
</script>

<style scoped>
fieldset {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
  margin: 0;
  padding: 12px;
  border: 1px solid var(--ion-color-medium);
  border-radius: 8px;
}

legend {
  padding: 0 6px;
  font-weight: 700;
}

.row {
  display: flex;
  gap: 8px;
}

.row > * {
  flex: 1;
  min-width: 0;
}
</style>
