<template>
  <ion-page>
    <ion-header><ion-toolbar><ion-buttons slot="start"><ion-back-button default-href="/participant/tickets" /></ion-buttons><ion-title>Mon billet</ion-title></ion-toolbar></ion-header>
    <ion-content class="ion-padding">
      <ion-spinner v-if="loading" aria-label="Chargement du billet" />
      <ion-card v-else-if="error"><ion-card-content>{{ error }}</ion-card-content></ion-card>
      <ion-card v-else-if="ticket">
        <ion-card-header><ion-card-title>{{ ticket.titreEvenement ?? 'Concert' }}</ion-card-title><ion-card-subtitle>{{ formatDate(ticket.debutEvenement) }}</ion-card-subtitle></ion-card-header>
        <ion-card-content>
          <p><strong>Zone :</strong> {{ ticket.nomZone }}</p>
          <p><strong>Type :</strong> {{ ticket.nomTypeBillet ?? 'Billet' }}</p>
          <p><strong>Statut :</strong> {{ statusLabel(ticket.statut) }}</p>
          <TicketQr v-if="ticket.statut !== 'annulé'" :token="ticket.jetonQR" />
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
const formatDate = (iso?: string) => iso
  ? new Date(iso).toLocaleString('fr-FR', { dateStyle: 'medium', timeStyle: 'short' })
  : 'Date inconnue'
const statusLabel = (status: string) => ({ valide: 'Valide', utilisé: 'Déjà utilisé', annulé: 'Annulé' })[status] ?? status

onMounted(async () => {
  try {
    ticket.value = await getMyTicket(String(route.params.ticketId))
    if (!ticket.value) error.value = 'Billet introuvable ou accès refusé.'
  } catch { error.value = 'Impossible de charger ce billet.' }
  finally { loading.value = false }
})
</script>
