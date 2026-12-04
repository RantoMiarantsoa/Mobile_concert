<template>
  <ion-page>
    <ion-header><ion-toolbar><ion-buttons slot="start"><ion-back-button default-href="/participant" /></ion-buttons><ion-title>Paiement Mobile Money</ion-title></ion-toolbar></ion-header>
    <ion-content class="ion-padding">
      <ion-spinner v-if="loading" aria-label="Chargement de la commande" />
      <ion-card v-else-if="error"><ion-card-content>{{ error }}</ion-card-content></ion-card>
      <template v-else-if="order && event">
        <h1>{{ event.titre }}</h1>
        <ion-card>
          <ion-card-header><ion-card-title>Ta commande</ion-card-title></ion-card-header>
          <ion-card-content>
            <p>Code : <strong>{{ orderId }}</strong></p>
            <p>Total à payer : <strong>{{ formatAriary(order.montantTotal) }}</strong></p>
            <p v-if="order.statut === 'paiement_en_attente'">À payer avant le {{ formatDate(order.expireLe) }}</p>
            <ion-list>
              <ion-item v-for="item in order.lignes" :key="item.idTypeBillet">
                <ion-label>{{ item.quantite }} × {{ typeName(item.idTypeBillet) }} — {{ formatAriary(item.prixUnitaire * item.quantite) }}</ion-label>
              </ion-item>
            </ion-list>
          </ion-card-content>
        </ion-card>

        <ion-card v-if="order.statut === 'paiement_en_attente'">
          <ion-card-header><ion-card-title>Instructions de paiement</ion-card-title></ion-card-header>
          <ion-card-content>
            <p>Effectue le transfert exact au numéro de l’organisateur, puis saisis la référence de transaction. Le paiement sera vérifié manuellement.</p>
            <ion-list>
              <ion-item v-for="instruction in instructions" :key="instruction.operateur">
                <ion-label><h2>{{ operatorName(instruction.operateur) }}</h2><p>{{ instruction.numero }} · {{ instruction.titulaire }}</p></ion-label>
              </ion-item>
            </ion-list>
            <ion-item>
              <ion-select v-model="paymentMethod" label="Opérateur utilisé" interface="popover">
                <ion-select-option v-for="instruction in instructions" :key="instruction.operateur" :value="instruction.operateur">{{ operatorName(instruction.operateur) }}</ion-select-option>
              </ion-select>
            </ion-item>
            <ion-item><ion-input v-model="paymentRef" label="Référence du transfert" autocomplete="off" :maxlength="120" /></ion-item>
            <p v-if="message" role="alert" class="error">{{ message }}</p>
            <ion-button expand="block" :disabled="submitting || !paymentRef.trim() || !paymentMethod" @click="submit">
              {{ submitting ? 'Envoi…' : 'Déclarer le paiement' }}
            </ion-button>
          </ion-card-content>
        </ion-card>

        <ion-card v-else-if="order.statut === 'validation_en_attente'">
          <ion-card-content>Référence {{ order.referencePaiement }} transmise. L’organisateur doit maintenant confirmer le transfert.</ion-card-content>
        </ion-card>
        <ion-card v-else><ion-card-content>Statut de la commande : {{ order.statut }}</ion-card-content></ion-card>
        <ion-button router-link="/participant/tickets" fill="outline">Mes billets</ion-button>
      </template>
    </ion-content>
  </ion-page>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import { doc, getDoc } from 'firebase/firestore'
import { IonBackButton, IonButton, IonButtons, IonCard, IonCardContent, IonCardHeader, IonCardTitle, IonContent, IonHeader, IonInput, IonItem, IonLabel, IonList, IonPage, IonSelect, IonSelectOption, IonSpinner, IonTitle, IonToolbar } from '@ionic/vue'
import { auth, db } from '@/firebase/config'
import { eventConverter, orderConverter, ticketTypeConverter } from '@/firebase/converters'
import { submitPaymentRef } from '@/services/orderService'
import { formatAriary } from '@/utils/format'
import type { AvecIdentifiant, Commande, DocumentEvenement, InstructionPaiement, OperateurPaiement } from '@/types'

const route = useRoute()
const orderId = String(route.params.orderId)
const order = ref<AvecIdentifiant<Commande> | null>(null)
const event = ref<(AvecIdentifiant<DocumentEvenement> & {
  instructionsPaiement?: InstructionPaiement[]
}) | null>(null)
const ticketNames = ref<Record<string, string>>({})
const paymentMethod = ref<OperateurPaiement | ''>('')
const paymentRef = ref('')
const loading = ref(true)
const submitting = ref(false)
const error = ref('')
const message = ref('')
const instructions = computed(() => event.value?.instructionsPaiement ?? [])
const operatorName = (operator: OperateurPaiement) => ({ mvola: 'MVola', orange: 'Orange Money', airtel: 'Airtel Money' })[operator]
const formatDate = (iso: string) => new Date(iso).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })
const typeName = (typeId: string) => ticketNames.value[typeId] ?? 'Billet'

onMounted(async () => {
  try {
    const orderSnap = await getDoc(doc(db, 'orders', orderId).withConverter(orderConverter))
    if (!orderSnap.exists()) throw new Error('Commande introuvable.')
    const orderData = orderSnap.data()
    if (orderData.idUtilisateur !== auth.currentUser?.uid) throw new Error('Cette commande ne t’appartient pas.')
    order.value = orderData

    const eventSnap = await getDoc(doc(db, 'events', orderData.idEvenement).withConverter(eventConverter))
    if (!eventSnap.exists()) throw new Error('Les informations de paiement du concert ne sont pas disponibles.')
    event.value = eventSnap.data()

    const typeResults = await Promise.all(orderData.lignes.map((item) =>
      getDoc(doc(db, 'events', orderData.idEvenement, 'ticketTypes', item.idTypeBillet).withConverter(ticketTypeConverter)),
    ))
    typeResults.forEach((snapshot, index) => {
      if (snapshot.exists()) {
        ticketNames.value[orderData.lignes[index].idTypeBillet] = snapshot.data().nom
      }
    })
    paymentMethod.value = instructions.value[0]?.operateur ?? ''
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : 'Impossible de charger le paiement.'
  } finally { loading.value = false }
})

async function submit() {
  if (!order.value || !paymentMethod.value || !paymentRef.value.trim()) return
  submitting.value = true
  message.value = ''
  try {
    await submitPaymentRef({ orderId, paymentMethod: paymentMethod.value, paymentRef: paymentRef.value })
    order.value.statut = 'validation_en_attente'
    order.value.referencePaiement = paymentRef.value.trim().replace(/\s+/g, '').toUpperCase()
  } catch (cause) {
    message.value = cause instanceof Error ? cause.message : 'La référence n’a pas pu être envoyée.'
  } finally { submitting.value = false }
}
</script>

<style scoped>.error { color: var(--ion-color-danger); }</style>
