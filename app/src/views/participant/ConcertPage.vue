<template>
  <ion-page>
    <ion-header><ion-toolbar><ion-buttons slot="start"><ion-back-button default-href="/participant" /></ion-buttons><ion-title>{{ event?.title || 'Détail du concert' }}</ion-title></ion-toolbar></ion-header>
    <ion-content class="ion-padding">
      <ion-spinner v-if="loading" aria-label="Chargement du concert" />
      <ion-card v-else-if="error"><ion-card-content>{{ error }}<ion-button router-link="/participant">Retour au catalogue</ion-button></ion-card-content></ion-card>
      <template v-else-if="event">
        <img v-if="event.posterUrl" class="poster" :src="event.posterUrl" :alt="`Affiche de ${event.title}`" />
        <h1>{{ event.title }}</h1>
        <p>{{ event.genre }} · {{ event.venue.name }}, {{ event.venue.city }}</p>
        <p>Ouverture des portes : {{ formatDate(event.doorsAt.toDate()) }}<br>Début : {{ formatDate(event.startsAt.toDate()) }}</p>
        <ion-card>
          <ion-card-header><ion-card-title>Choisir des billets</ion-card-title></ion-card-header>
          <ion-card-content>
            <p v-if="ticketTypes.length === 0">Aucun billet disponible actuellement.</p>
            <ion-list>
              <ion-item v-for="type in ticketTypes" :key="type.id">
                <ion-label>
                  <h2>{{ type.name }} · {{ formatAriary(type.price) }}</h2>
                  <p>{{ zoneName(type.zoneId) }} · {{ saleState(type) }}</p>
                  <p>{{ stock(type) > 0 ? `${stock(type)} place(s) restante(s)` : 'Complet' }} · maximum {{ type.maxPerOrder }} par commande</p>
                </ion-label>
                <ion-select v-model="quantities[type.id]" aria-label="Quantité" interface="popover" :disabled="stock(type) === 0 || !isOnSale(type)">
                  <ion-select-option v-for="qty in Math.min(type.maxPerOrder, stock(type))" :key="qty" :value="qty">{{ qty }}</ion-select-option>
                </ion-select>
              </ion-item>
            </ion-list>
            <p v-if="notice" role="status">{{ notice }}</p>
            <p v-if="errorMessage" role="alert" class="error">{{ errorMessage }}</p>
            <ion-button expand="block" :disabled="submitting || selectedItems.length === 0" @click="reserve">
              {{ submitting ? 'Réservation…' : `Réserver · ${formatAriary(selectedTotal)}` }}
            </ion-button>
          </ion-card-content>
        </ion-card>
      </template>
    </ion-content>
  </ion-page>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { useRoute } from 'vue-router'
import { doc, getDoc } from 'firebase/firestore'
import { IonBackButton, IonButton, IonButtons, IonCard, IonCardContent, IonCardHeader, IonCardTitle, IonContent, IonHeader, IonItem, IonLabel, IonList, IonPage, IonSelect, IonSelectOption, IonSpinner, IonTitle, IonToolbar } from '@ionic/vue'
import { db } from '@/firebase/config'
import { availableSeats, type DocumentEvenement, type TypeBillet, type Zone } from '@/types/event'
import type { AvecIdentifiant } from '@/types'
import { getEventInventory } from '@/services/catalogService'
import { createOrder } from '@/services/orderService'
import { formatAriary } from '@/utils/format'

const route = useRoute()
const eventId = String(route.params.eventId)
const event = ref<AvecIdentifiant<DocumentEvenement> | null>(null)
const zones = ref<Array<AvecIdentifiant<Zone>>>([])
const ticketTypes = ref<Array<AvecIdentifiant<TypeBillet>>>([])
const quantities = reactive<Record<string, number>>({})
const loading = ref(true)
const submitting = ref(false)
const error = ref('')
const errorMessage = ref('')
const notice = ref('')
const selectedItems = computed(() => ticketTypes.value.filter((type) => (quantities[type.id] ?? 0) > 0).map((type) => ({ typeId: type.id, zoneId: type.zoneId, qty: quantities[type.id] })))
const selectedTotal = computed(() => selectedItems.value.reduce((sum, item) => sum + (ticketTypes.value.find((type) => type.id === item.typeId)?.price ?? 0) * item.qty, 0))
const zoneName = (id: string) => zones.value.find((zone) => zone.id === id)?.name ?? 'Zone indisponible'
const stock = (type: TypeBillet) => { const zone = zones.value.find((item) => item.id === type.zoneId); return zone ? availableSeats(type, zone) : 0 }
const isOnSale = (type: TypeBillet) => type.saleStart.toMillis() <= Date.now() && type.saleEnd.toMillis() > Date.now()
const saleState = (type: TypeBillet) => !isOnSale(type) ? 'Vente fermée' : stock(type) === 0 ? 'Complet' : 'En vente'
const formatDate = (date: Date) => date.toLocaleString('fr-FR', { dateStyle: 'medium', timeStyle: 'short' })

onMounted(async () => {
  try {
    const snap = await getDoc(doc(db, 'events', eventId))
    if (!snap.exists() || snap.data().status !== 'publié' || snap.data().startsAt.toMillis() <= Date.now()) throw new Error('Ce concert n’est plus disponible.')
    event.value = { id: snap.id, ...snap.data() } as AvecIdentifiant<DocumentEvenement>
    const inventory = await getEventInventory(eventId)
    zones.value = inventory.zones
    ticketTypes.value = inventory.ticketTypes
  } catch (cause) {
    error.value = cause instanceof Error && cause.message !== 'Failed to fetch' ? cause.message : 'Impossible de charger ce concert.'
  } finally { loading.value = false }
})

async function reserve() {
  if (selectedItems.value.length === 0) return
  submitting.value = true
  errorMessage.value = ''
  notice.value = ''
  try {
    const result = await createOrder({ eventId, items: selectedItems.value })
    notice.value = `Commande ${result.orderId.slice(0, 8)} créée · ${formatAriary(result.total)} · expire le ${formatDate(new Date(result.expiresAt))}. Les instructions de paiement seront disponibles dans l’étape suivante.`
    Object.keys(quantities).forEach((key) => { quantities[key] = 0 })
  } catch (cause) {
    errorMessage.value = cause instanceof Error ? cause.message : 'La réservation a échoué. Réessaie.'
  } finally { submitting.value = false }
}
</script>

<style scoped>
.poster { display: block; width: 100%; max-height: 280px; object-fit: cover; border-radius: 12px; }
.error { color: var(--ion-color-danger); }
</style>
