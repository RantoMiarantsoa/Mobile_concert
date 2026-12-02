<template>
  <ion-page>
    <ion-header><ion-toolbar><ion-title>Réinitialiser le mot de passe</ion-title></ion-toolbar></ion-header>
    <ion-content class="ion-padding">
      <form class="auth-form" @submit.prevent="submit">
        <h1>Mot de passe oublié ?</h1>
        <p>Nous enverrons un lien de réinitialisation à ton adresse e-mail.</p>
        <ion-item><ion-input v-model="email" label="E-mail" label-placement="stacked" type="email" autocomplete="email" required /></ion-item>
        <ion-text v-if="message" :color="error ? 'danger' : 'success'"><p role="status">{{ message }}</p></ion-text>
        <ion-button expand="block" type="submit" :disabled="busy">{{ busy ? 'Envoi…' : 'Envoyer le lien' }}</ion-button>
        <ion-button expand="block" fill="clear" router-link="/login">Retour à la connexion</ion-button>
      </form>
    </ion-content>
  </ion-page>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { IonButton, IonContent, IonHeader, IonInput, IonItem, IonPage, IonText, IonTitle, IonToolbar } from '@ionic/vue'
import { useAuthStore } from '@/stores/auth'

const authStore = useAuthStore()
const email = ref('')
const message = ref('')
const error = ref(false)
const busy = ref(false)

async function submit() {
  busy.value = true
  error.value = false
  message.value = ''
  try {
    await authStore.resetPassword(email.value)
    message.value = 'Si ce compte existe, un e-mail de réinitialisation va être envoyé.'
  } catch {
    error.value = true
    message.value = 'Envoi impossible. Vérifie l’adresse ou réessaie plus tard.'
  } finally {
    busy.value = false
  }
}
</script>

<style scoped>
.auth-form { max-width: 30rem; margin: 8vh auto 0; }
.auth-form > p { color: var(--ion-color-medium); }
</style>
