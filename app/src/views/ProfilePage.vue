<template>
  <ion-page>
    <ion-header><ion-toolbar><ion-buttons slot="start"><ion-back-button default-href="/participant" /></ion-buttons><ion-title>Mon profil</ion-title></ion-toolbar></ion-header>
    <ion-content class="ion-padding">
      <form @submit.prevent="save">
        <ion-item><ion-input v-model="displayName" label="Nom complet" label-placement="stacked" autocomplete="name" required /></ion-item>
        <ion-item><ion-input :value="authStore.user?.email ?? ''" label="E-mail" label-placement="stacked" readonly /></ion-item>
        <ion-item><ion-input v-model="phone" label="Téléphone" label-placement="stacked" type="tel" autocomplete="tel" required /></ion-item>
        <ion-text v-if="message" :color="error ? 'danger' : 'success'"><p role="status">{{ message }}</p></ion-text>
        <ion-button expand="block" type="submit" :disabled="busy">Enregistrer</ion-button>
        <ion-button expand="block" fill="outline" color="medium" @click="logout">Se déconnecter</ion-button>
      </form>
    </ion-content>
  </ion-page>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { IonBackButton, IonButton, IonButtons, IonContent, IonHeader, IonInput, IonItem, IonPage, IonText, IonTitle, IonToolbar } from '@ionic/vue'
import { useAuthStore } from '@/stores/auth'

const authStore = useAuthStore()
const router = useRouter()
const displayName = ref('')
const phone = ref('')
const message = ref('')
const error = ref(false)
const busy = ref(false)

watch(() => authStore.profile, (profile) => {
  displayName.value = profile?.displayName ?? authStore.user?.displayName ?? ''
  phone.value = profile?.phone ?? ''
}, { immediate: true })

async function save() {
  busy.value = true
  error.value = false
  try {
    await authStore.saveProfile({ displayName: displayName.value, phone: phone.value })
    message.value = 'Profil enregistré.'
  } catch (cause) {
    error.value = true
    message.value = cause instanceof Error ? cause.message : 'Enregistrement impossible.'
  } finally {
    busy.value = false
  }
}

async function logout() {
  await authStore.logout()
  await router.replace('/login')
}
</script>
