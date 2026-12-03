<template>
  <ion-page>
    <ion-header><ion-toolbar><ion-title>Mobile Concert</ion-title><ion-buttons slot="end"><ion-button router-link="/profile">Profil</ion-button></ion-buttons></ion-toolbar></ion-header>
    <ion-content class="ion-padding">
      <h1>Bonjour{{ name ? `, ${name}` : '' }} !</h1>
      <p>Découvre les concerts à venir et réserve tes places.</p>
      <ion-spinner v-if="loading" aria-label="Chargement des concerts" />
      <ion-card v-else-if="error"><ion-card-content>{{ error }} <ion-button fill="clear" @click="loadEvents">Réessayer</ion-button></ion-card-content></ion-card>
      <ion-card v-else-if="events.length === 0"><ion-card-content>Aucun concert publié à venir pour le moment.</ion-card-content></ion-card>
      <ion-card v-for="event in events" :key="event.id" class="event-card">
        <img v-if="event.urlAffiche" :src="event.urlAffiche" :alt="`Affiche de ${event.titre}`" />
        <ion-card-header><ion-card-subtitle>{{ event.genre }} · {{ event.lieu.ville }}</ion-card-subtitle><ion-card-title>{{ event.titre }}</ion-card-title></ion-card-header>
        <ion-card-content>
          <p>{{ event.lieu.nom }} · {{ formatWhen(new Date(event.debut)) }}</p>
          <ion-button :router-link="`/participant/events/${event.id}`">Voir les billets</ion-button>
        </ion-card-content>
      </ion-card>
      <ion-button v-if="hasMore" expand="block" fill="outline" :disabled="loadingMore" @click="loadMore">{{ loadingMore ? 'Chargement…' : 'Voir plus de concerts' }}</ion-button>
      <ion-button router-link="/participant/tickets" fill="outline">Mes billets</ion-button>
      <ion-button router-link="/profile" fill="clear">Mon profil</ion-button>
    </ion-content>
  </ion-page>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { IonButton, IonButtons, IonCard, IonCardContent, IonCardHeader, IonCardSubtitle, IonCardTitle, IonContent, IonHeader, IonPage, IonSpinner, IonTitle, IonToolbar } from '@ionic/vue'
import type { QueryDocumentSnapshot } from 'firebase/firestore'
import { useAuth } from '@/composables/useAuth'
import { getPublishedEvents } from '@/services/catalogService'
import type { DocumentEvenement, AvecIdentifiant } from '@/types'
import { getAll } from '@/services/eventService'
import { eventConverter } from '@/firebase/converters'

const auth = useAuth()
const name = computed(() => auth.profile.value?.nomAffiche || auth.user.value?.displayName || '')
const events = ref<Array<AvecIdentifiant<DocumentEvenement>>>([])
const cursor = ref<QueryDocumentSnapshot<DocumentEvenement> | null>(null)
const loading = ref(true)
const loadingMore = ref(false)
const hasMore = ref(false)
const error = ref('')
const formatWhen = (date: Date) => date.toLocaleString('fr-FR', { dateStyle: 'medium', timeStyle: 'short' })

async function loadEvents() {
  loading.value = true
  error.value = ''

  try {
    events.value = await getAll<DocumentEvenement>(
      'events',
      eventConverter
    )
  } catch {
    error.value = 'Impossible de charger le catalogue. Vérifie ta connexion puis réessaie.'
  } finally {
    loading.value = false
  }
}
async function loadMore() {
  if (!cursor.value || loadingMore.value) return
  loadingMore.value = true
  try {
    const page = await getPublishedEvents(cursor.value)
    events.value.push(...page.events)
    cursor.value = page.cursor
    hasMore.value = page.hasMore
  } catch { error.value = 'La page suivante n’a pas pu être chargée.' }
  finally { loadingMore.value = false }
}

onMounted(loadEvents)
</script>

<style scoped>
.event-card img { width: 100%; max-height: 220px; object-fit: cover; }
</style>
