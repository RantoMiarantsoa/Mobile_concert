
<template>
  <ion-page>
    <ion-header>
      <ion-toolbar>
        <ion-buttons slot="start">
          <ion-back-button default-href="/organisateur" />
        </ion-buttons>

        <ion-title>Commandes du concert</ion-title>

        <ion-buttons slot="end">
          <ion-button @click="loadOrders" :disabled="loading">
            Actualiser
          </ion-button>
        </ion-buttons>
      </ion-toolbar>
    </ion-header>

    <ion-content class="ion-padding">

      <!-- Chargement -->
      <div v-if="loading" class="center">
        <ion-spinner />
        <p>Chargement des commandes...</p>
      </div>

      <!-- Erreur -->
      <ion-card v-else-if="error">
        <ion-card-content>
          <p class="error">{{ error }}</p>

          <ion-button expand="block" @click="loadOrders">
            Réessayer
          </ion-button>
        </ion-card-content>
      </ion-card>

      <template v-else>

        <ion-text v-if="actionError" color="danger">
          <p role="alert">{{ actionError }}</p>
        </ion-text>

        <!-- Résumé -->
        <section class="resume">
          <ion-card>
            <ion-card-content>
              <p class="label">Nombre de commandes</p>
              <h2>{{ orders.length }}</h2>
            </ion-card-content>
          </ion-card>

          <ion-card>
            <ion-card-content>
              <p class="label">Montant à valider</p>
              <h2>{{ formatAriary(totalCommandes) }}</h2>
            </ion-card-content>
          </ion-card>
        </section>

        <!-- Aucune commande -->
        <div v-if="orders.length === 0" class="center">
          <h2>Aucune commande</h2>
          <p>Les réservations de ce concert apparaîtront ici.</p>
        </div>

        <!-- Liste des commandes -->
        <ion-list v-else>
          <ion-list-header>
            <ion-label>
              Liste des commandes ({{ orders.length }})
            </ion-label>
          </ion-list-header>

          <ion-card
            v-for="(order, index) in orders"
            :key="order.id"
            class="order-card"
          >
            <ion-card-header>
              <div class="order-header">
                <ion-card-title>
                  Commande {{ index + 1 }}
                </ion-card-title>

                <ion-badge :color="couleurStatut(order.statut)">
                  {{ libelleStatut(order.statut) }}
                </ion-badge>
              </div>
            </ion-card-header>

            <ion-card-content>

              <p>
                <strong>Participant :</strong>
                {{ order.idUtilisateur }}
              </p>

              <p>
                <strong>Nombre de billets :</strong>
                {{ nombreBillets(order) }}
              </p>

              <p>
                <strong>Montant :</strong>
                {{ formatAriary(order.montantTotal) }}
              </p>

              <p>
                <strong>Créée le :</strong>
                {{ formatDate(order.creeLe) }}
              </p>

              <p v-if="order.modePaiement">
                <strong>Paiement :</strong>
                {{ order.modePaiement }}
              </p>

              <p v-if="order.referencePaiement">
                <strong>Référence :</strong>
                {{ order.referencePaiement }}
              </p>

              <p v-if="order.motifRejet" class="error">
                <strong>Motif du rejet :</strong>
                {{ order.motifRejet }}
              </p>

              <div v-if="order.statut === 'validation_en_attente'" class="actions">
                <ion-button
                  color="success"
                  :disabled="processingOrderId === order.id"
                  @click="confirmer(order.id)"
                >
                  {{ processingOrderId === order.id ? 'Traitement…' : 'Confirmer le paiement' }}
                </ion-button>
                <ion-button
                  color="danger"
                  fill="outline"
                  :disabled="processingOrderId === order.id"
                  @click="demanderRejet(order.id)"
                >
                  Rejeter
                </ion-button>
              </div>

              <!-- Détail des billets -->
              <ion-accordion-group>
                <ion-accordion value="details">
                  <ion-item slot="header">
                    <ion-label>Détails des billets</ion-label>
                  </ion-item>

                  <div slot="content" class="ticket-details">
                    <div
                      v-for="(ligne, i) in order.lignes"
                      :key="i"
                      class="ticket-line"
                    >
                      <p>Zone : {{ ligne.idZone }}</p>
                      <p>Type de billet : {{ ligne.idTypeBillet }}</p>
                      <p>Quantité : {{ ligne.quantite }}</p>
                      <p>
                        Prix unitaire :
                        {{ formatAriary(ligne.prixUnitaire) }}
                      </p>
                    </div>
                  </div>
                </ion-accordion>
              </ion-accordion-group>

            </ion-card-content>
          </ion-card>
        </ion-list>

      </template>
    </ion-content>
  </ion-page>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'

import {
  IonAccordion,
  IonAccordionGroup,
  alertController,
  IonBackButton,
  IonBadge,
  IonButton,
  IonButtons,
  IonCard,
  IonCardContent,
  IonCardHeader,
  IonCardTitle,
  IonContent,
  IonHeader,
  IonItem,
  IonLabel,
  IonList,
  IonListHeader,
  IonPage,
  IonSpinner,
  IonTitle,
  IonToolbar,
  IonText
} from '@ionic/vue'

import { useEventOrders } from '@/composables/useOrder'
import {
  confirmOrganizerOrder,
  rejectOrganizerOrder
} from '@/services/organizerOrderService'
import { formatAriary } from '@/utils/format'
import type { AvecIdentifiant, Commande } from '@/types'
import type { StatutCommande } from '@/types'

const route = useRoute()

const eventId = String(route.params.eventId)

const {
  orders,
  loading,
  error,
  loadOrders
} = useEventOrders(eventId)

const processingOrderId = ref('')
const actionError = ref('')

const totalCommandes = computed(() => {
  return orders.value
    .filter((order) => order.statut === 'validation_en_attente')
    .reduce((total, order) => total + order.montantTotal, 0)
})

// Nombre total de billets dans une commande
function nombreBillets(order: AvecIdentifiant<Commande>): number {
  return order.lignes.reduce((total, ligne) => {
    return total + ligne.quantite
  }, 0)
}

// Afficher les statuts
function libelleStatut(statut: StatutCommande): string {
  const statuts: Record<StatutCommande, string> = {
    reservé: 'Réservée',
    paiement_en_attente: 'Paiement en attente',
    validation_en_attente: 'À valider',
    payée: 'Payée',
    rejetée: 'Rejetée',
    expirée: 'Expirée',
    expiré: 'Expirée'
  }

  return statuts[statut] ?? statut
}

// Couleur du statut
function couleurStatut(statut: StatutCommande): string {
  const couleurs: Record<StatutCommande, string> = {
    reservé: 'warning',
    paiement_en_attente: 'warning',
    validation_en_attente: 'tertiary',
    payée: 'success',
    rejetée: 'danger',
    expirée: 'medium',
    expiré: 'medium'
  }

  return couleurs[statut] ?? 'medium'
}

// Formater la date
function formatDate(date: string): string {
  if (!date) return 'Date inconnue'
  return new Date(date).toLocaleString('fr-FR', {
    dateStyle: 'medium',
    timeStyle: 'short'
  })
}

async function confirmer(orderId: string) {
  processingOrderId.value = orderId
  actionError.value = ''
  try {
    await confirmOrganizerOrder(orderId)
    await loadOrders()
  } catch (cause) {
    actionError.value = cause instanceof Error
      ? cause.message
      : 'Impossible de confirmer le paiement.'
  } finally {
    processingOrderId.value = ''
  }
}

async function demanderRejet(orderId: string) {
  const alert = await alertController.create({
    header: 'Rejeter le paiement',
    message: 'Indique le motif à transmettre au participant.',
    inputs: [{
      name: 'reason',
      type: 'textarea',
      placeholder: 'Motif du rejet (au moins 3 caractères)',
      attributes: { maxlength: 500 },
    }],
    buttons: [
      { text: 'Annuler', role: 'cancel' },
      { text: 'Rejeter', role: 'confirm' },
    ],
  })
  await alert.present()
  const { role, data } = await alert.onDidDismiss()
  const reason = typeof data?.values?.reason === 'string'
    ? data.values.reason.trim()
    : ''
  if (role !== 'confirm') return
  if (reason.length < 3) {
    actionError.value = 'Le motif du rejet doit contenir au moins 3 caractères.'
    return
  }

  processingOrderId.value = orderId
  actionError.value = ''
  try {
    await rejectOrganizerOrder(orderId, reason)
    await loadOrders()
  } catch (cause) {
    actionError.value = cause instanceof Error
      ? cause.message
      : 'Impossible de rejeter le paiement.'
  } finally {
    processingOrderId.value = ''
  }
}

onMounted(loadOrders)
</script>

<style scoped>
.resume {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

.resume ion-card {
  margin: 0;
}

.label {
  color: var(--ion-color-medium);
  font-size: 0.85rem;
}

.resume h2 {
  font-size: 1.2rem;
  font-weight: 700;
}

.order-card {
  margin: 12px 0;
}

.order-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
}

.order-header ion-card-title {
  font-size: 1rem;
}

.center {
  text-align: center;
  padding: 30px 10px;
}

.error {
  color: var(--ion-color-danger);
}

.ticket-details {
  padding: 12px;
}

.ticket-line {
  padding: 8px 0;
  border-bottom: 1px solid var(--ion-color-light);
}

.ticket-line:last-child {
  border-bottom: none;
}
</style>
