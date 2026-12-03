<template>
  <ion-page>
    <ion-header><ion-toolbar><ion-buttons slot="start"><ion-back-button default-href="/participant/tickets" /></ion-buttons><ion-title>Mon billet</ion-title></ion-toolbar></ion-header>
    <ion-content class="ion-padding">
      <ion-spinner v-if="loading" aria-label="Chargement du billet" />
      <ion-card v-else-if="error"><ion-card-content>{{ error }}</ion-card-content></ion-card>
      <ion-card v-else-if="ticket">
        <ion-card-header><ion-card-title>{{ ticket.eventTitle }}</ion-card-title><ion-card-subtitle>{{ formatDate(ticket.eventStartsAt.toDate()) }}</ion-card-subtitle></ion-card-header>
        <ion-card-content>
          <p><strong>Zone :</strong> {{ ticket.zoneName }}</p>
          <p><strong>Type :</strong> {{ ticket.ticketTypeName }}</p>
          <p><strong>Statut :</strong> {{ statusLabel(ticket.status) }}</p>
          <TicketQr v-if="ticket.status !== 'annulé'" :token="ticket.qrToken" />
          <p>Présente ce QR au contrôleur. Le billet sera vérifié en ligne à l’entrée.</p>
        </ion-card-content>
      </ion-card>
      <ion-button router-link="/participant/tickets" fill="outline">Retour à mes billets</ion-button>
    </ion-content>
  </ion-page>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import { IonBackButton, IonButton, IonButtons, IonCard, IonCardContent, IonCardHeader, IonCardSubtitle, IonCardTitle, IonContent, IonHeader, IonPage, IonSpinner, IonTitle, IonToolbar } from '@ionic/vue'
import { getMyTicket } from '@/services/ticketService'
import type { AvecIdentifiant, Billet } from '@/types'
import TicketQr from '@/components/TicketQr.vue'

const route = useRoute()
const ticket = ref<AvecIdentifiant<Billet> | null>(null)
const loading = ref(true)
const error = ref('')
const formatDate = (date: Date) => date.toLocaleString('fr-FR', { dateStyle: 'medium', timeStyle: 'short' })
const statusLabel = (status: string) => ({ valide: 'Valide', utilisé: 'Déjà utilisé', annulé: 'Annulé' })[status] ?? status

onMounted(async () => {
  try {
    ticket.value = await getMyTicket(String(route.params.ticketId))
    if (!ticket.value) error.value = 'Billet introuvable ou accès refusé.'
  } catch { error.value = 'Impossible de charger ce billet.' }
  finally { loading.value = false }
})
</script>
