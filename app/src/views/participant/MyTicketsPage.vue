<template>
  <ion-page>
    <ion-header><ion-toolbar><ion-buttons slot="start"><ion-back-button default-href="/participant" /></ion-buttons><ion-title>Mes billets</ion-title></ion-toolbar></ion-header>
    <ion-content class="ion-padding">
      <ion-spinner v-if="loading" aria-label="Chargement des billets" />
      <ion-card v-else-if="error"><ion-card-content>{{ error }} <ion-button fill="clear" @click="load">Réessayer</ion-button></ion-card-content></ion-card>
      <ion-card v-else-if="tickets.length === 0"><ion-card-content>Aucun billet pour le moment. Les billets apparaîtront ici après validation du paiement.</ion-card-content></ion-card>
      <template v-else>
        <p>Les billets déjà synchronisés restent accessibles hors connexion.</p>
        <ion-card v-for="(group, eventId) in groupedTickets" :key="eventId">
          <ion-card-header><ion-card-title>{{ group[0].titreEvenement ?? 'Concert' }}</ion-card-title><ion-card-subtitle>{{ formatDate(group[0].debutEvenement) }}</ion-card-subtitle></ion-card-header>
          <ion-list>
            <ion-item v-for="ticket in group" :key="ticket.id" :router-link="`/participant/tickets/${ticket.id}`" detail>
              <ion-label><h2>{{ ticket.nomZone }}</h2><p>{{ ticket.nomTypeBillet ?? 'Billet' }} · {{ statusLabel(ticket.statut) }}</p></ion-label>
              <ion-badge :color="ticket.statut === 'valide' ? 'success' : ticket.statut === 'utilisé' ? 'warning' : 'medium'">{{ statusLabel(ticket.statut) }}</ion-badge>
            </ion-item>
          </ion-list>
        </ion-card>
      </template>
      <ion-button router-link="/participant" fill="outline">Retour au catalogue</ion-button>
    </ion-content>
  </ion-page>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { IonBackButton, IonBadge, IonButton, IonButtons, IonCard, IonCardContent, IonCardHeader, IonCardSubtitle, IonCardTitle, IonContent, IonHeader, IonItem, IonLabel, IonList, IonPage, IonSpinner, IonTitle, IonToolbar } from '@ionic/vue'
import { getMyTickets } from '@/services/ticketService'
import type { AvecIdentifiant, Billet } from '@/types'

const tickets = ref<Array<AvecIdentifiant<Billet>>>([])
const loading = ref(true)
const error = ref('')
const groupedTickets = computed(() => tickets.value.reduce<Record<string, Array<AvecIdentifiant<Billet>>>>((groups, ticket) => {
  ;(groups[ticket.idEvenement] ??= []).push(ticket)
  return groups
}, {}))
const statusLabel = (status: string) => ({ valide: 'Valide', utilisé: 'Déjà utilisé', annulé: 'Annulé' })[status] ?? status
const formatDate = (iso?: string) => iso
  ? new Date(iso).toLocaleString('fr-FR', { dateStyle: 'medium', timeStyle: 'short' })
  : 'Date inconnue'

async function load() {
  loading.value = true
  error.value = ''
  try { tickets.value = await getMyTickets() }
  catch { error.value = 'Impossible de charger les billets. Les billets déjà synchronisés restent disponibles dans le cache.' }
  finally { loading.value = false }
}
onMounted(load)
</script>
