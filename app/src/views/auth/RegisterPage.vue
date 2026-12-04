<template>
  <ion-page>
    <ion-header><ion-toolbar><ion-title>Créer un compte</ion-title></ion-toolbar></ion-header>
    <ion-content class="ion-padding">
      <form class="auth-form" @submit.prevent="submit">
        <h1>Inscription</h1>
        <ion-item><ion-input v-model="displayName" label="Nom complet" label-placement="stacked" autocomplete="name" required /></ion-item>
        <ion-item><ion-input v-model="phone" label="Téléphone" label-placement="stacked" type="tel" autocomplete="tel" required /></ion-item>
        <ion-item><ion-input v-model="email" label="E-mail" label-placement="stacked" type="email" autocomplete="email" required /></ion-item>
        <ion-item><ion-input v-model="password" label="Mot de passe (6 caractères minimum)" label-placement="stacked" type="password" autocomplete="new-password" :minlength="6" required /></ion-item>
        <ion-item>
          <ion-select v-model="roleDemande" label="Type de compte" label-placement="stacked" interface="popover">
            <ion-select-option value="participant">Participant</ion-select-option>
            <ion-select-option value="organisateur">Organisateur</ion-select-option>
          </ion-select>
        </ion-item>
        <ion-text v-if="error" color="danger"><p role="alert">{{ error }}</p></ion-text>
        <ion-button expand="block" type="submit" :disabled="busy">{{ busy ? 'Création…' : 'Créer mon compte' }}</ion-button>
        <ion-button expand="block" fill="clear" router-link="/login">J’ai déjà un compte</ion-button>
      </form>
    </ion-content>
  </ion-page>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { IonButton, IonContent, IonHeader, IonInput, IonItem, IonPage, IonSelect, IonSelectOption, IonText, IonTitle, IonToolbar } from '@ionic/vue'
import type { RoleDemande } from '@/types'
import { useAuth } from '@/composables/useAuth'
import { homeForRole } from '@/composables/useRole'

const auth = useAuth()
const router = useRouter()
const displayName = ref('')
const phone = ref('')
const email = ref('')
const password = ref('')
const roleDemande = ref<RoleDemande>('participant')
const error = ref('')
const busy = ref(false)

async function submit() {
  busy.value = true
  error.value = ''
  try {
    await auth.register({
      email: email.value,
      password: password.value,
      displayName: displayName.value,
      phone: phone.value,
      role: roleDemande.value,
    })
    await router.replace(homeForRole(auth.role.value))
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : 'Création du compte impossible.'
  } finally {
    busy.value = false
  }
}
</script>

<style scoped>
.auth-form { max-width: 30rem; margin: 6vh auto 0; }
ion-item { margin-bottom: .75rem; }
</style>
