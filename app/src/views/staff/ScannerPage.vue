<template>
  <ion-page>
    <ion-header><ion-toolbar color="success"><ion-buttons slot="start"><ion-back-button default-href="/staff" /></ion-buttons><ion-title>Scanner de billets</ion-title></ion-toolbar></ion-header>
    <ion-content class="ion-padding">
      <ion-item>
        <ion-select v-model="selectedEventId" label="Concert assigné" placeholder="Choisir un concert" interface="action-sheet" @ion-change="selectEvent">
          <ion-select-option v-for="event in events" :key="event.id" :value="event.id">{{ event.title }}</ion-select-option>
        </ion-select>
      </ion-item>
      <p v-if="events.length === 0 && !loading">Aucun concert ne t’est assigné comme contrôleur.</p>
      <p v-if="error" role="alert" class="error">{{ error }}</p>
      <section v-if="selectedEventId" class="scanner-controls">
        <p>Le scan demande une connexion Internet pour empêcher qu’un billet soit accepté deux fois.</p>
        <ion-button expand="block" :disabled="busy || scanning || !cameraSupported" @click="startScanner">{{ scanning ? 'Caméra active…' : 'Démarrer le scan caméra' }}</ion-button>
        <ion-item v-if="!cameraSupported"><ion-label class="ion-text-wrap">Caméra indisponible sur ce navigateur. Tu peux coller un QR pour le test local; le serveur le vérifiera quand même.</ion-label></ion-item>
        <ion-item>
          <ion-input v-model="manualToken" label="Saisie de secours du QR" autocomplete="off" @keyup.enter="validateManual" />
        </ion-item>
        <ion-button expand="block" fill="outline" :disabled="busy || !manualToken.trim()" @click="validateManual">Vérifier le billet</ion-button>
      </section>

      <ion-card v-if="result" :color="resultColor">
        <ion-card-header><ion-card-title>{{ resultTitle }}</ion-card-title></ion-card-header>
        <ion-card-content>{{ resultMessage }}</ion-card-content>
      </ion-card>

      <ion-card v-if="selectedEventId">
        <ion-card-header><ion-card-title>Entrées validées</ion-card-title></ion-card-header>
        <ion-card-content>{{ checkedIn }} passage(s) enregistré(s) pour ce concert.</ion-card-content>
      </ion-card>

      <ion-list v-if="logs.length">
        <ion-list-header><ion-label>Derniers scans</ion-label></ion-list-header>
        <ion-item v-for="log in logs" :key="log.id">
          <ion-label><h2>{{ scanLabel(log.resultat) }}</h2><p>{{ new Date(log.date).toLocaleString('fr-FR') }} · {{ log.idBillet }}</p></ion-label>
          <ion-badge :color="log.resultat === 'valide' ? 'success' : log.resultat === 'déjà_utilisé' || log.resultat === 'mauvaise_zone' ? 'warning' : 'danger'">{{ scanLabel(log.resultat) }}</ion-badge>
        </ion-item>
      </ion-list>
    </ion-content>
    <div class="scanner-modal" aria-live="polite"><p>Place le QR dans le cadre</p><ion-button color="light" @click="stopScanner">Fermer la caméra</ion-button></div>
  </ion-page>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { BarcodeFormat, BarcodeScanner } from '@capacitor-mlkit/barcode-scanning'
import type { PluginListenerHandle } from '@capacitor/core'
import { IonBackButton, IonBadge, IonButton, IonButtons, IonCard, IonCardContent, IonCardHeader, IonCardTitle, IonContent, IonHeader, IonInput, IonItem, IonLabel, IonList, IonListHeader, IonPage, IonSelect, IonSelectOption, IonTitle, IonToolbar } from '@ionic/vue'
import { auth } from '@/firebase/config'
import { getAssignedScannerEvents, getEventCheckinCount, getRecentScanLogs } from '@/services/ticketService'
import { validateTicket, type ValidateTicketResult } from '@/services/scanService'
import type { AvecIdentifiant, JournalScan } from '@/types'

const events = ref<Array<{ id: string; title: string }>>([])
const selectedEventId = ref('')
const logs = ref<Array<AvecIdentifiant<JournalScan>>>([])
const result = ref<ValidateTicketResult | null>(null)
const manualToken = ref('')
const cameraSupported = ref(false)
const scanning = ref(false)
const busy = ref(false)
const loading = ref(true)
const error = ref('')
let barcodeListener: PluginListenerHandle | undefined

const checkedIn = ref(0)
const resultColor = computed(() => result.value?.result === 'ok' ? 'success' : result.value?.result === 'already_used' || result.value?.result === 'wrong_zone' ? 'warning' : 'danger')
const resultTitle = computed(() => ({ ok: 'Billet valide', already_used: 'Billet déjà utilisé', invalid: 'Billet invalide', wrong_event: 'Mauvais concert', wrong_zone: 'Mauvaise zone' }[result.value?.result ?? 'invalid']))
const resultMessage = computed(() => result.value?.result === 'already_used' && result.value.usedAt
  ? `Premier passage à ${new Date(result.value.usedAt).toLocaleString('fr-FR')}.`
  : result.value?.result === 'wrong_zone' ? `Zone attendue : ${result.value.expectedZoneId ?? 'voir le billet'}.`
    : result.value?.result === 'ok' ? 'Entrée enregistrée.' : 'Ne laisse pas entrer avec ce billet.')
const scanLabel = (status: string) => ({
  valide: 'Entrée acceptée',
  'déjà_utilisé': 'Déjà utilisé',
  invalide: 'Invalide',
  'événement_incorrect': 'Autre concert',
  'mauvaise_zone': 'Mauvaise zone',
})[status] ?? status

onMounted(async () => {
  try {
    const uid = auth.currentUser?.uid
    if (!uid) throw new Error('Connecte-toi avec un compte contrôleur.')
    events.value = await getAssignedScannerEvents(uid)
    cameraSupported.value = (await BarcodeScanner.isSupported()).supported
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : 'Impossible de charger les concerts assignés.'
  } finally { loading.value = false }
})

async function loadLogs() {
  logs.value = []
  if (!selectedEventId.value) return
  try { logs.value = await getRecentScanLogs(selectedEventId.value) }
  catch { error.value = 'Le journal de scans n’a pas pu être chargé.' }
}

async function selectEvent() {
  result.value = null
  checkedIn.value = 0
  await loadLogs()
  if (selectedEventId.value) {
    try { checkedIn.value = await getEventCheckinCount(selectedEventId.value) }
    catch { error.value = 'Le compteur d’entrées n’a pas pu être chargé.' }
  }
}

async function startScanner() {
  if (!selectedEventId.value || busy.value || scanning.value) return
  error.value = ''
  try {
    const permission = await BarcodeScanner.requestPermissions()
    if (permission.camera !== 'granted') throw new Error('Autorise l’accès à la caméra pour scanner les billets.')
    barcodeListener = await BarcodeScanner.addListener('barcodesScanned', async ({ barcodes }) => {
      const token = barcodes.find((barcode) => barcode.format === BarcodeFormat.QrCode)?.rawValue
      if (!token || busy.value) return
      await stopScanner()
      await validate(token)
    })
    document.body.classList.add('barcode-scanner-active')
    scanning.value = true
    await BarcodeScanner.startScan({ formats: [BarcodeFormat.QrCode] })
  } catch (cause) {
    await stopScanner()
    error.value = cause instanceof Error ? cause.message : 'Impossible de démarrer la caméra.'
  }
}

async function stopScanner() {
  if (scanning.value) {
    try { await BarcodeScanner.stopScan() } catch { /* scanner already stopped */ }
  }
  scanning.value = false
  document.body.classList.remove('barcode-scanner-active')
  await barcodeListener?.remove()
  barcodeListener = undefined
}

async function validateManual() {
  await validate(manualToken.value.trim())
  if (result.value?.result === 'ok') manualToken.value = ''
}

async function validate(token: string) {
  if (!selectedEventId.value || busy.value) return
  busy.value = true
  result.value = null
  error.value = ''
  try {
    result.value = await validateTicket({ eventId: selectedEventId.value, qrToken: token })
    await loadLogs()
    if (result.value.result === 'ok') checkedIn.value = await getEventCheckinCount(selectedEventId.value)
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : 'Le serveur n’a pas pu valider le billet. Réessaie en ligne.'
  } finally { busy.value = false }
}

onBeforeUnmount(() => { void stopScanner() })
</script>

<style>
body.barcode-scanner-active { visibility: hidden; --background: transparent; --ion-background-color: transparent; }
body.barcode-scanner-active .scanner-modal { visibility: visible; }
</style>
<style scoped>
.scanner-modal { position: fixed; z-index: 10000; inset: 0; display: grid; place-content: end center; gap: 16px; padding: 32px; color: white; background: transparent; visibility: hidden; text-align: center; }
.scanner-modal p { padding: 12px; background: #0009; border-radius: 8px; }
.error { color: var(--ion-color-danger); }
</style>
