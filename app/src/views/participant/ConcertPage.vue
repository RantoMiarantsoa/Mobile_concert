<template>
  <ion-page>
    <ion-header><ion-toolbar><ion-buttons slot="start"><ion-back-button default-href="/participant" /></ion-buttons><ion-title>{{ event?.titre || 'Détail du concert' }}</ion-title></ion-toolbar></ion-header>
    <ion-content class="ion-padding">
      <ion-spinner v-if="loading" aria-label="Chargement du concert" />
      <ion-card v-else-if="error"><ion-card-content>{{ error }}<ion-button router-link="/participant">Retour au catalogue</ion-button></ion-card-content></ion-card>
      <template v-else-if="event">
        <img v-if="event.urlAffiche" class="poster" :src="event.urlAffiche" :alt="`Affiche de ${event.titre}`" />
        <h1>{{ event.titre }}</h1>
        <p>{{ event.genre }} · {{ event.lieu.nom }}, {{ event.lieu.ville }}</p>
        <p>Ouverture des portes : {{ formatDate(new Date(event.ouverturePortes)) }}<br>Début : {{ formatDate(new Date(event.debut)) }}</p>
        <ion-card>
          <ion-card-header><ion-card-title>Choisir des billets</ion-card-title></ion-card-header>
          <ion-card-content>
            <p v-if="ticketTypes.length === 0">Aucun billet disponible actuellement.</p>
            <ion-list>
              <ion-item v-for="type in ticketTypes" :key="type.id">
                <ion-label>
                  <h2>{{ type.nom }} · {{ formatAriary(Number(type.prix)) }}</h2>
                  <p>{{ zoneName(type.idZone) }} · {{ saleState(type) }}</p>
                  <p>{{ stock(type) > 0 ? `${stock(type)} place(s) restante(s)` : 'Complet' }} · maximum {{ type.limiteParCommande }} par commande</p>
                </ion-label>
                <ion-select v-model="quantities[type.id]" aria-label="Quantité" interface="popover" :disabled="stock(type) === 0 || !isOnSale(type)">
                  <ion-select-option v-for="qty in Math.min(type.limiteParCommande, stock(type))" :key="qty" :value="qty">{{ qty }}</ion-select-option>
                </ion-select>
              </ion-item>
            </ion-list>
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
import { useRoute, useRouter } from 'vue-router'
import { doc, getDoc } from 'firebase/firestore'
import { IonBackButton, IonButton, IonButtons, IonCard, IonCardContent, IonCardHeader, IonCardTitle, IonContent, IonHeader, IonItem, IonLabel, IonList, IonPage, IonSelect, IonSelectOption, IonSpinner, IonTitle, IonToolbar } from '@ionic/vue'
import { db } from '@/firebase/config'
import type { DocumentEvenement, TypeBillet, Zone } from '@/types/event'
import type { AvecIdentifiant } from '@/types'
import { eventConverter } from '@/firebase/converters'
import { getEventInventory } from '@/services/catalogService'
import { createOrder } from '@/services/orderService'
import { formatAriary } from '@/utils/format'

const route = useRoute()
const router = useRouter()
const eventId = String(route.params.eventId)
const event = ref<AvecIdentifiant<DocumentEvenement> | null>(null)
type ZoneAvecStock = AvecIdentifiant<Zone> & {
  billetsVendus?: number
  placesReservees?: number
}
type TypeBilletAvecStock = AvecIdentifiant<TypeBillet> & {
  billetsVendus?: number
  placesReservees?: number
}

const zones = ref<ZoneAvecStock[]>([])
const ticketTypes = ref<TypeBilletAvecStock[]>([])
const quantities = reactive<Record<string, number>>({})
const loading = ref(true)
const submitting = ref(false)
const error = ref('')
const errorMessage = ref('')
const selectedItems = computed(() => ticketTypes.value.filter((type) => (quantities[type.id] ?? 0) > 0).map((type) => ({ typeId: type.id, zoneId: type.idZone, qty: quantities[type.id] })))
const selectedTotal = computed(() => selectedItems.value.reduce((sum, item) => sum + Number(ticketTypes.value.find((type) => type.id === item.typeId)?.prix ?? 0) * item.qty, 0))
const zoneName = (id: string) => zones.value.find((zone) => zone.id === id)?.nom ?? 'Zone indisponible'
const stock = (type: TypeBilletAvecStock) => {
  const zone = zones.value.find((item) => item.id === type.idZone)
  if (!zone) return 0
  const typeAvailable = type.quantite - (type.billetsVendus ?? 0) - (type.placesReservees ?? 0)
  const zoneAvailable = zone.capacite - (zone.billetsVendus ?? 0) - (zone.placesReservees ?? 0)
  return Math.max(0, Math.min(typeAvailable, zoneAvailable))
}
const isOnSale = (type: TypeBilletAvecStock) => new Date(type.debutVente).getTime() <= Date.now() && new Date(type.finVente).getTime() > Date.now()
const saleState = (type: TypeBilletAvecStock) => !isOnSale(type) ? 'Vente fermée' : stock(type) === 0 ? 'Complet' : 'En vente'
const formatDate = (date: Date) => date.toLocaleString('fr-FR', { dateStyle: 'medium', timeStyle: 'short' })

onMounted(async () => {
  try {
    const snap = await getDoc(doc(db, 'events', eventId).withConverter(eventConverter))
    if (!snap.exists() || snap.data().statut !== 'publié' || new Date(snap.data().debut).getTime() <= Date.now()) throw new Error('Ce concert n’est plus disponible.')
    event.value = snap.data()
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
  try {
    const result = await createOrder({ eventId, items: selectedItems.value })
    await router.push(`/participant/orders/${result.orderId}/payment`)
  } catch (cause) {
    errorMessage.value = cause instanceof Error ? cause.message : 'La réservation a échoué. Réessaie.'
  } finally { submitting.value = false }
}
</script>

<style scoped>
.poster { display: block; width: 100%; max-height: 280px; object-fit: cover; border-radius: 12px; }
.error { color: var(--ion-color-danger); }
</style>
